import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { eras } from '../content';
import { formatYear, todayISO } from '../lib/date';
import { stripMarkdown } from '../lib/markdown';
import { eraStats } from '../lib/stats';
import { useStore } from '../state/store';
import type { Era, EraPeriod, Topic } from '../types';

const PERIODS: Array<{ value: 'all' | EraPeriod; label: string }> = [
  { value: 'all', label: 'All periods' },
  { value: 'ancient', label: 'Ancient' },
  { value: 'medieval', label: 'Medieval' },
  { value: 'modern', label: 'Modern' },
  { value: 'regional', label: 'Regional' },
];

function topicHaystack(topic: Topic): string {
  return [
    topic.title,
    topic.summary,
    ...(topic.tags ?? []),
    ...topic.readings.map((reading) => `${reading.title} ${stripMarkdown(reading.body)}`),
    ...topic.cards.map((card) => `${card.prompt} ${card.answer}`),
  ]
    .join(' ')
    .toLowerCase();
}

function sourceCount(topic: Topic): number {
  return (
    topic.readings.reduce((sum, reading) => sum + (reading.sources?.length ?? 0), 0) +
    topic.cards.reduce((sum, card) => sum + (card.sources?.length ?? 0), 0)
  );
}

function matchesEra(era: Era, query: string): boolean {
  return `${era.title} ${era.summary} ${era.period}`.toLowerCase().includes(query);
}

export function Library() {
  const { state } = useStore();
  const today = todayISO();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<'all' | EraPeriod>('all');

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return eras
      .filter((era) => period === 'all' || era.period === period)
      .map((era) => {
        if (!needle || matchesEra(era, needle)) return { era, topics: era.topics };
        return { era, topics: era.topics.filter((topic) => topicHaystack(topic).includes(needle)) };
      })
      .filter((entry) => entry.topics.length > 0);
  }, [query, period]);

  const availablePeriods = useMemo(() => {
    const present = new Set(eras.map((era) => era.period));
    return PERIODS.filter((item) => item.value === 'all' || present.has(item.value));
  }, []);

  const topicCount = results.reduce((sum, entry) => sum + entry.topics.length, 0);

  return (
    <div>
      <PageHeader eyebrow="Library" title="Eras & topics">
        Browse sourced reading cards by period, then jump straight into flashcards or a quiz for
        the topic you are working on.
      </PageHeader>

      <div className="panel mb-8 flex flex-col gap-4 p-4 sm:p-5">
        <label className="relative block">
          <span className="sr-only">Search eras, topics, readings and cards</span>
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment-400"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search: “cuneiform”, “cholera”, “enclosure”…"
            className="input pl-9"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by period">
          {availablePeriods.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={period === item.value}
              onClick={() => setPeriod(item.value)}
              className={`chip ${period === item.value ? 'chip-active' : ''}`}
            >
              {item.label}
            </button>
          ))}
          <span className="ml-auto self-center text-xs text-parchment-400">
            {topicCount} topic{topicCount === 1 ? '' : 's'} shown
          </span>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState title="Nothing matches that search">
          <p>
            Try a broader term, or clear the filters. You can also add your own eras and notes from
            the Data page.
          </p>
          <button
            type="button"
            className="btn-secondary mt-4"
            onClick={() => {
              setQuery('');
              setPeriod('all');
            }}
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="space-y-10">
          {results.map(({ era, topics }) => {
            const eraStat = eraStats(era, state.progress, today);
            return (
              <section key={era.id} aria-labelledby={`era-${era.id}`}>
                <div className="mb-4 flex flex-col gap-2 border-b border-ink-800 pb-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={era.period === 'ancient' ? 'brass' : 'sage'}>{era.period}</Badge>
                      <span className="text-xs text-parchment-400">
                        {formatYear(era.range.start)} – {formatYear(era.range.end)}
                      </span>
                    </div>
                    <h2 id={`era-${era.id}`} className="mt-2 text-2xl">
                      {era.title}
                    </h2>
                    <p className="mt-1 max-w-3xl text-sm text-parchment-300">{era.summary}</p>
                  </div>
                  <div className="w-full sm:w-52">
                    <div className="flex justify-between text-xs text-parchment-400">
                      <span>Era progress</span>
                      <span className="tabular-nums">{eraStat.percent}%</span>
                    </div>
                    <ProgressBar
                      className="mt-1.5"
                      value={eraStat.percent}
                      label={`${era.title}: ${eraStat.percent}% studied`}
                    />
                    <p className="mt-1 text-[11px] text-parchment-400">
                      {eraStat.studied}/{eraStat.total} cards started
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {topics.map((topic) => {
                    const studied = topic.cards.filter((card) => state.progress[card.id]).length;
                    return (
                      <Link
                        key={topic.id}
                        to={`/topic/${topic.id}`}
                        className="panel group flex flex-col p-5 transition-colors hover:border-brass-500/40 hover:bg-ink-850"
                      >
                        <h3 className="text-lg leading-snug group-hover:text-brass-300">
                          {topic.title}
                        </h3>
                        <p className="mt-2 flex-1 text-sm leading-relaxed text-parchment-300">
                          {topic.summary}
                        </p>
                        {topic.tags?.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {topic.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-ink-800 px-1.5 py-0.5 text-[11px] text-parchment-400"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-800 pt-3 text-xs text-parchment-400">
                          <span>{topic.readings.length} reading{topic.readings.length === 1 ? '' : 's'}</span>
                          <span>{topic.cards.length} cards</span>
                          <span>{topic.quizzes?.length ?? 0} quiz</span>
                          <span>{sourceCount(topic)} sources</span>
                          <span className="ml-auto text-brass-300">
                            {studied}/{topic.cards.length} studied
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <div className="panel flex flex-col gap-2 p-5 text-sm text-parchment-300 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-medium text-parchment-100">Bring your own notes.</span> Drop JSON
              decks into <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/eras/</code>{' '}
              and Markdown notes into <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/notes/</code>.
            </p>
            <Link to="/data" className="link shrink-0 text-sm">
              Content pipeline status →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
