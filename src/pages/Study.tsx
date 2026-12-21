import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, EmptyState, ProgressBar } from '../components/ui';
import { cardRefs, findEra, findTopic } from '../content';
import { formatInterval, GRADE, previewIntervals } from '../lib/sm2';
import { buildSession, type SessionCard, type SessionMode } from '../lib/session';
import { todayISO } from '../lib/date';
import { useStore } from '../state/store';
import type { CardProgress, Quality, Settings } from '../types';

const MODE_LABEL: Record<SessionMode, string> = {
  due: 'Due for review',
  new: 'New cards',
  missed: 'Missed concepts',
  all: 'Full deck',
};

const MODE_EMPTY: Record<SessionMode, { title: string; body: string }> = {
  due: {
    title: 'Nothing is due right now',
    body: 'You have cleared today’s reviews. Learn a few new cards, or come back tomorrow — the schedule will bring cards back when they are about to fade.',
  },
  new: {
    title: 'No new cards left here',
    body: 'Every card in this scope has been studied at least once. Try a due review, or review the ones you missed.',
  },
  missed: {
    title: 'No missed concepts',
    body: 'Nothing in this scope is flagged as missed. Cards you grade “Again” or answer wrong in a quiz will appear here.',
  },
  all: {
    title: 'No cards in this scope',
    body: 'Either the topic has no flashcards yet, or the filter points at something empty.',
  },
};

function parseMode(raw: string | null): SessionMode {
  return raw === 'new' || raw === 'missed' || raw === 'all' ? raw : 'due';
}

/**
 * Reads the query string, then mounts a fresh runner per (scope + mode + day).
 * The `key` remount is what snapshots the queue at session start.
 */
export function Study() {
  const [params] = useSearchParams();
  const eraId = params.get('era');
  const topicId = params.get('topic');
  const mode = parseMode(params.get('mode'));
  const { state } = useStore();
  const key = `${eraId ?? ''}|${topicId ?? ''}|${mode}|${todayISO()}`;

  return (
    <StudyRunner
      key={key}
      eraId={eraId}
      topicId={topicId}
      mode={mode}
      progress={state.progress}
      settings={state.settings}
    />
  );
}

interface RunnerProps {
  eraId: string | null;
  topicId: string | null;
  mode: SessionMode;
  progress: Record<string, CardProgress>;
  settings: Settings;
}

type Tally = { again: number; hard: number; good: number; easy: number };

const ZERO_TALLY: Tally = { again: 0, hard: 0, good: 0, easy: 0 };

function tallyKey(quality: Quality): keyof Tally {
  if (quality <= 1) return 'again';
  if (quality === 3) return 'hard';
  if (quality === 4) return 'good';
  return 'easy';
}

function scopeLabel(eraId: string | null, topicId: string | null): string {
  const topic = findTopic(topicId);
  if (topic) return `${topic.era.shortTitle ?? topic.era.title} · ${topic.topic.title}`;
  const era = findEra(eraId);
  if (era) return era.title;
  return 'All eras';
}

