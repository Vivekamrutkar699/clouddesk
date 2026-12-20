import { LifeBuoy } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle.js';

export function AuthCard({ title, subtitle, footer, children }) {
  usePageTitle(title);
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 flex items-center justify-center gap-2 text-lg font-semibold">
          <LifeBuoy aria-hidden="true" className="size-6 text-primary" /> CloudDesk
        </p>
        <div className="card p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="mt-1 mb-5 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
        <p className="mt-4 text-center text-sm text-muted">{footer}</p>
      </div>
    </main>
  );
}
