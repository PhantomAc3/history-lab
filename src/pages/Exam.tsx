import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, EmptyState, PageHeader, ProgressBar, StatCard } from '../components/ui';
import { eras, findEra, quizRefs } from '../content';
import { formatHumanDate, todayISO } from '../lib/date';
import {
  buildExam,
  EXAM_SIZES,
  examPercent,
  examPool,
  formatClock,
  formatElapsed,
  gradeExam,
  scoreBand,
  SECONDS_PER_QUESTION,
  type ExamResults,
} from '../lib/exam';
import { isShortAnswerCorrect } from '../lib/quiz';
import { useStore } from '../state/store';
import type { QuizItem, QuizRef } from '../types';

type Phase = 'setup' | 'running' | 'report';

interface Response {
  givenIndex?: number;
  givenText?: string;
  correct: boolean;
}

interface ExamReport {
  items: QuizRef[];
  responses: Record<string, Response>;
  results: ExamResults;
  timedOut: boolean;
  durationSec: number;
  scope: string;
}

function scopeLabel(scope: string): string {
  if (scope === 'all') return 'All eras';
  const era = findEra(scope);
  return era ? era.shortTitle ?? era.title : scope;
}

function sizesFor(poolCount: number): number[] {
  const sizes = EXAM_SIZES.filter((size) => size <= poolCount);
  if (sizes.length > 0) return sizes;
  return poolCount > 0 ? [poolCount] : [];
}

/** Keep the selected size valid when the scope changes. */
function effectiveSize(options: number[], requested: number): number {
  if (options.length === 0) return 0;
  if (options.includes(requested)) return requested;
  const moderate = options.filter((size) => size <= 10);
  return moderate.length ? moderate[moderate.length - 1] : options[0];
}

