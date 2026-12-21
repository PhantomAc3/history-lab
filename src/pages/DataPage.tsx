import { useMemo, useState, type ChangeEvent } from 'react';
import { PageHeader, StatCard } from '../components/ui';
import { allEvents, cardRefs, dilemmas, eras, insightRefs, issues } from '../content';
import { todayISO } from '../lib/date';
import { backupFileName, exportPayload, parseImported } from '../lib/storage';
import { useStore } from '../state/store';
import type { Settings } from '../types';

interface Feedback {
  tone: 'ok' | 'error';
  message: string;
  details?: string[];
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function DataPage() {
  const { state, persistenceOk, replaceState, mergeState, reset, patchSettings } = useStore();
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  const contentStats = useMemo(() => {
    const topics = eras.flatMap((era) => era.topics);
    return {
      eras: eras.length,
      topics: topics.length,
      readings: topics.reduce((sum, topic) => sum + topic.readings.length, 0),
      cards: cardRefs.length,
      quizzes: topics.reduce((sum, topic) => sum + (topic.quizzes?.length ?? 0), 0),
      events: allEvents.length,
      insights: insightRefs.length,
      dilemmas: dilemmas.length,
    };
  }, []);

  const storageBytes = useMemo(() => new Blob([JSON.stringify(state)]).size, [state]);
  const errorCount = issues.filter((issue) => issue.level === 'error').length;

  const handleExport = () => {
    downloadText(backupFileName(), exportPayload(state));
    setFeedback({ tone: 'ok', message: 'Backup downloaded. Keep it somewhere safe — it contains your progress only.' });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportPayload(state));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({
        tone: 'error',
        message: 'Clipboard access was blocked. Use “Download backup” instead.',
      });
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setImportText(await file.text());
      setFeedback(null);
    } catch {
      setFeedback({ tone: 'error', message: 'Could not read that file.' });
    }
    event.target.value = '';
  };

  const handleImport = () => {
    const result = parseImported(importText);
    if (!result.ok || !result.state) {
      setFeedback({ tone: 'error', message: result.error ?? 'Import failed.' });
      return;
    }
    if (importMode === 'replace') replaceState(result.state);
    else mergeState(result.state);

    setImportText('');
    setFeedback({
      tone: 'ok',
      message:
        importMode === 'replace'
          ? 'Backup restored. Previous progress in this browser was replaced.'
          : 'Backup merged into your current progress.',
      details: result.warnings.length ? result.warnings : undefined,
    });
  };

  const handleReset = () => {
    reset();
    setConfirmReset(false);
    setFeedback({
      tone: 'ok',
      message: 'Progress cleared. Your settings and the ideas you wrote were kept.',
    });
  };

  const setNumberSetting = (key: keyof Settings, raw: string, min: number, max: number) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    patchSettings({ [key]: Math.min(max, Math.max(min, Math.round(value))) });
  };

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Data" title="Backup, restore & content">
        Your progress lives in this browser’s local storage — nothing is uploaded. Export a JSON
        backup before clearing browser data or moving to another device.
      </PageHeader>

      {!persistenceOk ? (
        <div className="rounded-xl border border-clay-400/40 bg-clay-400/10 p-4 text-sm text-clay-400" role="alert">
          This browser refused to save data (private mode or full storage). You can keep studying,
          but progress will be lost when the tab closes — export a backup before you leave.
        </div>
      ) : null}

      {feedback ? (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${
            feedback.tone === 'ok'
              ? 'border-sage-400/40 bg-sage-400/10 text-sage-300'
              : 'border-clay-400/40 bg-clay-400/10 text-clay-400'
          }`}
        >
          <p>{feedback.message}</p>
          {feedback.details?.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-parchment-300">
              {feedback.details.map((detail, index) => (
                <li key={index}>{detail}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5 sm:p-6" aria-labelledby="backup-heading">
          <h2 id="backup-heading" className="text-xl">
            Export backup
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            Saves card schedules, review history, quiz log, activity days, ideas feed, stash, stories,
            dilemmas, exam attempts, settings and your own ideas as a readable JSON file.
          </p>
          <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950/60 p-4 text-xs leading-relaxed text-parchment-400">
            <p>
              Stored now: <span className="text-parchment-200">{Object.keys(state.progress).length}</span> cards ·{' '}
              <span className="text-parchment-200">{state.reviews.length}</span> review events ·{' '}
              <span className="text-parchment-200">{state.quizLog.length}</span> quiz attempts ·{' '}
              <span className="text-parchment-200">{Object.keys(state.stash).length}</span> stashed ideas ·{' '}
              <span className="text-parchment-200">{state.ownInsights.length}</span> own ideas ·{' '}
              <span className="text-parchment-200">{Object.keys(state.storiesRead).length}</span> stories ·{' '}
              <span className="text-parchment-200">{state.dilemmas.length}</span> dilemma runs ·{' '}
              <span className="text-parchment-200">{state.exams.length}</span> exams · approx.{' '}
              <span className="text-parchment-200">{(storageBytes / 1024).toFixed(1)} KB</span>
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={handleExport}>
              Download backup
            </button>
            <button type="button" className="btn-secondary" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
        </section>

        <section className="panel p-5 sm:p-6" aria-labelledby="import-heading">
          <h2 id="import-heading" className="text-xl">
            Import backup
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            Restore a backup file or paste its JSON. Files are validated before anything changes;
            invalid entries are skipped with a warning.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="import-mode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="accent-brass-500"
              />
              Merge with current progress
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="import-mode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="accent-brass-500"
              />
              Replace everything
            </label>
          </div>

          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="label">Backup file</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFile}
                className="mt-1.5 block w-full cursor-pointer text-sm text-parchment-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-ink-800 file:px-3 file:py-2 file:text-sm file:text-parchment-100 hover:file:bg-ink-700"
              />
            </label>
            <label className="block">
              <span className="label">…or paste JSON</span>
              <textarea
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                rows={5}
                spellCheck={false}
                placeholder='{ "app": "history-lab", "data": { … } }'
                className="input mt-1.5 font-mono text-xs"
              />
            </label>
            <button type="button" className="btn-primary" onClick={handleImport} disabled={!importText.trim()}>
              Import
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-5 sm:p-6" aria-labelledby="settings-heading">
          <h2 id="settings-heading" className="text-xl">
            Study & reading settings
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            New cards are introduced only after due reviews, so the queue never snowballs. The daily
            idea goal controls the reading bar on the Ideas feed.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="label">New cards per session</span>
              <input
                type="number"
                min={0}
                max={50}
                value={state.settings.newPerSession}
                onChange={(event) => setNumberSetting('newPerSession', event.target.value, 0, 50)}
                className="input mt-1.5"
              />
              <span className="mt-1 block text-xs text-parchment-400">0–50</span>
            </label>
            <label className="block">
              <span className="label">Maximum session length</span>
              <input
                type="number"
                min={5}
                max={100}
                value={state.settings.sessionSize}
                onChange={(event) => setNumberSetting('sessionSize', event.target.value, 5, 100)}
                className="input mt-1.5"
              />
              <span className="mt-1 block text-xs text-parchment-400">5–100 cards</span>
            </label>
            <label className="block">
              <span className="label">Daily idea goal</span>
              <input
                type="number"
                min={1}
                max={20}
                value={state.settings.dailyIdeas}
                onChange={(event) => setNumberSetting('dailyIdeas', event.target.value, 1, 20)}
                className="input mt-1.5"
              />
              <span className="mt-1 block text-xs text-parchment-400">1–20 ideas</span>
            </label>
          </div>
        </section>

        <section className="panel border-clay-400/20 p-5 sm:p-6" aria-labelledby="reset-heading">
          <h2 id="reset-heading" className="text-xl">
            Reset progress
          </h2>
          <p className="mt-1 text-sm text-parchment-300">
            Clears schedules, streaks, quiz history, the missed queue, your stash, story archive,
            dilemma runs and exam attempts. Content, settings and the ideas you wrote stay. Export a
            backup first — this cannot be undone.
          </p>
          <label className="mt-4 flex items-start gap-2 text-sm text-parchment-300">
            <input
              type="checkbox"
              checked={confirmReset}
              onChange={(event) => setConfirmReset(event.target.checked)}
              className="mt-0.5 accent-clay-400"
            />
            I understand that all study progress will be deleted.
          </label>
          <button
            type="button"
            className="btn-secondary mt-4 border-clay-400/40 text-clay-400 hover:border-clay-400 hover:bg-clay-400/10"
            disabled={!confirmReset}
            onClick={handleReset}
          >
            Reset all progress
          </button>
        </section>
      </div>

      <section className="panel p-5 sm:p-6" aria-labelledby="content-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="content-heading" className="text-xl">
              Content pipeline
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-parchment-300">
              Content is plain data: JSON era decks (with topics, readings, cards, quizzes, timeline
              events and feed ideas) in{' '}
              <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/eras/</code>,
              Markdown notes in{' '}
              <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/notes/</code>{' '}
              and branching dilemmas in{' '}
              <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/dilemmas/</code>.
              Files are validated every time the app starts. The full schema is in{' '}
              <code className="rounded bg-ink-800 px-1 font-mono text-xs text-brass-300">content/SCHEMA.md</code>.
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-xs ${
              errorCount > 0
                ? 'border-clay-400/40 bg-clay-400/10 text-clay-400'
                : 'border-sage-400/40 bg-sage-400/10 text-sage-300'
            }`}
          >
            {errorCount > 0 ? `${errorCount} error${errorCount === 1 ? '' : 's'}` : 'Content valid'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Eras" value={contentStats.eras} />
          <StatCard label="Topics" value={contentStats.topics} />
          <StatCard label="Readings" value={contentStats.readings} />
          <StatCard label="Cards" value={contentStats.cards} />
          <StatCard label="Quiz items" value={contentStats.quizzes} />
          <StatCard label="Timeline events" value={contentStats.events} />
          <StatCard label="Feed ideas" value={contentStats.insights} />
          <StatCard label="Dilemmas" value={contentStats.dilemmas} />
        </div>

        <div className="mt-5">
          <h3 className="label">Validation log</h3>
          {issues.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-ink-700 p-4 text-sm text-parchment-400">
              No problems found. Every cause/effect link points at a real event, ids are unique across
              cards, quizzes and ideas, every quiz has a valid answer, and every dilemma reaches an
              ending.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {issues.map((issue, index) => (
                <li
                  key={index}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    issue.level === 'error'
                      ? 'border-clay-400/40 bg-clay-400/10 text-clay-400'
                      : 'border-brass-500/30 bg-brass-500/5 text-brass-300'
                  }`}
                >
                  <span className="font-mono">{issue.file}</span> — {issue.message}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 rounded-xl border border-ink-700 bg-ink-950/60 p-4">
          <p className="label">Adding a Markdown note</p>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-parchment-300">{`---
era: industrial-revolution     # must match an era id
topic: why-britain             # optional: an existing topic id, or a new one is created
title: My reading note
source: My lecture notes       # optional
sourceKind: own-notes          # own-notes | public-domain | open-license | reference
---

Write in plain Markdown: headings, lists, **bold**, *italic*, > quotes and [links](https://…).`}</pre>
        </div>
      </section>

      <p className="text-center text-xs text-parchment-400">
        Today is {todayISO()}. History Lab stores nothing outside this browser and makes no network
        requests after loading.
      </p>
    </div>
  );
}
