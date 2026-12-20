import { lazy, Suspense } from 'react';
import { getDashboardStats } from '../api/dashboard.js';
import { getErrorMessage } from '../api/errors.js';
import { ErrorBoundary } from '../components/common/ErrorBoundary.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { summarize } from '../utils/analytics.js';

const AnalyticsCharts = lazy(() => import('../components/dashboard/AnalyticsCharts.jsx'));

export function AnalyticsPage() {
  const { data: stats, error, loading, reload } = useLoad(getDashboardStats, 'stats');

  return (
    <>
      <PageHeader title="Analytics" description="All active tickets across the organisation." />
      {loading && <LoadingSkeleton rows={8} label="Loading analytics" />}
      {error && <ErrorState message={getErrorMessage(error)} onRetry={reload} />}
      {stats &&
        (stats.totals.total === 0 ? (
          <EmptyState title="Nothing to analyse yet" message="Analytics appear once there is a ticket." />
        ) : (
          <div className="space-y-4">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {summarize(stats).map(({ label, value, detail }) => (
                <div key={label} className="card p-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd>
                    <span className="mt-1 block text-xl font-semibold">{value}</span>
                    <span className="text-xs text-muted">{detail}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <ErrorBoundary title="Charts could not be loaded" message="The charts did not download. Your figures are still correct. Check your connection and reload.">
              <Suspense fallback={<LoadingSkeleton label="Loading charts" />}>
                <AnalyticsCharts stats={stats} />
              </Suspense>
            </ErrorBoundary>
          </div>
        ))}
    </>
  );
}