export function Exam() {
  const { state, gradeQuiz, recordExam } = useStore();
  const [phase, setPhase] = useState<Phase>('setup');
  const [scope, setScope] = useState<string>('all');
  const [requestedSize, setRequestedSize] = useState(10);

  const [items, setItems] = useState<QuizRef[]>([]);
  const [examScope, setExamScope] = useState('all');
  const [responses, setResponses] = useState<Record<string, Response>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [report, setReport] = useState<ExamReport | null>(null);

  const pool = useMemo(() => examPool(quizRefs, scope), [scope]);
  const availableSizes = sizesFor(pool.length);
  const size = effectiveSize(availableSizes, requestedSize);

  const startExam = () => {
    const picked = buildExam(pool, size);
    if (picked.length === 0) return;
    setItems(picked);
    setExamScope(scope);
    setResponses({});
    setIndex(0);
    setSecondsLeft(picked.length * SECONDS_PER_QUESTION);
    setStartedAt(Date.now());
    setConfirmSubmit(false);
    setReport(null);
    setPhase('running');
  };

  const submitExam = useCallback(
    (timedOut: boolean) => {
      if (items.length === 0) return;
      const durationSec = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      const booleans: Record<string, boolean | undefined> = {};
      for (const ref of items) booleans[ref.item.id] = responses[ref.item.id]?.correct;
      const results = gradeExam(items, booleans);

      // Answered questions feed the quiz history and linked flashcard schedules.
      for (const ref of items) {
        const response = responses[ref.item.id];
        if (response) gradeQuiz(ref.topicId, ref.item, response.correct);
      }

      recordExam({
        scope: examScope,
        total: results.total,
        answered: results.answered,
        correct: results.correct,
        durationSec,
        byTopic: results.byTopic,
        wrongItemIds: results.wrongItemIds,
      });

      setReport({ items, responses, results, timedOut, durationSec, scope: examScope });
      setPhase('report');
    },
    [items, startedAt, responses, examScope, gradeQuiz, recordExam],
  );

  // Countdown while an exam is running; auto-submit when it reaches zero.
  useEffect(() => {
    if (phase !== 'running') return;
    if (secondsLeft <= 0) {
      const timer = window.setTimeout(() => submitExam(true), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase, secondsLeft, submitExam]);

  const current = items[index];
  const currentItem = current?.item;
  const mcq = currentItem?.type === 'mcq' ? currentItem : null;
  const short = currentItem?.type === 'short' ? currentItem : null;

  const recordResponse = (item: QuizItem, response: Response | null) => {
    setResponses((previous) => {
      const next = { ...previous };
      if (response === null) delete next[item.id];
      else next[item.id] = response;
      return next;
    });
  };

  return (
    <div className="space-y-8">
      {phase === 'setup' ? (
        <ExamSetup
          scope={scope}
          onScope={setScope}
          poolCount={pool.length}
          sizes={availableSizes}
          size={size}
          onSize={setRequestedSize}
          onStart={startExam}
          history={state.exams}
        />
      ) : null}

      {phase === 'running' && current ? (
        <div className="mx-auto max-w-3xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brass">Practice exam</Badge>
              <span className="text-sm text-parchment-300">{scopeLabel(examScope)}</span>
            </div>
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-sm tabular-nums ${
                secondsLeft <= 60
                  ? 'border-clay-400/50 bg-clay-400/10 text-clay-400'
                  : 'border-ink-600 bg-ink-900 text-parchment-100'
              }`}
              role="timer"
              aria-label={`Time remaining: ${formatClock(secondsLeft)}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M12 9v4l2.5 2M9 3h6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              {formatClock(secondsLeft)}
            </div>
          </div>

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between text-xs text-parchment-400">
              <span>
                Question <span className="tabular-nums text-parchment-200">{index + 1}</span> of{' '}
                <span className="tabular-nums">{items.length}</span>
              </span>
              <span className="tabular-nums">
                {Object.keys(responses).length} / {items.length} answered
              </span>
            </div>
            <ProgressBar
              value={((index + 1) / items.length) * 100}
              label={`Exam progress: question ${index + 1} of ${items.length}`}
            />
          </div>

          <section className="panel p-6 sm:p-8" aria-label="Exam question">
            <p className="label">
              Question {index + 1} · {mcq ? 'Multiple choice' : 'Short answer'}
            </p>
            <h1 className="mt-3 text-xl leading-snug sm:text-2xl">{currentItem?.prompt}</h1>

            {mcq ? (
              <ul className="mt-6 space-y-2">
                {mcq.options.map((option, optionIndex) => {
                  const chosen = responses[mcq.id]?.givenIndex === optionIndex;
                  return (
                    <li key={option}>
                      <button
                        type="button"
                        onClick={() =>
                          recordResponse(mcq, {
                            givenIndex: optionIndex,
                            correct: optionIndex === mcq.answerIndex,
                          })
                        }
                        aria-pressed={chosen}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                          chosen
                            ? 'border-brass-500/70 bg-brass-500/10 text-parchment-100'
                            : 'border-ink-700 bg-ink-950/40 text-parchment-200 hover:border-brass-500/50 hover:bg-ink-850'
                        }`}
                      >
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold ${
                            chosen ? 'border-brass-400 text-brass-300' : 'border-current'
                          }`}
                        >
                          {String.fromCharCode(65 + optionIndex)}
                        </span>
                        <span>{option}</span>
                        {chosen ? (
                          <span className="ml-auto text-[11px] font-semibold text-brass-300">Selected</span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : short ? (
              <div className="mt-6">
                <label htmlFor="exam-answer" className="label">
                  Your answer
                </label>
                <input
                  id="exam-answer"
                  type="text"
                  value={responses[short.id]?.givenText ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value.trim()) {
                      recordResponse(short, null);
                      return;
                    }
                    recordResponse(short, {
                      givenText: value,
                      correct: isShortAnswerCorrect(short, value),
                    });
                  }}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Type the name, date or term…"
                  className="input mt-2"
                />
                <p className="mt-2 text-xs text-parchment-400">
                  Capitals, accents and punctuation are ignored when this is marked. You can change
                  your answer until you submit.
                </p>
              </div>
            ) : null}

            <p className="mt-5 text-xs text-parchment-400">
              No feedback until you submit — you can move between questions and change answers.
            </p>
          </section>

          <nav aria-label="Exam questions" className="mt-5">
            <p className="label mb-2">Jump to question</p>
            <div className="flex flex-wrap gap-1.5">
              {items.map((ref, itemIndex) => {
                const answered = responses[ref.item.id] !== undefined;
                const isCurrent = itemIndex === index;
                return (
                  <button
                    key={ref.item.id}
                    type="button"
                    onClick={() => setIndex(itemIndex)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={`Question ${itemIndex + 1}${answered ? ', answered' : ', not answered'}`}
                    className={`h-8 w-8 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                      isCurrent
                        ? 'border-brass-400 bg-brass-500/20 text-brass-300'
                        : answered
                          ? 'border-ink-600 bg-ink-700 text-parchment-100'
                          : 'border-ink-700 bg-ink-950/40 text-parchment-400 hover:border-ink-500'
                    }`}
                  >
                    {itemIndex + 1}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary"
              disabled={index === 0}
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={index >= items.length - 1}
              onClick={() => setIndex((value) => Math.min(items.length - 1, value + 1))}
            >
              Next →
            </button>
            <button
              type="button"
              className="btn-primary ml-auto"
              onClick={() => setConfirmSubmit(true)}
            >
              Submit exam
            </button>
          </div>

          {confirmSubmit ? (
            <section
              className="panel mt-4 border-brass-500/40 p-4"
              role="dialog"
              aria-label="Confirm submit"
            >
              <p className="text-sm text-parchment-100">
                Submit your answers?{' '}
                {items.length - Object.keys(responses).length > 0 ? (
                  <span className="text-brass-300">
                    {items.length - Object.keys(responses).length} unanswered question
                    {items.length - Object.keys(responses).length === 1 ? '' : 's'} will be marked
                    wrong.
                  </span>
                ) : (
                  <span className="text-sage-300">All questions are answered.</span>
                )}
              </p>
              <p className="mt-1 text-xs text-parchment-400">
                Once submitted, the exam is marked and saved to your history.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={() => submitExam(false)}>
                  Submit exam
                </button>
                <button type="button" className="btn-secondary" onClick={() => setConfirmSubmit(false)}>
                  Keep working
                </button>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {phase === 'report' && report ? (
        <ExamReportView
          report={report}
          onRetry={() => {
            setReport(null);
            setPhase('setup');
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ setup */

function ExamSetup({
  scope,
  onScope,
  poolCount,
  sizes,
  size,
  onSize,
  onStart,
  history,
}: {
  scope: string;
  onScope: (scope: string) => void;
  poolCount: number;
  sizes: number[];
  size: number;
  onSize: (size: number) => void;
  onStart: () => void;
  history: import('../types').ExamAttempt[];
}) {
  const totalQuestions = quizRefs.length;
  const attempts = [...history].reverse();
  const best = history.reduce(
    (top, attempt) => Math.max(top, examPercent(attempt.correct, attempt.total)),
    0,
  );
  const average =
    history.length === 0
      ? null
      : Math.round(
          history.reduce((sum, attempt) => sum + examPercent(attempt.correct, attempt.total), 0) /
            history.length,
        );

  return (
    <>
      <PageHeader eyebrow="Practice exams" title="Test yourself under exam conditions">
        A timed paper drawn from every quiz question in your library. No feedback until you submit.
        Linked answers still update your flashcard schedule, so an exam is also a review session.
      </PageHeader>

      {totalQuestions === 0 ? (
        <EmptyState title="No quiz questions yet">
          <p>
            Add quizzes to a topic in <code className="font-mono text-brass-300">content/eras/</code>{' '}
            and they will be available for practice exams here.
          </p>
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <section className="panel p-5 sm:p-6" aria-labelledby="setup-heading">
            <h2 id="setup-heading" className="text-xl">
              1 · Choose the scope
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onScope('all')}
                aria-pressed={scope === 'all'}
                className={`chip ${scope === 'all' ? 'chip-active' : ''}`}
              >
                All eras <span className="tabular-nums opacity-80">({totalQuestions})</span>
              </button>
              {eras.map((era) => {
                const count = examPool(quizRefs, era.id).length;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => onScope(era.id)}
                    aria-pressed={scope === era.id}
                    disabled={count === 0}
                    className={`chip ${scope === era.id ? 'chip-active' : ''} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    {era.shortTitle ?? era.title} <span className="tabular-nums opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>

            <h2 className="mt-7 text-xl">2 · Choose the length</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onSize(option)}
                  aria-pressed={size === option}
                  className={`chip ${size === option ? 'chip-active' : ''}`}
                >
                  {option} questions
                </button>
              ))}
            </div>
            {poolCount < 10 ? (
              <p className="mt-2 text-xs text-parchment-400">
                This scope has {poolCount} question{poolCount === 1 ? '' : 's'} in total — that is the
                longest paper available.
              </p>
            ) : null}

            <h2 className="mt-7 text-xl">3 · Know the rules</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-parchment-300">
              <li className="flex gap-2">
                <span className="text-brass-400" aria-hidden="true">•</span>
                <span>
                  <span className="text-parchment-100">
                    {size} question{size === 1 ? '' : 's'} in {size} minute{size === 1 ? '' : 's'}.
                  </span>{' '}
                  The timer starts when you begin and submits automatically at zero.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-brass-400" aria-hidden="true">•</span>
                <span>No feedback while you work. Move between questions and change answers freely.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-brass-400" aria-hidden="true">•</span>
                <span>Unanswered questions are marked wrong. You get a topic-by-topic report at the end.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-brass-400" aria-hidden="true">•</span>
                <span>Every answer is saved to your quiz history; questions linked to flashcards grade those cards.</span>
              </li>
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-primary" onClick={onStart} disabled={size === 0}>
                Start {size}-question exam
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
              </button>
              <span className="text-xs text-parchment-400">Across: {scopeLabel(scope)}</span>
            </div>
          </section>

          <div className="space-y-6">
            <section aria-label="Exam record" className="grid grid-cols-3 gap-3">
              <StatCard label="Attempts" value={history.length} />
              <StatCard label="Best score" value={history.length ? `${best}%` : '—'} />
              <StatCard label="Average" value={average === null ? '—' : `${average}%`} />
            </section>

            <section className="panel p-5 sm:p-6" aria-labelledby="history-heading">
              <h2 id="history-heading" className="text-xl">
                Past attempts
              </h2>
              {attempts.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-ink-700 p-4 text-sm text-parchment-400">
                  No exams yet. Your score reports will collect here so you can see progress over time.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-ink-800">
                  {attempts.slice(0, 10).map((attempt) => {
                    const percent = examPercent(attempt.correct, attempt.total);
                    const band = scoreBand(percent);
                    return (
                      <li key={attempt.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-parchment-100">
                            {attempt.correct} / {attempt.total} correct{' '}
                            <span className="text-parchment-400">· {percent}%</span>
                          </p>
                          <p className="mt-0.5 text-xs text-parchment-400">
                            {formatHumanDate(attempt.date)} · {scopeLabel(attempt.scope)} ·{' '}
                            {formatElapsed(attempt.durationSec)}
                          </p>
                        </div>
                        <Badge tone={band.tone}>{band.label}</Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
              {attempts.length > 10 ? (
                <p className="mt-3 text-xs text-parchment-400">
                  Showing the 10 most recent of {attempts.length} attempts.
                </p>
              ) : null}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------------------- report */

function ExamReportView({ report, onRetry }: { report: ExamReport; onRetry: () => void }) {
  const { results } = report;
  const percent = examPercent(results.correct, results.total);
  const band = scoreBand(percent);

  const topics = useMemo(() => {
    const map = new Map<
      string,
      { topicId: string; topicTitle: string; eraTitle: string; correct: number; total: number }
    >();
    for (const ref of report.items) {
      if (map.has(ref.topicId)) continue;
      const bucket = results.byTopic[ref.topicId] ?? { correct: 0, total: 0 };
      map.set(ref.topicId, {
        topicId: ref.topicId,
        topicTitle: ref.topicTitle,
        eraTitle: ref.eraTitle,
        ...bucket,
      });
    }
    return [...map.values()].sort(
      (a, b) =>
        a.correct / Math.max(1, a.total) - b.correct / Math.max(1, b.total) ||
        a.topicTitle.localeCompare(b.topicTitle),
    );
  }, [report.items, results.byTopic]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="panel p-6 sm:p-8" aria-labelledby="report-heading">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label">Exam report</span>
          <span className="text-xs text-parchment-400">
            {scopeLabel(report.scope)} · {formatHumanDate(todayISO())}
          </span>
          <span className="ml-auto">
            <Badge tone={band.tone}>{band.label}</Badge>
          </span>
        </div>

        {report.timedOut ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-clay-400/40 bg-clay-400/10 p-3 text-sm text-clay-400"
          >
            Time ran out. Unanswered questions were marked wrong.
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="report-heading" className="text-3xl sm:text-4xl">
              {results.correct} / {results.total} correct
            </h1>
            <p className="mt-2 text-sm text-parchment-300">{band.note}</p>
          </div>
          <p className="font-serif text-5xl tabular-nums text-brass-300">{percent}%</p>
        </div>

        <ProgressBar className="mt-5" value={percent} label={`Exam score: ${percent}%`} />

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
            <dt className="label">Score</dt>
            <dd className="mt-1 font-serif text-xl tabular-nums">{percent}%</dd>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
            <dt className="label">Answered</dt>
            <dd className="mt-1 font-serif text-xl tabular-nums">
              {results.answered} / {results.total}
            </dd>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
            <dt className="label">Time used</dt>
            <dd className="mt-1 font-serif text-xl tabular-nums">{formatElapsed(report.durationSec)}</dd>
          </div>
          <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
            <dt className="label">Band</dt>
            <dd className={`mt-1 font-serif text-xl ${band.tone === 'clay' ? 'text-clay-400' : band.tone === 'sage' ? 'text-sage-300' : 'text-brass-300'}`}>
              {band.label}
            </dd>
          </div>
        </dl>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="topics-heading">
        <h2 id="topics-heading" className="text-xl">
          Where you stand by topic
        </h2>
        <p className="mt-1 text-sm text-parchment-300">
          Weakest topics first. Close the gaps with the topic reading, then review its cards.
        </p>
        <ul className="mt-5 space-y-5">
          {topics.map((topic) => {
            const topicPercent = examPercent(topic.correct, topic.total);
            const missed = topic.total - topic.correct;
            return (
              <li key={topic.topicId}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-parchment-100">{topic.topicTitle}</p>
                    <p className="text-xs text-parchment-400">{topic.eraTitle}</p>
                  </div>
                  <span className="text-sm tabular-nums text-parchment-200">
                    {topic.correct}/{topic.total} · {topicPercent}%
                  </span>
                </div>
                <ProgressBar
                  className="mt-2"
                  value={topicPercent}
                  label={`${topic.topicTitle}: ${topicPercent}%`}
                />
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  {missed === 0 ? (
                    <span className="text-sage-300">✓ All correct here</span>
                  ) : (
                    <span className="text-clay-400">
                      {missed} to revisit
                    </span>
                  )}
                  <Link to={`/topic/${topic.topicId}`} className="link ml-auto">
                    Read the topic
                  </Link>
                  {missed > 0 ? (
                    <Link to={`/study?topic=${topic.topicId}&mode=missed`} className="link">
                      Review missed cards
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="answers-heading">
        <h2 id="answers-heading" className="text-xl">
          Every question, marked
        </h2>
        <p className="mt-1 text-sm text-parchment-300">
          Your answered questions were recorded in quiz history, and linked flashcards were
          rescheduled.
        </p>
        <ol className="mt-5 space-y-3">
          {report.items.map((ref, itemIndex) => {
            const item = ref.item;
            const response = report.responses[item.id];
            const ok = response?.correct === true;
            const yourAnswer =
              item.type === 'mcq'
                ? response?.givenIndex !== undefined
                  ? item.options[response.givenIndex]
                  : null
                : response?.givenText?.trim() || null;
            const correctAnswer =
              item.type === 'mcq' ? item.options[item.answerIndex] : item.acceptedAnswers[0];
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
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-parchment-400">
                      Q{itemIndex + 1} · {ref.topicTitle} · {ref.eraTitle}
                    </p>
                    <p className="mt-1 text-sm font-medium text-parchment-100">{item.prompt}</p>
                    <p className="mt-1 text-xs text-parchment-400">
                      Your answer:{' '}
                      <span className={yourAnswer ? 'text-parchment-200' : 'italic'}>
                        {yourAnswer ?? 'Not answered'}
                      </span>
                      {!ok ? (
                        <>
                          {' '}
                          · Correct:{' '}
                          <span className="text-sage-300">{correctAnswer}</span>
                        </>
                      ) : null}
                    </p>
                    {item.explanation ? (
                      <p className="mt-1.5 text-xs leading-relaxed text-parchment-300">
                        {item.explanation}
                      </p>
                    ) : null}
                    <SourceNotes sources={item.sources} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={onRetry}>
          Take another exam
        </button>
        {results.wrongItemIds.length > 0 ? (
          <Link to="/study?mode=missed" className="btn-secondary">
            Review missed cards
          </Link>
        ) : null}
        <Link to="/" className="btn-ghost ml-auto">
          Back to Today
        </Link>
      </div>
    </div>
  );
}
