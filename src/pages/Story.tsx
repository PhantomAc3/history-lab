import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MarkdownView } from '../components/MarkdownView';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { findTopic, readingIndex, readingRefs } from '../content';
import { addDays, formatHumanDate, todayISO } from '../lib/date';
import { readingMinutes, storyOfTheDay } from '../lib/daily';
import { isShortAnswerCorrect } from '../lib/quiz';
import { useStore } from '../state/store';
import type { QuizItem } from '../types';

/**
 * Story of the day: one short sourced reading is chosen deterministically for
 * each calendar day. Older stories stay available in the archive below.
 */
export function Story() {
  const { state, markStoryRead, gradeQuiz } = useStore();
  const [params] = useSearchParams();
  const today = todayISO();

  const todaysPick = storyOfTheDay(readingRefs, today);
  const requested = params.get('story');
  const active = (requested ? readingIndex.get(requested) : undefined) ?? todaysPick;

  if (!active) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState title="No stories yet">
          <p>Add readings to an era file in content/eras/ and they will appear here.</p>
        </EmptyState>
      </div>
    );
  }

  const isTodaysPick = todaysPick?.reading.id === active.reading.id;
  const record = state.storiesRead[active.reading.id];
  const readCount = Object.keys(state.storiesRead).length;
  const minutes = readingMinutes(active.reading.body);
  const quizItems = (findTopic(active.topicId)?.topic.quizzes ?? []).slice(0, 2);
  const tomorrow = storyOfTheDay(readingRefs, addDays(today, 1));

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Daily story" title={isTodaysPick ? 'Story of the day' : 'From the story archive'}>
        One short, sourced read for each day — about five minutes. Finish it to count it on your
        activity calendar, then try the quick check.
      </PageHeader>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-8">
          <article className="panel p-5 sm:p-7" aria-labelledby="story-title">
            <div className="flex flex-wrap items-center gap-2">
              {isTodaysPick ? <Badge tone="brass">Today’s story</Badge> : <Badge tone="muted">Archive</Badge>}
              {record ? (
                <Badge tone="sage">
                  ✓ Read {record.date === today ? 'today' : formatHumanDate(record.date)}
                </Badge>
              ) : (
                <Badge tone="muted">Not finished yet</Badge>
              )}
              <span className="ml-auto text-xs text-parchment-400">{minutes} min read</span>
            </div>

            <p className="mt-4 text-xs text-parchment-400">
              {active.eraTitle} · {active.topicTitle}
            </p>
            <h1 id="story-title" className="mt-1 text-3xl leading-tight sm:text-4xl">
              {active.reading.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-parchment-300">
              {active.topicSummary}
            </p>

            <div className="mt-5 border-t border-ink-800 pt-5">
              <MarkdownView markdown={active.reading.body} />
            </div>
            <SourceNotes sources={active.reading.sources} />

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-800 pt-5">
              {record ? (
                <p className="text-sm text-sage-300">
                  Finished{record.date === today ? ' today' : ` on ${formatHumanDate(record.date)}`} —
                  logged in your story archive and activity calendar.
                </p>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => markStoryRead(active.reading.id)}
                  >
                    Mark as read
                  </button>
                  <span className="text-xs text-parchment-400">
                    Finished reading? Mark it done to count it on your streak.
                  </span>
                </>
              )}
              <Link to={`/topic/${active.topicId}`} className="btn-ghost ml-auto">
                Open the full topic →
              </Link>
            </div>
          </article>

          {quizItems.length > 0 ? (
            <section className="panel p-5 sm:p-6" aria-labelledby="check-heading">
              <h2 id="check-heading" className="text-xl">
                Quick check
              </h2>
              <p className="mt-1 text-sm text-parchment-300">
                {quizItems.length} question{quizItems.length === 1 ? '' : 's'} from this topic. Answers
                are saved to your quiz history, and linked cards move in your review schedule.
              </p>
              <ol className="mt-5 space-y-5">
                {quizItems.map((item, index) => (
                  <li key={item.id} className="rounded-xl border border-ink-700 bg-ink-950/40 p-4">
                    <CheckItem
                      index={index + 1}
                      item={item}
                      onAnswer={(correct) => gradeQuiz(active.topicId, item, correct)}
                    />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="panel p-5">
            <p className="label">Story archive</p>
            <p className="mt-1 font-serif text-2xl tabular-nums">
              {readCount}
              <span className="text-base text-parchment-400"> / {readingRefs.length} read</span>
            </p>
            <ProgressBar
              className="mt-3"
              value={readingRefs.length ? (readCount / readingRefs.length) * 100 : 0}
              label={`Stories read: ${readCount} of ${readingRefs.length}`}
            />
            {tomorrow ? (
              <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                <p className="label">Next up</p>
                <p className="mt-1 text-sm text-parchment-100">{tomorrow.reading.title}</p>
                <p className="mt-0.5 text-xs text-parchment-400">{tomorrow.eraTitle}</p>
              </div>
            ) : null}
            <p className="mt-3 text-xs leading-relaxed text-parchment-400">
              A new story is picked for each day. You can read any story early from the archive.
            </p>
          </div>

          <div className="panel p-5 text-xs leading-relaxed text-parchment-400">
            <p className="label mb-2">Why a story a day?</p>
            A short daily read builds the background knowledge that flashcards depend on — and the
            streak gives you a reason to come back.
          </div>
        </aside>
      </div>

      <section aria-labelledby="archive-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="archive-heading" className="text-2xl">
              All stories
            </h2>
            <p className="mt-1 text-sm text-parchment-300">
              Every reading in the library, in course order. Read them in any order.
            </p>
          </div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {readingRefs.map((ref) => {
            const done = state.storiesRead[ref.reading.id];
            const isActive = ref.reading.id === active.reading.id;
            return (
              <li key={ref.reading.id}>
                <Link
                  to={`/daily?story=${encodeURIComponent(ref.reading.id)}`}
                  className={`flex h-full flex-col rounded-2xl border p-4 transition-colors ${
                    isActive
                      ? 'border-brass-500/60 bg-brass-500/5'
                      : 'border-ink-700/80 bg-ink-900/60 hover:border-brass-500/40'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-parchment-400">{ref.eraTitle}</span>
                    <span className="ml-auto text-parchment-400">{readingMinutes(ref.reading.body)} min</span>
                  </div>
                  <p className="mt-1.5 font-serif text-lg leading-snug text-parchment-100">
                    {ref.reading.title}
                  </p>
                  <p className="mt-1 text-xs text-parchment-400">{ref.topicTitle}</p>
                  <p className="mt-3 text-[11px]">
                    {done ? (
                      <span className="text-sage-300">✓ Read {formatHumanDate(done.date)}</span>
                    ) : ref.reading.id === todaysPick?.reading.id ? (
                      <span className="text-brass-300">Today’s story</span>
                    ) : (
                      <span className="text-parchment-400">Unread</span>
                    )}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function CheckItem({
  index,
  item,
  onAnswer,
}: {
  index: number;
  item: QuizItem;
  onAnswer: (correct: boolean) => void;
}) {
  const [draft, setDraft] = useState('');
  const [answer, setAnswer] = useState<{ correct: boolean; given: string } | null>(null);

  const record = (correct: boolean, given: string) => {
    if (answer) return;
    setAnswer({ correct, given });
    onAnswer(correct);
  };

  const submitShort = (event: FormEvent) => {
    event.preventDefault();
    if (answer || !draft.trim()) return;
    record(isShortAnswerCorrect(item, draft), draft.trim());
  };

  const correctLabel =
    item.type === 'mcq' ? item.options[item.answerIndex] : item.acceptedAnswers[0];

  return (
    <div>
      <p className="label">
        Check {index} · {item.type === 'mcq' ? 'Multiple choice' : 'Short answer'}
      </p>
      <h3 className="mt-2 text-lg leading-snug">{item.prompt}</h3>

      {item.type === 'mcq' ? (
        <ul className="mt-4 space-y-2">
          {item.options.map((option, optionIndex) => {
            const isCorrect = optionIndex === item.answerIndex;
            const isChosen = answer?.given === option;
            let tone =
              'border-ink-700 bg-ink-950/40 text-parchment-200 hover:border-brass-500/50 hover:bg-ink-850';
            if (answer) {
              if (isCorrect) tone = 'border-sage-400/60 bg-sage-400/10 text-sage-300';
              else if (isChosen) tone = 'border-clay-400/60 bg-clay-400/10 text-clay-400';
              else tone = 'border-ink-800 bg-ink-950/30 text-parchment-400';
            }
            return (
              <li key={option}>
                <button
                  type="button"
                  disabled={Boolean(answer)}
                  onClick={() => record(isCorrect, option)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-default ${tone}`}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[10px] font-semibold">
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span>{option}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <form onSubmit={submitShort} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor={`check-${item.id}`} className="sr-only">
            Your answer
          </label>
          <input
            id={`check-${item.id}`}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={Boolean(answer)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Type your answer…"
            className="input"
          />
          <button type="submit" className="btn-primary shrink-0" disabled={Boolean(answer) || !draft.trim()}>
            Check
          </button>
        </form>
      )}

      {answer ? (
        <div
          role="status"
          className={`mt-4 rounded-xl border p-3 text-sm ${
            answer.correct ? 'border-sage-400/40 bg-sage-400/5' : 'border-clay-400/40 bg-clay-400/5'
          }`}
        >
          <p className={answer.correct ? 'font-semibold text-sage-300' : 'font-semibold text-clay-400'}>
            {answer.correct ? (
              'Correct'
            ) : (
              <>
                Not quite — answer:{' '}
                <span className="font-medium text-parchment-100">{correctLabel}</span>
              </>
            )}
          </p>
          {item.explanation ? (
            <p className="mt-1.5 text-xs leading-relaxed text-parchment-300">{item.explanation}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