function StudyRunner({ eraId, topicId, mode, progress, settings }: RunnerProps) {
  const { gradeCard } = useStore();
  const today = todayISO();

  const [queue, setQueue] = useState<SessionCard[]>(() =>
    buildSession(cardRefs, progress, today, {
      mode,
      eraId,
      topicId,
      limit: settings.sessionSize,
      newLimit: settings.newPerSession,
    }),
  );
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState<Tally>(ZERO_TALLY);
  const [requeues, setRequeues] = useState<Record<string, number>>({});

  const current: SessionCard | undefined = queue[index];
  const finished = index >= queue.length;

  const grade = useCallback(
    (quality: Quality) => {
      if (!current) return;
      gradeCard(current.card.id, current.eraId, quality);
      const key = tallyKey(quality);
      setTally((previous) => ({ ...previous, [key]: previous[key] + 1 }));

      // SM-2 has no sub-day steps, so failed cards come back inside this session.
      if (quality < 3 && (requeues[current.card.id] ?? 0) < 2) {
        setRequeues((previous) => ({
          ...previous,
          [current.card.id]: (previous[current.card.id] ?? 0) + 1,
        }));
        setQueue((previous) => {
          const copy = [...previous];
          copy.splice(Math.min(copy.length, index + 4), 0, current);
          return copy;
        });
      }

      setFlipped(false);
      setIndex((value) => value + 1);
    },
    [current, gradeCard, index, requeues],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)) return;
      if (!current) return;

      if (event.key === ' ' || event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault();
        if (!flipped) setFlipped(true);
        return;
      }
      if (!flipped) return;
      const map: Record<string, Quality> = {
        '1': GRADE.again,
        '2': GRADE.hard,
        '3': GRADE.good,
        '4': GRADE.easy,
      };
      const quality = map[event.key];
      if (quality !== undefined) {
        event.preventDefault();
        grade(quality);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, flipped, grade]);

  const scope = scopeLabel(eraId, topicId);

  if (queue.length === 0) {
    const empty = MODE_EMPTY[mode];
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          title={empty.title}
          action={
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {mode !== 'due' ? (
                <Link to={`/study${eraId ? `?era=${eraId}` : ''}`} className="btn-primary">
                  Review due cards
                </Link>
              ) : null}
              {mode !== 'new' ? (
                <Link
                  to={`/study?mode=new${topicId ? `&topic=${topicId}` : eraId ? `&era=${eraId}` : ''}`}
                  className="btn-secondary"
                >
                  Study new cards
                </Link>
              ) : null}
              <Link to="/library" className="btn-ghost">
                Back to library
              </Link>
            </div>
          }
        >
          <p>{empty.body}</p>
        </EmptyState>
      </div>
    );
  }

  if (finished) {
    const total = tally.again + tally.hard + tally.good + tally.easy;
    return (
      <div className="mx-auto max-w-2xl">
        <div className="panel p-6 text-center sm:p-8">
          <p className="label">Session complete</p>
          <h1 className="mt-2 text-3xl">Nice work.</h1>
          <p className="mt-2 text-sm text-parchment-300">
            {total} review{total === 1 ? '' : 's'} in <span className="text-parchment-100">{scope}</span>.
            Reviews are already scheduled — you can close the app.
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ['Again', tally.again, 'text-clay-400'],
                ['Hard', tally.hard, 'text-brass-300'],
                ['Good', tally.good, 'text-sage-300'],
                ['Easy', tally.easy, 'text-sage-300'],
              ] as const
            ).map(([label, value, tone]) => (
              <div key={label} className="rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                <dt className="label">{label}</dt>
                <dd className={`mt-1 font-serif text-2xl tabular-nums ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link to="/" className="btn-primary">
              Back to dashboard
            </Link>
            {tally.again > 0 || mode !== 'missed' ? (
              <Link to="/study?mode=missed" className="btn-secondary">
                Review missed
              </Link>
            ) : null}
            <Link to="/study?mode=new" className="btn-ghost">
              Study new cards
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const card = current!;
  const latest: CardProgress | null = progress[card.card.id] ?? card.progress ?? null;
  const previews = previewIntervals(latest, today);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brass">{MODE_LABEL[mode]}</Badge>
          <span className="text-sm text-parchment-300">{scope}</span>
        </div>
        <Link to="/" className="btn-ghost text-xs">
          End session
        </Link>
      </div>

      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between text-xs text-parchment-400">
          <span>
            Card <span className="tabular-nums text-parchment-200">{index + 1}</span> of{' '}
            <span className="tabular-nums">{queue.length}</span>
          </span>
          <span className="flex gap-3 tabular-nums">
            {tally.again > 0 ? <span className="text-clay-400">Again {tally.again}</span> : null}
            {tally.hard > 0 ? <span>Hard {tally.hard}</span> : null}
            {tally.good > 0 ? <span className="text-sage-300">Good {tally.good}</span> : null}
            {tally.easy > 0 ? <span className="text-sage-300">Easy {tally.easy}</span> : null}
          </span>
        </div>
        <ProgressBar
          value={(index / queue.length) * 100}
          label={`Session progress: ${index} of ${queue.length} cards reviewed`}
        />
      </div>

      <section
        className="panel flex min-h-[22rem] flex-col p-6 sm:p-8"
        aria-label="Flashcard"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-parchment-400">
          <span className="rounded-md bg-ink-800 px-2 py-0.5">{card.eraTitle}</span>
          <span aria-hidden="true">·</span>
          <span>{card.topicTitle}</span>
          {latest?.lapses ? (
            <span className="ml-auto text-clay-400">
              {latest.lapses} previous lapse{latest.lapses === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        <h1 className="mt-6 text-2xl leading-snug sm:text-3xl">{card.card.prompt}</h1>

        {!flipped ? (
          <div className="mt-auto pt-8">
            <p className="mb-4 text-sm text-parchment-400">
              Try to retrieve the answer before revealing it.
            </p>
            <button type="button" onClick={() => setFlipped(true)} className="btn-primary w-full sm:w-auto">
              Show answer
              <kbd className="rounded border border-ink-950/30 px-1.5 py-0.5 font-mono text-[10px]">
                Space
              </kbd>
            </button>
          </div>
        ) : (
          <div className="mt-6">
            <div className="rounded-xl border border-sage-400/25 bg-sage-400/5 p-4 sm:p-5">
              <p className="label text-sage-300">Answer</p>
              <p className="mt-2 text-lg leading-relaxed text-parchment-100">{card.card.answer}</p>
              {card.card.detail ? (
                <p className="mt-3 text-sm leading-relaxed text-parchment-300">{card.card.detail}</p>
              ) : null}
            </div>
            <SourceNotes sources={card.card.sources} />

            <div className="mt-6">
              <p className="label mb-2">How well did you recall it?</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <GradeButton
                  label="Again"
                  hint="No idea"
                  interval={previews.again}
                  hotkey="1"
                  onClick={() => grade(GRADE.again)}
                  className="border-clay-400/40 bg-clay-400/10 text-clay-400 hover:border-clay-400 hover:bg-clay-400/20"
                />
                <GradeButton
                  label="Hard"
                  hint="Recalled, barely"
                  interval={previews.hard}
                  hotkey="2"
                  onClick={() => grade(GRADE.hard)}
                  className="border-brass-500/40 bg-brass-500/10 text-brass-300 hover:border-brass-500 hover:bg-brass-500/20"
                />
                <GradeButton
                  label="Good"
                  hint="Recalled it"
                  interval={previews.good}
                  hotkey="3"
                  onClick={() => grade(GRADE.good)}
                  className="border-sage-400/40 bg-sage-400/10 text-sage-300 hover:border-sage-400 hover:bg-sage-400/20"
                />
                <GradeButton
                  label="Easy"
                  hint="Instant"
                  interval={previews.easy}
                  hotkey="4"
                  onClick={() => grade(GRADE.easy)}
                  className="border-sage-400/60 bg-sage-400/20 text-sage-300 hover:border-sage-300 hover:bg-sage-400/30"
                />
              </div>
              <p className="mt-3 text-center text-[11px] text-parchment-400">
                {latest
                  ? `Current interval: ${formatInterval(latest.interval)} · ease factor ${latest.ef.toFixed(2)}`
                  : 'First review — the interval shown is what each grade schedules next.'}
              </p>
            </div>
          </div>
        )}
      </section>

      <p className="mt-4 text-center text-xs text-parchment-400">
        Keyboard: <kbd className="font-mono">Space</kbd> reveal ·{' '}
        <kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd> grade
      </p>
    </div>
  );
}

function GradeButton({
  label,
  hint,
  interval,
  hotkey,
  onClick,
  className,
}: {
  label: string;
  hint: string;
  interval: string;
  hotkey: string;
  onClick: () => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-colors ${className}`}
      aria-label={`${label}: ${hint}. Next review in ${interval}.`}
    >
      <span className="flex w-full items-center justify-between text-sm font-semibold">
        {label}
        <kbd className="rounded border border-current/30 px-1 font-mono text-[10px] opacity-70">
          {hotkey}
        </kbd>
      </span>
      <span className="mt-0.5 text-[11px] opacity-80">{hint}</span>
      <span className="mt-2 text-xs font-medium tabular-nums opacity-90">{interval}</span>
    </button>
  );
}
