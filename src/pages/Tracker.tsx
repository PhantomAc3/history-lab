import { Link } from 'react-router-dom';
import { Badge, PageHeader, ProgressBar, StatCard } from '../components/ui';
import { cardRefs, eras } from '../content';
import { formatHumanDate, todayISO } from '../lib/date';
import { computeMilestones, countUnlocked } from '../lib/milestones';
import { activitySeries, computeLongestStreak, computeStreak, eraStats, missedConcepts, overallStats } from '../lib/stats';
import { useStore } from '../state/store';

const HEAT_CLASSES = [
  'bg-ink-800 border-ink-700',
  'bg-brass-600/35 border-brass-600/40',
  'bg-brass-500/60 border-brass-500/60',
  'bg-brass-400/90 border-brass-300',
];

function heatLevel(count: number): number {
  if (count <= 0) return 0;
  if (count < 5) return 1;
  if (count < 10) return 2;
  return 3;
}

export function Tracker() {
  const { state } = useStore();
  const today = todayISO();
  const stats = overallStats(cardRefs, state.progress, state.days, state.quizLog, today);
  const streak = computeStreak(state.days, today);
  const longest = computeLongestStreak(state.days);
  const activity = activitySeries(state.days, today, 30);
  const missed = missedConcepts(cardRefs, state.progress);
  const totalCards = cardRefs.length;
  const milestones = computeMilestones(state);
  const unlocked = countUnlocked(milestones);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Tracker" title="Progress & memory">
        Your streak, completion per era and the concepts that keep slipping. Everything here is
        derived from reviews saved in this browser.
      </PageHeader>

      <section aria-label="Key statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Current streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} hint={`Longest: ${longest}`} />
        <StatCard label="Total reviews" value={stats.reviews} hint="Cards + quiz answers" />
        <StatCard label="Cards started" value={`${stats.cardsStudied}/${totalCards}`} hint={`${stats.fresh} untouched`} />
        <StatCard label="Mastered" value={stats.mastered} hint="Interval ≥ 21 days" />
        <StatCard label="Due today" value={stats.due} hint="Scheduled for now" />
        <StatCard label="Quiz accuracy" value={stats.accuracy === null ? '—' : `${stats.accuracy}%`} hint={`${state.quizLog.length} attempts`} />
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="milestones-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label">Unlockables</p>
            <h2 id="milestones-heading" className="mt-1 text-xl">
              Milestones
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-parchment-300">
              Small achievements earned across every section — stories, the ideas feed, dilemmas,
              exams and flashcard reviews. They are calculated from your saved progress, so nothing
              extra is stored.
            </p>
          </div>
          <Badge tone={unlocked > 0 ? 'brass' : 'muted'}>
            {unlocked} of {milestones.length} unlocked
          </Badge>
        </div>

        <ProgressBar
          className="mt-4"
          value={milestones.length ? (unlocked / milestones.length) * 100 : 0}
          label={`Milestones: ${unlocked} of ${milestones.length} unlocked`}
        />

        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {milestones.map((milestone) => (
            <li
              key={milestone.id}
              className={`rounded-xl border p-4 ${
                milestone.unlocked
                  ? 'border-brass-500/40 bg-brass-500/5'
                  : 'border-ink-700/80 bg-ink-950/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                    milestone.unlocked
                      ? 'border-brass-400 bg-brass-500 text-ink-950'
                      : 'border-ink-600 bg-ink-900 text-parchment-400'
                  }`}
                >
                  {milestone.unlocked ? '✓' : '·'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <h3
                      className={`text-sm font-semibold ${
                        milestone.unlocked ? 'text-parchment-100' : 'text-parchment-200'
                      }`}
                    >
                      {milestone.title}
                    </h3>
                    <span className="text-[11px] tabular-nums text-parchment-400">
                      {milestone.unlocked ? 'Unlocked' : `${milestone.current}/${milestone.target}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-parchment-400">
                    {milestone.description}
                  </p>
                  {!milestone.unlocked ? (
                    <ProgressBar
                      className="mt-2.5"
                      value={(milestone.current / milestone.target) * 100}
                      label={`${milestone.title}: ${milestone.current} of ${milestone.target}`}
                    />
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="activity-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="activity-heading" className="text-xl">
              Last 30 days
            </h2>
            <p className="mt-1 text-sm text-parchment-300">
              Each square is one day. Any review, quiz answer, daily story, completed dilemma or
              practice exam keeps the streak alive.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-parchment-400">
            <span>Less</span>
            {HEAT_CLASSES.map((cls, index) => (
              <span key={index} className={`h-3 w-3 rounded-sm border ${cls}`} aria-hidden="true" />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-10 gap-1.5 sm:gap-2" role="list" aria-label="Daily activity, last 30 days">
          {activity.map((day) => (
            <div
              key={day.date}
              role="listitem"
              title={`${formatHumanDate(day.date)}: ${day.count} activit${day.count === 1 ? 'y' : 'ies'}`}
              className={`aspect-square rounded-md border ${HEAT_CLASSES[heatLevel(day.count)]} ${
                day.date === today ? 'ring-2 ring-brass-300/70 ring-offset-2 ring-offset-ink-900' : ''
              }`}
            >
              <span className="sr-only">
                {formatHumanDate(day.date)}: {day.count} activit{day.count === 1 ? 'y' : 'ies'}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-parchment-400">
          <span>{formatHumanDate(activity[0].date)}</span>
          <span>Today</span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="panel p-5 sm:p-6" aria-labelledby="eras-progress-heading">
          <h2 id="eras-progress-heading" className="text-xl">
            Completion by era
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            “Started” means a card has been reviewed at least once. Mastered cards have a review
            interval of three weeks or more.
          </p>

          <ul className="mt-5 space-y-5">
            {eras.map((era) => {
              const eraStat = eraStats(era, state.progress, today);
              return (
                <li key={era.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/topic/${era.topics[0]?.id ?? ''}`} className="text-sm font-medium text-parchment-100 hover:text-brass-300">
                      {era.title}
                    </Link>
                    <span className="text-sm tabular-nums text-brass-300">{eraStat.percent}%</span>
                  </div>
                  <ProgressBar
                    className="mt-2"
                    value={eraStat.percent}
                    label={`${era.title}: ${eraStat.percent}% of cards started`}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-parchment-400">
                    <span>
                      Started {eraStat.studied}/{eraStat.total}
                    </span>
                    <span>Mastered {eraStat.mastered}</span>
                    <span>Due {eraStat.due}</span>
                    <span className={eraStat.missed > 0 ? 'text-clay-400' : ''}>Missed {eraStat.missed}</span>
                    <Link to={`/study?era=${era.id}&mode=missed`} className="link ml-auto">
                      Review missed
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel p-5 sm:p-6" aria-labelledby="missed-heading">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="missed-heading" className="text-xl">
                Missed concepts queue
              </h2>
              <p className="mt-1 text-sm text-parchment-300">
                Cards graded “Again”, answered wrong in a quiz, or that have lapsed at least once.
                Most lapsed appear first.
              </p>
            </div>
            {missed.length > 0 ? (
              <Link to="/study?mode=missed" className="btn-secondary shrink-0">
                Review all
              </Link>
            ) : null}
          </div>

          {missed.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-ink-700 p-5 text-sm text-parchment-400">
              Nothing queued. Missed cards will collect here as you study.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-ink-800">
              {missed.slice(0, 12).map(({ ref, progress }) => (
                <li key={ref.card.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-parchment-100">{ref.card.prompt}</p>
                      <p className="mt-0.5 text-xs text-parchment-400">
                        {ref.eraTitle} · {ref.topicTitle}
                      </p>
                      <p className="mt-1 text-xs text-parchment-300">
                        <span className="text-parchment-400">Answer:</span> {ref.card.answer}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="rounded-full border border-clay-400/30 bg-clay-400/10 px-2 py-0.5 text-[11px] text-clay-400">
                        {progress.lapses} lapse{progress.lapses === 1 ? '' : 's'}
                      </span>
                      <Link to={`/study?topic=${ref.topicId}&mode=missed`} className="link text-xs">
                        Study
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {missed.length > 12 ? (
            <p className="mt-3 text-xs text-parchment-400">
              Showing 12 of {missed.length} — use “Review all” to clear the queue.
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
