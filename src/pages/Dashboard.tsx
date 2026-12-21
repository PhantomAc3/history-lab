import { Link } from 'react-router-dom';
import { cardRefs, dilemmas, eras, quizRefs, readingRefs } from '../content';
import { dilemmaOfTheDay, readingMinutes, storyOfTheDay } from '../lib/daily';
import { formatHumanDate, formatYear, todayISO } from '../lib/date';
import { examPercent } from '../lib/exam';
import { ideasReadOn } from '../lib/insights';
import { countDue } from '../lib/session';
import { eraStats, missedConcepts, overallStats } from '../lib/stats';
import { useStore } from '../state/store';
import { Badge, ProgressBar, StatCard } from '../components/ui';

type ActivityKind = 'story' | 'feed' | 'dilemma' | 'exam';

const ACTIVITY_ACCENT: Record<ActivityKind, string> = {
  story: 'border-t-sage-400/70',
  feed: 'border-t-brass-400/70',
  dilemma: 'border-t-clay-400/70',
  exam: 'border-t-parchment-300/50',
};

function ActivityCard({
  kind,
  to,
  label,
  title,
  meta,
  status,
  statusTone = 'muted',
  cta,
}: {
  kind: ActivityKind;
  to: string;
  label: string;
  title: string;
  meta: string;
  status: string;
  statusTone?: 'sage' | 'brass' | 'muted';
  cta: string;
}) {
  return (
    <Link
      to={to}
      className={`panel flex h-full flex-col border-t-2 p-5 transition-colors hover:border-ink-600 ${ACTIVITY_ACCENT[kind]}`}
    >
      <p className="label">{label}</p>
      <h3 className="mt-2 font-serif text-lg leading-snug text-parchment-100">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">{meta}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge tone={statusTone}>{status}</Badge>
      </div>
      <span className="mt-auto pt-4 text-sm font-medium text-brass-300">{cta} →</span>
    </Link>
  );
}

