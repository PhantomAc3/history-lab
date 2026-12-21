import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, EmptyState, PageHeader } from '../components/ui';
import { allEvents, eras } from '../content';
import { centuryLabel, formatYear } from '../lib/date';
import type { Era, TimelineEvent } from '../types';

interface Entry {
  event: TimelineEvent;
  era: Era;
}

const SORTED: Entry[] = [...allEvents].sort(
  (a, b) => a.event.year - b.event.year || a.event.title.localeCompare(b.event.title),
);

function eventYear(event: TimelineEvent): string {
  return event.dateLabel ?? formatYear(event.year);
}

export function Timeline() {
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(
    () => (eraFilter === 'all' ? SORTED : SORTED.filter((entry) => entry.era.id === eraFilter)),
    [eraFilter],
  );

  // Derived selection keeps the panel meaningful when the filter changes.
  const selected: Entry | undefined =
    visible.find((entry) => entry.event.id === selectedId) ?? visible[0];

  const related = useMemo(() => {
    if (!selected) return { causes: [] as Entry[], effects: [] as Entry[] };
    const byId = new Map(SORTED.map((entry) => [entry.event.id, entry]));
    const causes = (selected.event.causes ?? [])
      .map((id) => byId.get(id))
      .filter((entry): entry is Entry => Boolean(entry));
    const effects = SORTED.filter((entry) => entry.event.causes?.includes(selected.event.id));
    return { causes, effects };
  }, [selected]);

  const grouped = useMemo(() => {
    const groups: Array<{ label: string; entries: Entry[] }> = [];
    for (const entry of visible) {
      const label = centuryLabel(entry.event.year);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.entries.push(entry);
      else groups.push({ label, entries: [entry] });
    }
    return groups;
  }, [visible]);

  const select = (id: string) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      document.getElementById('event-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Timeline" title="Cause and consequence">
        Events in order, with the links between them made explicit. Select an event to see what
        contributed to it and what followed. Debated causal claims are flagged rather than hidden.
      </PageHeader>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter timeline by era">
        <button
          type="button"
          aria-pressed={eraFilter === 'all'}
          onClick={() => {
            setEraFilter('all');
            setSelectedId(null);
          }}
          className={`chip ${eraFilter === 'all' ? 'chip-active' : ''}`}
        >
          All eras
        </button>
        {eras.map((era) => (
          <button
            key={era.id}
            type="button"
            aria-pressed={eraFilter === era.id}
            onClick={() => {
              setEraFilter(era.id);
              setSelectedId(null);
            }}
            className={`chip ${eraFilter === era.id ? 'chip-active' : ''}`}
          >
            {era.shortTitle ?? era.title}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="No events yet">
          <p>Add timeline events to an era file in content/eras/ to see them here.</p>
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <div className="order-2 min-w-0 space-y-8 lg:order-1">
            {grouped.map((group) => (
              <section key={group.label} aria-label={group.label}>
                <h2 className="label mb-3">{group.label}</h2>
                <ol className="relative ml-2 space-y-2 border-l border-ink-700 pl-6">
                  {group.entries.map((entry) => {
                    const isSelected = selected?.event.id === entry.event.id;
                    const isCause = related.causes.some((item) => item.event.id === entry.event.id);
                    const isEffect = related.effects.some((item) => item.event.id === entry.event.id);
                    return (
                      <li key={entry.event.id} className="relative">
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[1.94rem] top-4 h-3 w-3 rounded-full border-2 ${
                            isSelected
                              ? 'border-brass-300 bg-brass-500'
                              : isCause
                                ? 'border-brass-500/70 bg-ink-900'
                                : isEffect
                                  ? 'border-sage-400/80 bg-ink-900'
                                  : 'border-ink-500 bg-ink-900'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => select(entry.event.id)}
                          aria-pressed={isSelected}
                          className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                            isSelected
                              ? 'border-brass-500/60 bg-brass-500/10'
                              : isCause
                                ? 'border-brass-500/25 bg-ink-900/60 hover:border-brass-500/50'
                                : isEffect
                                  ? 'border-sage-400/25 bg-ink-900/60 hover:border-sage-400/50'
                                  : 'border-ink-800 bg-ink-900/40 hover:border-ink-600 hover:bg-ink-900'
                          }`}
                        >
                          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="font-mono text-xs text-brass-400">
                              {eventYear(entry.event)}
                            </span>
                            <span className="text-sm font-medium text-parchment-100">
                              {entry.event.title}
                            </span>
                            {entry.event.certainty === 'debated' ? (
                              <span className="text-[11px] text-clay-400">debated</span>
                            ) : null}
                          </span>
                          {isSelected ? (
                            <span className="mt-1 block text-xs text-parchment-400">
                              {entry.era.shortTitle ?? entry.era.title}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
            <p className="text-xs text-parchment-400">
              <span className="mr-1 inline-block h-2 w-2 rounded-full border-2 border-brass-500/70 align-middle" />{' '}
              contributed to the selected event ·{' '}
              <span className="mx-1 inline-block h-2 w-2 rounded-full border-2 border-sage-400/80 align-middle" />{' '}
              followed from it
            </p>
          </div>

          <aside
            id="event-detail"
            className="panel order-1 scroll-mt-28 p-5 lg:sticky lg:top-24 lg:order-2"
            aria-live="polite"
          >
            {selected ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brass">{eventYear(selected.event)}</Badge>
                  <Link to="/library" className="text-xs text-parchment-400 hover:text-brass-300">
                    {selected.era.shortTitle ?? selected.era.title}
                  </Link>
                  {selected.event.certainty === 'debated' ? (
                    <Badge tone="clay">historians debate this</Badge>
                  ) : null}
                </div>
                <h2 className="mt-3 text-2xl leading-snug">{selected.event.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-parchment-300">
                  {selected.event.summary}
                </p>

                <SourceNotes sources={selected.event.sources} />

                <div className="mt-5 space-y-4">
                  <div>
                    <h3 className="label">Influenced by</h3>
                    {related.causes.length === 0 ? (
                      <p className="mt-1.5 text-xs text-parchment-400">
                        No earlier events are linked as causes.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {related.causes.map((entry) => (
                          <li key={entry.event.id}>
                            <button
                              type="button"
                              onClick={() => select(entry.event.id)}
                              className="group flex w-full items-baseline gap-2 rounded-lg border border-brass-500/25 bg-brass-500/5 px-3 py-2 text-left text-sm text-parchment-100 transition-colors hover:border-brass-500/60"
                            >
                              <span className="font-mono text-[11px] text-brass-400">
                                {formatYear(entry.event.year)}
                              </span>
                              <span className="group-hover:text-brass-300">{entry.event.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h3 className="label">Contributed to</h3>
                    {related.effects.length === 0 ? (
                      <p className="mt-1.5 text-xs text-parchment-400">
                        No later events cite this one as a cause.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {related.effects.map((entry) => (
                          <li key={entry.event.id}>
                            <button
                              type="button"
                              onClick={() => select(entry.event.id)}
                              className="group flex w-full items-baseline gap-2 rounded-lg border border-sage-400/25 bg-sage-400/5 px-3 py-2 text-left text-sm text-parchment-100 transition-colors hover:border-sage-400/60"
                            >
                              <span className="font-mono text-[11px] text-sage-300">
                                {formatYear(entry.event.year)}
                              </span>
                              <span className="group-hover:text-sage-300">{entry.event.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex gap-2 border-t border-ink-800 pt-4">
                  <Link to={`/study?era=${selected.era.id}`} className="btn-secondary flex-1">
                    Study this era
                  </Link>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </div>
  );
}
