import { Link, useParams } from 'react-router-dom';
import { MarkdownView } from '../components/MarkdownView';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, ProgressBar } from '../components/ui';
import { findTopic } from '../content';
import { formatYear, todayISO } from '../lib/date';
import { useStore } from '../state/store';
import { NotFound } from './NotFound';

/** HashRouter owns the URL hash, so in-page jumps use scrollIntoView instead of #anchors. */
function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function TopicPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const { state } = useStore();
  const found = findTopic(topicId);

  if (!found) {
    return <NotFound message="That topic does not exist in your content folder." />;
  }

  const { era, topic } = found;
  const today = todayISO();
  const started = topic.cards.filter((card) => state.progress[card.id]).length;
  const due = topic.cards.filter((card) => {
    const item = state.progress[card.id];
    return item && item.due <= today;
  }).length;
  const missed = topic.cards.filter((card) => {
    const item = state.progress[card.id];
    return item && (item.lastQuality < 3 || item.lapses > 0);
  }).length;
  const percent = topic.cards.length ? Math.round((started / topic.cards.length) * 100) : 0;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-parchment-400">
        <Link to="/library" className="link">
          Library
        </Link>
        <span aria-hidden="true">/</span>
        <span>{era.title}</span>
        <span aria-hidden="true">/</span>
        <span className="text-parchment-200">{topic.title}</span>
      </nav>

      <header className="mb-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={era.period === 'ancient' ? 'brass' : 'sage'}>{era.period}</Badge>
          <span className="text-xs text-parchment-400">
            {formatYear(era.range.start)} – {formatYear(era.range.end)}
          </span>
          {topic.tags?.map((tag) => (
            <span key={tag} className="rounded-md bg-ink-800 px-1.5 py-0.5 text-[11px] text-parchment-400">
              #{tag}
            </span>
          ))}
        </div>
        <h1 className="mt-3 text-3xl sm:text-4xl">{topic.title}</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-parchment-300">{topic.summary}</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="readings-heading" className="space-y-5">
            <h2 id="readings-heading" className="text-2xl">
              Reading cards
            </h2>
            {topic.readings.length === 0 ? (
              <p className="text-sm text-parchment-400">No readings in this topic yet.</p>
            ) : (
              topic.readings.map((reading, index) => (
                <article key={reading.id} id={reading.id} className="panel p-5 sm:p-6">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-brass-500">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-xl">{reading.title}</h3>
                  </div>
                  <div className="mt-4">
                    <MarkdownView markdown={reading.body} />
                  </div>
                  <SourceNotes sources={reading.sources} />
                </article>
              ))
            )}
          </section>

          <section aria-labelledby="cards-heading" className="space-y-4">
            <div>
              <h2 id="cards-heading" className="text-2xl">
                Flashcards
              </h2>
              <p className="mt-1 text-sm text-parchment-300">
                Try to answer before opening each card. Honest self-grading is what makes the
                schedule work.
              </p>
            </div>
            <div className="space-y-2">
              {topic.cards.map((card) => {
                const item = state.progress[card.id];
                return (
                  <details key={card.id} className="panel group px-4 py-3">
                    <summary className="flex cursor-pointer list-none items-start gap-3">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !item
                            ? 'bg-ink-500'
                            : item.lastQuality < 3 || item.lapses > 0
                              ? 'bg-clay-400'
                              : 'bg-sage-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="flex-1 text-sm font-medium text-parchment-100">
                        {card.prompt}
                      </span>
                      <span className="shrink-0 text-[11px] text-parchment-400">
                        {!item
                          ? 'new'
                          : item.due <= today
                            ? 'due'
                            : `due ${item.due}`}
                      </span>
                    </summary>
                    <div className="mt-3 border-t border-ink-800 pl-5 pt-3">
                      <p className="text-sm text-parchment-100">{card.answer}</p>
                      {card.detail ? (
                        <p className="mt-2 text-sm leading-relaxed text-parchment-300">{card.detail}</p>
                      ) : null}
                      <SourceNotes sources={card.sources} />
                    </div>
                  </details>
                );
              })}
            </div>
          </section>

          {topic.quizzes?.length ? (
            <section aria-labelledby="quiz-heading" className="panel p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 id="quiz-heading" className="text-2xl">
                    Quiz yourself
                  </h2>
                  <p className="mt-1 max-w-xl text-sm text-parchment-300">
                    {topic.quizzes.length} questions — multiple choice and short answer. Linked
                    answers also update the flashcard schedule.
                  </p>
                </div>
                <Link to={`/quiz/${topic.id}`} className="btn-primary shrink-0">
                  Start quiz
                </Link>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="panel p-5">
            <p className="label">Topic progress</p>
            <p className="mt-1 font-serif text-3xl tabular-nums">{percent}%</p>
            <ProgressBar className="mt-3" value={percent} label={`${topic.title}: ${percent}% studied`} />
            <p className="mt-2 text-xs text-parchment-400">
              {started}/{topic.cards.length} cards started · {due} due · {missed} to revisit
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link to={`/study?topic=${topic.id}`} className="btn-primary">
                Study these {topic.cards.length} cards
              </Link>
              {missed > 0 ? (
                <Link to={`/study?topic=${topic.id}&mode=missed`} className="btn-secondary">
                  Review {missed} missed
                </Link>
              ) : null}
              <Link to={`/study?topic=${topic.id}&mode=new`} className="btn-ghost">
                Only new cards
              </Link>
            </div>
          </div>

          <div className="panel p-5">
            <p className="label">In this topic</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {topic.readings.map((reading) => (
                <li key={reading.id}>
                  <button
                    type="button"
                    onClick={() => scrollToId(reading.id)}
                    className="text-left text-parchment-300 hover:text-brass-300"
                  >
                    {reading.title}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => scrollToId('cards-heading')}
                  className="text-left text-parchment-300 hover:text-brass-300"
                >
                  Flashcards ({topic.cards.length})
                </button>
              </li>
            </ul>
          </div>

          <div className="panel p-5 text-xs leading-relaxed text-parchment-400">
            <p className="label mb-2">Scheduling</p>
            Cards you mark “Good” or “Easy” move out to 1 day, then 6 days, then longer intervals.
            Cards you miss come back tomorrow and join the missed queue.
          </div>
        </aside>
      </div>
    </div>
  );
}
