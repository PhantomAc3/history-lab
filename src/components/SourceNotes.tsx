import type { SourceKind, SourceNote } from '../types';

const KIND_LABEL: Record<SourceKind, string> = {
  'public-domain': 'public domain',
  'open-license': 'open licence',
  reference: 'reference',
  'own-notes': 'my notes',
};

/**
 * Source notes are deliberately visible everywhere: a fact without a source is
 * a rumour. Collapsed by default so they don't interrupt reading.
 */
export function SourceNotes({ sources }: { sources?: SourceNote[] }) {
  if (!sources?.length) return null;
  return (
    <details className="group mt-4 rounded-xl border border-ink-700/70 bg-ink-950/40 px-3 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-parchment-400 transition-colors hover:text-parchment-200">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
          <path
            d="M5 4h9l5 5v11H5V4Zm9 0v5h5M8 13h8M8 16h5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span>
          Sources · {sources.length}
        </span>
        <svg
          viewBox="0 0 24 24"
          className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </summary>
      <ul className="mt-2 space-y-2 border-t border-ink-800 pt-2">
        {sources.map((source, index) => (
          <li key={index} className="text-xs leading-relaxed text-parchment-300">
            <span className="font-medium text-parchment-200">
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  {source.label}
                </a>
              ) : (
                source.label
              )}
            </span>{' '}
            <span className="rounded border border-ink-600 px-1 py-0.5 text-[10px] uppercase tracking-wide text-parchment-400">
              {KIND_LABEL[source.kind]}
            </span>
            {source.note ? <span className="block text-parchment-400">{source.note}</span> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}
