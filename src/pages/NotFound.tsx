import { Link } from 'react-router-dom';

export function NotFound({ message }: { message?: string }) {
  return (
    <div className="panel mx-auto max-w-xl p-8 text-center">
      <p className="font-mono text-xs text-brass-500">404</p>
      <h1 className="mt-2 text-3xl">Lost in the archive</h1>
      <p className="mt-3 text-sm text-parchment-300">
        {message ?? 'That page does not exist. It may have been a topic that was renamed or removed.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-primary">
          Dashboard
        </Link>
        <Link to="/library" className="btn-secondary">
          Library
        </Link>
      </div>
    </div>
  );
}
