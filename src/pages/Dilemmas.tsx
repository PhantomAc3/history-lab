import { Link } from 'react-router-dom';
import { Badge, EmptyState, PageHeader } from '../components/ui';
import { dilemmas } from '../content';
import { dilemmaOfTheDay } from '../lib/daily';
import { formatHumanDate, todayISO } from '../lib/date';
import { dominantValues } from '../lib/dilemmas';
import { useStore } from '../state/store';
import type { Dilemma, DilemmaResult } from '../types';

function latestResult(results: DilemmaResult[], dilemmaId: string): DilemmaResult | undefined {
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i].dilemmaId === dilemmaId) return results[i];
  }
  return undefined;
}

function leanLabel(dilemma: Dilemma, result: DilemmaResult): string {
  const top = dominantValues(dilemma.values, result.profile);
  return top.length ? top.map((value) => value.label).join(' & ') : 'No clear lean';
}

export function Dilemmas() {
  const { state } = useStore();
  const today = todayISO();
  const featured = dilemmaOfTheDay(dilemmas, today);

  if (!featured) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState title="No dilemmas yet">
          <p>
            Add a JSON file to <code className="font-mono text-brass-300">content/dilemmas/</code> to
            create your first branching scenario.
          </p>
        </EmptyState>
      </div>
    );
  }

  const featuredResult = latestResult(state.dilemmas, featured.id);
  const featuredDoneToday = featuredResult?.date === today;
  const others = dilemmas.filter((item) => item.id !== featured.id);
  const completedCount = dilemmas.filter((item) => latestResult(state.dilemmas, item.id)).length;

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Dilemmas" title="Step into the moment">
        Put yourself in a real historical setting and make the call. There are no right answers —
        after your last choice you will see what your decisions leaned toward, and what actually
        happened.
      </PageHeader>

      <section className="panel relative overflow-hidden p-6 sm:p-8" aria-labelledby="featured-heading">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-70"
          style={{
            background:
              'radial-gradient(28rem 18rem at 100% 0%, rgba(212,149,74,0.16), transparent 65%)',
          }}
          aria-hidden="true"
        />
        <div className="relative max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brass">Dilemma of the day</Badge>
            <Badge tone="muted">{featured.eraLabel}</Badge>
            <span className="text-xs text-parchment-400">
              {featured.estimatedMinutes} min · {featured.scenes.length} scenes
            </span>
          </div>
          <h2 id="featured-heading" className="mt-3 text-3xl leading-tight sm:text-4xl">
            {featured.title}
          </h2>
          <p className="mt-1 text-sm text-parchment-300">{featured.subtitle}</p>
          <p className="mt-4 text-base leading-relaxed text-parchment-200">{featured.setting}</p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="label mr-1">Explores</span>
            {featured.values.map((value) => (
              <span
                key={value.id}
                className="rounded-full border border-ink-600 bg-ink-950/50 px-3 py-0.5 text-xs text-parchment-300"
              >
                {value.label}
              </span>
            ))}
          </div>

          {featuredDoneToday ? (
            <p className="mt-5 text-sm text-sage-300">
              ✓ You played today’s dilemma — your run leaned toward {leanLabel(featured, featuredResult!)}.
            </p>
          ) : featuredResult ? (
            <p className="mt-5 text-sm text-parchment-300">
              Last played {formatHumanDate(featuredResult.date)} · leaned toward{' '}
              <span className="text-parchment-100">{leanLabel(featured, featuredResult)}</span>
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to={`/dilemmas/${featured.id}`} className="btn-primary">
              {featuredDoneToday ? 'Play again' : featuredResult ? 'Play again' : 'Step into the dilemma'}
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path
                  d="M5 12h14m-5-6 6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <span className="text-xs text-parchment-400">
              {completedCount} of {dilemmas.length} dilemmas completed
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl">
          How a dilemma works
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Step in',
              body: 'Read the setting. You take a role in a real time and place — with imperfect information, like the people who were there.',
            },
            {
              step: '02',
              title: 'Choose',
              body: 'Each scene asks what you do. Some choices lead to different next scenes, and each one adds weight to a set of values.',
            },
            {
              step: '03',
              title: 'Reflect',
              body: 'At the end you see the values your path leaned toward, then what actually happened — with sources, and the reminder that the scenario is imagined.',
            },
          ].map((item) => (
            <div key={item.step} className="panel p-5">
              <p className="font-mono text-xs text-brass-500">{item.step}</p>
              <h3 className="mt-2 text-lg">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-parchment-300">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {others.length > 0 ? (
        <section aria-labelledby="all-dilemmas-heading">
          <h2 id="all-dilemmas-heading" className="text-2xl">
            More dilemmas
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            Each one takes about five minutes. You can replay any dilemma and compare how differently
            you choose.
          </p>
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {others.map((dilemma) => {
              const result = latestResult(state.dilemmas, dilemma.id);
              const doneToday = result?.date === today;
              return (
                <li key={dilemma.id}>
                  <article className="panel flex h-full flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-parchment-400">
                      <Badge tone="muted">{dilemma.eraLabel}</Badge>
                      <span>{dilemma.estimatedMinutes} min</span>
                      {result ? (
                        <span className="ml-auto text-sage-300">
                          {doneToday ? '✓ Played today' : `✓ Played ${formatHumanDate(result.date)}`}
                        </span>
                      ) : (
                        <span className="ml-auto">Not played yet</span>
                      )}
                    </div>
                    <h3 className="mt-3 text-xl">{dilemma.title}</h3>
                    <p className="mt-1 text-sm text-parchment-300">{dilemma.subtitle}</p>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-parchment-400">
                      {dilemma.setting}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {dilemma.values.map((value) => (
                        <span
                          key={value.id}
                          className="rounded-full border border-ink-600 px-2.5 py-0.5 text-[11px] text-parchment-400"
                        >
                          {value.label}
                        </span>
                      ))}
                    </div>

                    {result ? (
                      <p className="mt-4 text-xs text-parchment-400">
                        Last run leaned toward{' '}
                        <span className="text-parchment-100">{leanLabel(dilemma, result)}</span>
                      </p>
                    ) : null}

                    <div className="mt-5 flex items-center gap-2">
                      <Link to={`/dilemmas/${dilemma.id}`} className="btn-secondary">
                        {result ? 'Play again' : 'Play this dilemma'}
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="rounded-2xl border border-ink-700/70 bg-ink-950/40 p-4 text-xs leading-relaxed text-parchment-400">
        Every dilemma is an imagined situation set against a real historical background. The facts
        shown at the end — dates, laws, people and sources — are the history; your role in the scene
        is fiction. No choice is graded or shared with anyone.
      </p>
    </div>
  );
}
