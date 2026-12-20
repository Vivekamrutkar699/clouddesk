import { CircleAlert, Inbox } from 'lucide-react';
import { Button } from './Button.jsx';

export function LoadingSkeleton({ rows = 4, label = 'Loading' }) {
  return (
    <div role="status" aria-label={label} className="card space-y-3 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-5 animate-pulse rounded bg-slate-200" />
      ))}
    </div>
  );
}

export function EmptyState({ title, message, children }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Inbox aria-hidden="true" className="size-8 text-muted" />
      <h2 className="font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {children}
    </div>
  );
}

export function ErrorState({ title = 'Could not load this', message, onRetry, children }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <CircleAlert aria-hidden="true" className="size-8 text-red-700" />
      <h2 className="font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
      {children}
    </div>
  );
}
