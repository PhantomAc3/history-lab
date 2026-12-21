import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SourceNotes } from '../components/SourceNotes';
import { EmptyState, ProgressBar } from '../components/ui';
import { findTopic } from '../content';
import { isShortAnswerCorrect } from '../lib/quiz';
import { useStore } from '../state/store';
import type { Era, Topic } from '../types';
import { NotFound } from './NotFound';

export function Quiz() {
  const { topicId } = useParams<{ topicId: string }>();
  const found = findTopic(topicId);

  if (!found) {
    return <NotFound message="That quiz does not exist in your content folder." />;
  }
  return <QuizRunner key={found.topic.id} era={found.era} topic={found.topic} />;
}

interface Answer {
  correct: boolean;
  given: string;
}

function QuizRunner({ era, topic }: { era: Era; topic: Topic }) {
  const { gradeQuiz } = useStore();
  const items = topic.quizzes ?? [];

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [draft, setDraft] = useState('');
  const [finished, setFinished] = useState(false);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState title="No quiz for this topic yet">
          <p>
            Flashcards are still available. You can add quiz items to this topic in its JSON file —
            see <code className="font-mono text-brass-300">content/SCHEMA.md</code>.
          </p>
          <Link to={`/topic/${topic.id}`} className="btn-primary">
            Back to topic
          </Link>
        </EmptyState>
      </div>
    );
  }

  const total = items.length;
  const correctCount = Object.values(answers).filter((answer) => answer.correct).length;

  const reset = () => {
    setIndex(0);
    setAnswers({});
    setDraft('');
    setFinished(false);
  };

  if (finished) {
    const percent = Math.round((correctCount / total) * 100);
    return (
      <div className="mx-auto max-w-3xl">
        <div className="panel p-6 sm:p-8">
          <p className="label">Quiz complete</p>
          <h1 className="mt-2 text-3xl">
            {correctCount} / {total} correct
          </h1>
          <p className="mt-2 text-sm text-parchment-300">
            {percent === 100
              ? 'Full marks. The linked flashcards have been pushed further into the future.'
              : 'Wrong answers were graded as lapses, so those cards return tomorrow. Review them below.'}
          </p>

          <div className="mt-5">
            <ProgressBar value={percent} label={`Quiz score: ${percent}%`} />
          </div>

          <ol className="mt-6 space-y-3">
            {items.map((item) => {
              const answer = answers[item.id];
              const ok = answer?.correct;
              return (
                <li
                  key={item.id}
                  className={`rounded-xl border p-4 ${
                    ok ? 'border-sage-400/30 bg-sage-400/5' : 'border-clay-400/30 bg-clay-400/5'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                        ok ? 'bg-sage-400 text-ink-950' : 'bg-clay-400 text-ink-950'
                      }`}
                      aria-hidden="true"
                    >
                      {ok ? '✓' : '✕'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-parchment-100">{item.prompt}</p>
                      <p className="mt-1 text-xs text-parchment-400">
                        Your answer: <span className="text-parchment-200">{answer?.given || '—'}</span>
                        {!ok ? (
                          <>
                            {' '}
                            · Correct:{' '}
                            <span className="text-sage-300">
                              {item.type === 'mcq' ? item.options[item.answerIndex] : item.acceptedAnswers[0]}
                            </span>
                          </>
                        ) : null}
                      </p>
                      {item.explanation ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-parchment-300">{item.explanation}</p>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-7 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={reset}>
              Try again
            </button>
            {correctCount < total ? (
              <Link to={`/study?topic=${topic.id}&mode=missed`} className="btn-secondary">
                Review missed cards
              </Link>
            ) : null}
            <Link to={`/topic/${topic.id}`} className="btn-ghost">
              Back to topic
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const item = items[index];
  const answer = answers[item.id];

  const record = (correct: boolean, given: string) => {
    if (answer) return;
    setAnswers((previous) => ({ ...previous, [item.id]: { correct, given } }));
    gradeQuiz(topic.id, item, correct);
  };

  const submitShort = (event: FormEvent) => {
    event.preventDefault();
    if (answer || !draft.trim()) return;
    record(isShortAnswerCorrect(item, draft), draft.trim());
  };

  const next = () => {
    if (index + 1 >= total) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setDraft('');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-parchment-400">
        <Link to="/library" className="link">
          Library
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/topic/${topic.id}`} className="link">
          {topic.title}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-parchment-200">Quiz</span>
      </nav>

      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="label">{era.shortTitle ?? era.title}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl">Quiz: {topic.title}</h1>
        </div>
        <span className="shrink-0 text-sm text-parchment-400 tabular-nums">
          {index + 1} / {total}
        </span>
      </div>

      <ProgressBar
        className="mb-6"
        value={(index / total) * 100}
        label={`Quiz progress: ${index} of ${total} answered`}
      />

      <section className="panel p-6 sm:p-8" aria-label="Question">
        <p className="label">
          Question {index + 1} · {item.type === 'mcq' ? 'Multiple choice' : 'Short answer'}
        </p>
        <h2 className="mt-3 text-xl leading-snug sm:text-2xl">{item.prompt}</h2>

        {item.type === 'mcq' ? (
          <ul className="mt-6 space-y-2">
            {item.options.map((option, optionIndex) => {
              const isCorrect = optionIndex === item.answerIndex;
              const isChosen = answer?.given === option;
              let tone = 'border-ink-700 bg-ink-950/40 text-parchment-200 hover:border-brass-500/50 hover:bg-ink-850';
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
                    className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors disabled:cursor-default ${tone}`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-[11px] font-semibold">
                      {String.fromCharCode(65 + optionIndex)}
                    </span>
                    <span>{option}</span>
                    {answer && isCorrect ? (
                      <span className="ml-auto text-xs font-semibold">Correct</span>
                    ) : null}
                    {answer && isChosen && !isCorrect ? (
                      <span className="ml-auto text-xs font-semibold">Your answer</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <form onSubmit={submitShort} className="mt-6">
            <label htmlFor={`answer-${item.id}`} className="label">
              Your answer
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id={`answer-${item.id}`}
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={Boolean(answer)}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Type the name, date or term…"
                className="input"
              />
              <button type="submit" className="btn-primary shrink-0" disabled={Boolean(answer) || !draft.trim()}>
                Check answer
              </button>
            </div>
            <p className="mt-2 text-xs text-parchment-400">
              Spelling is forgiving about capitals, accents and punctuation — but not about wrong
              dates.
            </p>
          </form>
        )}

        {answer ? (
          <div
            className={`mt-6 rounded-xl border p-4 ${
              answer.correct ? 'border-sage-400/40 bg-sage-400/5' : 'border-clay-400/40 bg-clay-400/5'
            }`}
            role="status"
          >
            <p
              className={`text-sm font-semibold ${
                answer.correct ? 'text-sage-300' : 'text-clay-400'
              }`}
            >
              {answer.correct ? 'Correct' : 'Not quite'}
              {!answer.correct ? (
                <span className="ml-2 font-normal text-parchment-300">
                  Answer:{' '}
                  <span className="font-medium text-parchment-100">
                    {item.type === 'mcq' ? item.options[item.answerIndex] : item.acceptedAnswers[0]}
                  </span>
                </span>
              ) : null}
            </p>
            {item.explanation ? (
              <p className="mt-2 text-sm leading-relaxed text-parchment-300">{item.explanation}</p>
            ) : null}
            <SourceNotes sources={item.sources} />
            <div className="mt-4">
              <button type="button" className="btn-primary" onClick={next} autoFocus>
                {index + 1 >= total ? 'See results' : 'Next question'}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