export function Dashboard() {
  const { state } = useStore();
  const today = todayISO();
  const { due, fresh } = countDue(cardRefs, state.progress, today);
  const stats = overallStats(cardRefs, state.progress, state.days, state.quizLog, today);
  const missed = missedConcepts(cardRefs, state.progress);
  const toStudy = due + Math.min(fresh, state.settings.newPerSession);

  const todaysStory = storyOfTheDay(readingRefs, today);
  const todaysDilemma = dilemmaOfTheDay(dilemmas, today);
  const ideasToday = ideasReadOn(state, today);
  const ideaGoal = state.settings.dailyIdeas;
  const storyDone = todaysStory ? state.storiesRead[todaysStory.reading.id]?.date === today : false;
  const dilemmaDoneToday = todaysDilemma
    ? state.dilemmas.some((entry) => entry.dilemmaId === todaysDilemma.id && entry.date === today)
    : false;
  const bestExam = state.exams.reduce(
    (best, attempt) => Math.max(best, examPercent(attempt.correct, attempt.total)),
    0,
  );

  return (
    <div className="space-y-10">
      <section className="panel relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-60"
          style={{
            background:
              'radial-gradient(30rem 20rem at 100% 0%, rgba(212,149,74,0.18), transparent 65%)',
          }}
          aria-hidden="true"
        />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <p className="label">{formatHumanDate(today)}</p>
            <h1 className="mt-2 max-w-xl text-3xl leading-tight sm:text-4xl">
              History that stays with you.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-parchment-300">
              Read a short briefing, test yourself, then let spaced repetition bring each fact back
              at the moment you are about to forget it. Everything works offline and stays on this
              device.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/study" className="btn-primary">
                {toStudy > 0 ? `Start review · ${toStudy} cards` : 'Start a session'}
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path d="M5 12h14m-5-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <Link to="/library" className="btn-secondary">
                Browse the library
              </Link>
              {missed.length > 0 ? (
                <Link to="/study?mode=missed" className="btn-ghost">
                  Review {missed.length} missed
                </Link>
              ) : null}
            </div>

            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-ink-700/70 pt-5">
              <div>
                <dt className="label">Streak</dt>
                <dd className="mt-1 font-serif text-2xl tabular-nums">
                  {stats.streak}
                  <span className="ml-1 text-sm text-parchment-400">
                    {stats.streak === 1 ? 'day' : 'days'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="label">Due today</dt>
                <dd className="mt-1 font-serif text-2xl tabular-nums text-brass-300">{due}</dd>
              </div>
              <div>
                <dt className="label">Mastered</dt>
                <dd className="mt-1 font-serif text-2xl tabular-nums text-sage-300">
                  {stats.mastered}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-ink-700 bg-ink-950/60 p-4">
              <p className="label">This session</p>
              <p className="mt-1 text-sm text-parchment-300">
                {due > 0
                  ? `${due} card${due === 1 ? '' : 's'} are due for review.`
                  : 'Nothing is due — a good moment to learn something new.'}
              </p>
              <p className="mt-2 text-xs text-parchment-400">
                New cards introduced per session: {state.settings.newPerSession}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Cards studied" value={stats.cardsStudied} />
              <StatCard
                label="Quiz accuracy"
                value={stats.accuracy === null ? '—' : `${stats.accuracy}%`}
                hint={stats.accuracy === null ? 'No quizzes yet' : 'All attempts'}
              />
            </div>
            <div className="rounded-2xl border border-sage-400/20 bg-sage-400/5 p-4">
              <p className="text-xs leading-relaxed text-parchment-300">
                <span className="font-semibold text-sage-300">Local by design.</span> No account,
                no sync, no telemetry. Export a backup from the Data page whenever you like.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="today-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label">Choose your activity</p>
            <h2 id="today-heading" className="mt-1 text-2xl">
              Today’s four activities
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-parchment-300">
              Each one is a separate section with its own page, its own progress and its own place in
              the navigation. Pick whichever fits the time you have.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ActivityCard
            kind="story"
            to="/daily"
            label="Daily story · 5 min read"
            title={todaysStory ? todaysStory.reading.title : 'Story of the day'}
            meta={
              todaysStory
                ? `${todaysStory.eraTitle} · ${readingMinutes(todaysStory.reading.body)} min read, then a quick check`
                : 'One short sourced reading each day.'
            }
            status={storyDone ? '✓ Finished today' : 'Not read yet'}
            statusTone={storyDone ? 'sage' : 'muted'}
            cta={storyDone ? 'Open the story archive' : 'Read today’s story'}
          />
          <ActivityCard
            kind="feed"
            to="/feed"
            label="Ideas feed · daily goal"
            title={`${ideasToday} of ${ideaGoal} idea${ideaGoal === 1 ? '' : 's'} read today`}
            meta="Short standalone ideas. Stash what is worth keeping, dismiss the rest, or write your own."
            status={ideasToday >= ideaGoal ? '✓ Daily goal met' : `${ideaGoal - ideasToday} to go`}
            statusTone={ideasToday >= ideaGoal ? 'sage' : 'brass'}
            cta="Open the feed"
          />
          <ActivityCard
            kind="dilemma"
            to={todaysDilemma ? `/dilemmas/${todaysDilemma.id}` : '/dilemmas'}
            label="Dilemma · about 5 min"
            title={todaysDilemma ? todaysDilemma.title : 'Dilemma of the day'}
            meta={
              todaysDilemma
                ? `${todaysDilemma.subtitle}. No right answers.`
                : 'Step into a historical moment and make the call.'
            }
            status={dilemmaDoneToday ? '✓ Played today' : 'Not played yet'}
            statusTone={dilemmaDoneToday ? 'sage' : 'muted'}
            cta={dilemmaDoneToday ? 'Play it again' : 'Step into the dilemma'}
          />
          <ActivityCard
            kind="exam"
            to="/exam"
            label="Practice exam · timed"
            title={`${quizRefs.length} questions in the bank`}
            meta={
              state.exams.length > 0
                ? `${state.exams.length} attempt${state.exams.length === 1 ? '' : 's'} so far · best ${bestExam}%`
                : 'A timed paper across both eras. No feedback until you submit.'
            }
            status={state.exams.length > 0 ? `Best score ${bestExam}%` : 'No attempts yet'}
            statusTone={state.exams.length > 0 && bestExam >= 80 ? 'sage' : 'muted'}
            cta="Set up an exam"
          />
        </div>
      </section>

      <section aria-labelledby="eras-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="label">Study library</p>
            <h2 id="eras-heading" className="mt-1 text-2xl">
              Your eras
            </h2>
            <p className="mt-1 text-sm text-parchment-300">
              Two seeded eras, ready to study. Add your own as JSON or Markdown.
            </p>
          </div>
          <Link to="/library" className="link shrink-0 text-sm">
            All topics →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {eras.map((era) => {
            const eraStat = eraStats(era, state.progress, today);
            return (
              <article key={era.id} className="panel flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge tone={era.period === 'ancient' ? 'brass' : 'sage'}>{era.period}</Badge>
                    <h3 className="mt-2 text-xl">{era.title}</h3>
                    <p className="mt-0.5 text-xs text-parchment-400">
                      {formatYear(era.range.start)} – {formatYear(era.range.end)}
                    </p>
                  </div>
                  <span className="font-serif text-2xl text-brass-300 tabular-nums">
                    {eraStat.percent}%
                  </span>
                </div>

                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-parchment-300">
                  {era.summary}
                </p>

                <ProgressBar
                  className="mt-4"
                  value={eraStat.percent}
                  label={`${era.title}: ${eraStat.percent}% studied`}
                />
                <p className="mt-2 text-xs text-parchment-400">
                  {eraStat.studied}/{eraStat.total} cards started · {eraStat.due} due ·{' '}
                  {eraStat.missed} to revisit
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {era.topics.map((topic) => (
                    <Link
                      key={topic.id}
                      to={`/topic/${topic.id}`}
                      className="chip"
                    >
                      {topic.title}
                    </Link>
                  ))}
                </div>

                <div className="mt-5 flex gap-2">
                  <Link to={`/study?era=${era.id}`} className="btn-secondary flex-1">
                    Study era
                  </Link>
                  <Link to="/timeline" className="btn-ghost">
                    Timeline
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {missed.length > 0 ? (
        <section aria-labelledby="missed-heading" className="panel p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="missed-heading" className="text-xl">
                Missed concepts
              </h2>
              <p className="mt-1 text-sm text-parchment-300">
                Cards you answered wrong or rated “Again”. Short reviews here pay off fastest.
              </p>
            </div>
            <Link to="/study?mode=missed" className="btn-secondary shrink-0">
              Review all
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-ink-800">
            {missed.slice(0, 4).map(({ ref, progress }) => (
              <li key={ref.card.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-parchment-100">{ref.card.prompt}</p>
                  <p className="text-xs text-parchment-400">
                    {ref.eraTitle} · {ref.topicTitle}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone="clay">{progress.lapses} lapse{progress.lapses === 1 ? '' : 's'}</Badge>
                  <Link to={`/study?topic=${ref.topicId}&mode=missed`} className="link text-xs">
                    Review
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl">
          How it works
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Read',
              body: 'Short, sourced briefings per topic. Source notes are one click away, so you can check the claim rather than trust the card.',
            },
            {
              step: '02',
              title: 'Recall',
              body: 'Flip a flashcard or take a quiz. Retrieval is what builds memory — re-reading feels productive but mostly isn’t.',
            },
            {
              step: '03',
              title: 'Review',
              body: 'Grade yourself honestly. The SM-2 scheduler spaces each card out: 1 day, 6 days, then further each time.',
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
    </div>
  );
}
