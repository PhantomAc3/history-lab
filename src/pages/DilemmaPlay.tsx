import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MarkdownView } from '../components/MarkdownView';
import { SourceNotes } from '../components/SourceNotes';
import { Badge, ProgressBar } from '../components/ui';
import { dilemmas, findEra } from '../content';
import { formatHumanDate } from '../lib/date';
import {
  addChoiceToProfile,
  choiceTrail,
  dominantValues,
  findScene,
  profileTotal,
  remainingChoices,
  valueShare,
} from '../lib/dilemmas';
import { useStore } from '../state/store';
import type { Dilemma, DilemmaChoice } from '../types';
import { NotFound } from './NotFound';

export function DilemmaPlay() {
  const { dilemmaId } = useParams<{ dilemmaId: string }>();
  const dilemma = dilemmas.find((item) => item.id === dilemmaId);

  if (!dilemma) {
    return <NotFound message="That dilemma does not exist in your content folder." />;
  }
  return <DilemmaRunner key={dilemma.id} dilemma={dilemma} />;
}

type Phase = 'intro' | 'scene' | 'ending';

function DilemmaRunner({ dilemma }: { dilemma: Dilemma }) {
  const { state, recordDilemma } = useStore();
  const previous = [...state.dilemmas].reverse().find((item) => item.dilemmaId === dilemma.id);

  const [phase, setPhase] = useState<Phase>('intro');
  const [sceneId, setSceneId] = useState(dilemma.start);
  const [profile, setProfile] = useState<Record<string, number>>({});
  const [path, setPath] = useState<string[]>([]);
  const [pending, setPending] = useState<DilemmaChoice | null>(null);
  const [finalResponse, setFinalResponse] = useState<string | undefined>(undefined);

  const scene = findScene(dilemma.scenes, sceneId);

  const begin = () => {
    setProfile({});
    setPath([]);
    setPending(null);
    setFinalResponse(undefined);
    setSceneId(dilemma.start);
    setPhase('scene');
  };

  const handleChoice = (choice: DilemmaChoice) => {
    const nextProfile = addChoiceToProfile(profile, choice);
    const nextPath = [...path, choice.id];
    setProfile(nextProfile);
    setPath(nextPath);

    if (choice.next) {
      setPending(choice);
      return;
    }

    // A choice with no next scene ends the run.
    setFinalResponse(choice.response);
    setPhase('ending');
    recordDilemma({ dilemmaId: dilemma.id, path: nextPath, profile: nextProfile });
  };

  const continueFromPending = () => {
    if (!pending) return;
    const target = pending.next;
    setPending(null);

    if (target && findScene(dilemma.scenes, target) && path.length < 20) {
      setSceneId(target);
      return;
    }

    // Defensive fallback: treat it as an ending rather than ever getting stuck.
    setFinalResponse(pending.response);
    setPhase('ending');
    recordDilemma({ dilemmaId: dilemma.id, path, profile });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-parchment-400">
        <Link to="/dilemmas" className="link">
          Dilemmas
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-parchment-200">{dilemma.title}</span>
      </nav>

      {phase === 'intro' ? (
        <section className="panel p-6 sm:p-8" aria-labelledby="dilemma-title">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brass">{dilemma.eraLabel}</Badge>
            <Badge tone="muted">{dilemma.estimatedMinutes} min</Badge>
          </div>
          <h1 id="dilemma-title" className="mt-4 text-3xl leading-tight sm:text-4xl">
            {dilemma.title}
          </h1>
          <p className="mt-1 text-sm text-parchment-300">{dilemma.subtitle}</p>

          <p className="mt-5 text-base leading-relaxed text-parchment-100">{dilemma.setting}</p>

          <div className="mt-6 rounded-xl border border-ink-700 bg-ink-950/50 p-4">
            <p className="label">How it works</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-parchment-300">
              <li>You will face a few short scenes and choose what to do in each one.</li>
              <li>There are no right or wrong answers, and nothing is graded.</li>
              <li>
                At the end you will see what your choices leaned toward, then what actually happened
                in history.
              </li>
            </ul>
          </div>

          <div className="mt-5">
            <p className="label">What this dilemma explores</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {dilemma.values.map((value) => (
                <span
                  key={value.id}
                  className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-xs text-parchment-300"
                >
                  {value.label}
                </span>
              ))}
            </div>
          </div>

          {previous ? (
            <p className="mt-5 text-sm text-parchment-300">
              You played this on {formatHumanDate(previous.date)} and leaned toward{' '}
              <span className="text-parchment-100">
                {dominantValues(dilemma.values, previous.profile)
                  .map((value) => value.label)
                  .join(' & ') || 'no clear value'}
              </span>
              . Play again to see how a different path feels.
            </p>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={begin}>
              {previous ? 'Step in again' : 'Step in'}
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
            <Link to="/dilemmas" className="btn-ghost">
              Back to dilemmas
            </Link>
          </div>
        </section>
      ) : null}

      {phase === 'scene' && scene ? (
        <SceneView
          dilemma={dilemma}
          scene={scene}
          stepsTaken={path.length}
          profile={profile}
          pending={pending}
          onChoose={handleChoice}
          onContinue={continueFromPending}
        />
      ) : null}

      {phase === 'ending' ? (
        <EndingView
          dilemma={dilemma}
          profile={profile}
          path={path}
          finalResponse={finalResponse}
          onReplay={begin}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ scene */

function SceneView({
  dilemma,
  scene,
  stepsTaken,
  profile,
  pending,
  onChoose,
  onContinue,
}: {
  dilemma: Dilemma;
  scene: NonNullable<ReturnType<typeof findScene>>;
  stepsTaken: number;
  profile: Record<string, number>;
  pending: DilemmaChoice | null;
  onChoose: (choice: DilemmaChoice) => void;
  onContinue: () => void;
}) {
  const remaining = remainingChoices(dilemma.scenes, scene.id);
  const totalThisPath = stepsTaken + remaining;
  const heading = scene.title ?? `Scene ${stepsTaken + 1}`;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brass">{dilemma.eraLabel}</Badge>
          <span className="text-sm text-parchment-300">{dilemma.title}</span>
        </div>
        <Link to="/dilemmas" className="btn-ghost text-xs">
          Leave dilemma
        </Link>
      </div>

      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between text-xs text-parchment-400">
          <span>
            Scene <span className="tabular-nums text-parchment-200">{stepsTaken + 1}</span> (up to{' '}
            <span className="tabular-nums">{Math.max(1, totalThisPath)}</span>)
          </span>
          <span className="tabular-nums">
            {profileTotal(profile)} value points weighed
          </span>
        </div>
        <ProgressBar
          value={totalThisPath ? (stepsTaken / totalThisPath) * 100 : 0}
          label={`Dilemma progress: ${stepsTaken} of up to ${Math.max(1, totalThisPath)} choices made`}
        />
      </div>

      <section className="panel p-6 sm:p-8" aria-label="Dilemma scene">
        <p className="label">Scene {stepsTaken + 1}</p>
        <h1 className="mt-2 text-2xl leading-snug sm:text-3xl">{heading}</h1>
        <p className="mt-4 text-base leading-relaxed text-parchment-100 sm:text-lg">
          {scene.situation}
        </p>

        {pending ? (
          <div className="mt-7" role="status">
            <div className="rounded-xl border border-sage-400/30 bg-sage-400/5 p-4 sm:p-5">
              <p className="label text-sage-300">What happens next</p>
              <p className="mt-2 text-sm leading-relaxed text-parchment-100">
                {pending.response ?? 'Your choice sets something in motion.'}
              </p>
            </div>
            <div className="mt-5">
              <button type="button" className="btn-primary" onClick={onContinue} autoFocus>
                Continue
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
            </div>
          </div>
        ) : (
          <div className="mt-7">
            <p className="label">What do you do?</p>
            <ul className="mt-3 space-y-2.5">
              {scene.choices.map((choice, index) => (
                <li key={choice.id}>
                  <button
                    type="button"
                    onClick={() => onChoose(choice)}
                    className="flex w-full items-start gap-3 rounded-xl border border-ink-700 bg-ink-950/40 px-4 py-3.5 text-left text-sm leading-relaxed text-parchment-100 transition-colors hover:border-brass-500/50 hover:bg-ink-850 sm:text-base"
                  >
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-brass-500/50 font-mono text-[11px] text-brass-300">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span>{choice.text}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-parchment-400">
              Choose what you would actually do in this moment, not what you think the “correct”
              answer is. There isn’t one.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- ending */

function EndingView({
  dilemma,
  profile,
  path,
  finalResponse,
  onReplay,
}: {
  dilemma: Dilemma;
  profile: Record<string, number>;
  path: string[];
  finalResponse?: string;
  onReplay: () => void;
}) {
  const top = dominantValues(dilemma.values, profile);
  const trail = choiceTrail(dilemma.scenes, path);
  const era = dilemma.eraId ? findEra(dilemma.eraId) : undefined;
  const total = profileTotal(profile);

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-8" aria-labelledby="result-heading">
        <p className="label">Dilemma complete · {dilemma.title}</p>
        <h1 id="result-heading" className="mt-2 text-3xl leading-tight sm:text-4xl">
          {top.length === 0
            ? 'A balanced path'
            : top.length === 1
              ? `You leaned toward ${top[0].label.toLowerCase()}`
              : `You leaned toward ${top.map((value) => value.label.toLowerCase()).join(' and ')}`}
        </h1>
        <p className="mt-2 text-sm text-parchment-300">
          No score, no grade. Here is what your choices in this scenario favoured.
        </p>

        {top.length > 0 ? (
          <div className="mt-5 space-y-3">
            {top.map((value) => (
              <div key={value.id} className="rounded-xl border border-brass-500/30 bg-brass-500/5 p-4">
                <p className="font-serif text-lg text-brass-300">{value.label}</p>
                <p className="mt-1 text-sm leading-relaxed text-parchment-200">{value.description}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-6">
          <p className="label">How your choices split</p>
          <ul className="mt-3 space-y-3">
            {dilemma.values.map((value) => {
              const share = valueShare(profile, value.id);
              const score = profile[value.id] ?? 0;
              return (
                <li key={value.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-parchment-200">{value.label}</span>
                    <span className="text-xs tabular-nums text-parchment-400">
                      {score} point{score === 1 ? '' : 's'}
                      {total > 0 ? ` · ${share}%` : ''}
                    </span>
                  </div>
                  <ProgressBar
                    className="mt-1.5"
                    value={share}
                    label={`${value.label}: ${share}% of value points`}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="path-heading">
        <h2 id="path-heading" className="text-xl">
          The path you took
        </h2>
        <ol className="mt-4 space-y-3">
          {trail.map((choice, index) => (
            <li key={`${choice.id}-${index}`} className="flex items-start gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ink-600 font-mono text-[11px] text-brass-300">
                {index + 1}
              </span>
              <div>
                <p className="text-sm leading-relaxed text-parchment-100">{choice.text}</p>
                {choice.response && index < trail.length - 1 ? (
                  <p className="mt-1 text-xs leading-relaxed text-parchment-400">{choice.response}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        {finalResponse ? (
          <div className="mt-5 rounded-xl border border-sage-400/30 bg-sage-400/5 p-4">
            <p className="label text-sage-300">How it ended for you</p>
            <p className="mt-1.5 text-sm leading-relaxed text-parchment-100">{finalResponse}</p>
          </div>
        ) : null}
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="history-heading">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="sage">Real history</Badge>
          <span className="text-xs text-parchment-400">
            The scene was imagined. This part is not.
          </span>
        </div>
        <h2 id="history-heading" className="mt-3 text-2xl">
          {dilemma.history.heading}
        </h2>
        <div className="mt-3">
          <MarkdownView markdown={dilemma.history.body} />
        </div>
        <SourceNotes sources={dilemma.history.sources} />
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={onReplay}>
          Play again differently
        </button>
        {era ? (
          <Link to={`/study?era=${era.id}`} className="btn-secondary">
            Study {era.shortTitle ?? era.title}
          </Link>
        ) : null}
        {era ? (
          <Link to="/timeline" className="btn-ghost">
            See the timeline
          </Link>
        ) : null}
        <Link to="/dilemmas" className="btn-ghost ml-auto">
          All dilemmas →
        </Link>
      </div>
    </div>
  );
}
