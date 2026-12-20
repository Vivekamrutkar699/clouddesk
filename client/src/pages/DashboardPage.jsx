import { CirclePlus } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardStats } from '../api/dashboard.js';
import { getErrorMessage } from '../api/errors.js';
import { Button } from '../components/common/Button.jsx';
import { ErrorBoundary } from '../components/common/ErrorBoundary.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { StatCards } from '../components/dashboard/StatCards.jsx';
import { TicketTable } from '../components/tickets/TicketTable.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useLoad } from '../hooks/useLoad.js';

// The chart library is large, so it is only downloaded when charts are shown.
const DashboardCharts = lazy(() => import('../components/dashboard/DashboardCharts.jsx'));

export function DashboardPage() {
  const { user } = useAuth();
  const agent = user.role === 'agent';
  const { data: stats, error, loading, reload } = useLoad(getDashboardStats, 'stats');
  const intro = agent
    ? 'Here is what is happening across the organisation.'
    : 'Here is how your tickets are doing.';

  return (
    <>
      <PageHeader title="Dashboard" description={`Welcome, ${user.name}. ${intro}`}>
        <Button to="/tickets/new">
          <CirclePlus aria-hidden="true" className="size-4" /> New ticket
        </Button>
      </PageHeader>
      {loading && <LoadingSkeleton rows={8} label="Loading dashboard" />}
      {error && <ErrorState message={getErrorMessage(error)} onRetry={reload} />}
      {stats && (
        <div className="space-y-4">
          <StatCards totals={stats.totals} />
          {stats.totals.total === 0 ? (
            <EmptyState title="No tickets yet" message="Charts appear once there is a ticket." />
          ) : (
            <>
              <ErrorBoundary title="Charts could not be loaded" message="The charts did not download. Your figures are still correct. Check your connection and reload.">
                <Suspense fallback={<LoadingSkeleton label="Loading charts" />}>
                  <DashboardCharts stats={stats} />
                </Suspense>
              </ErrorBoundary>
              <section aria-labelledby="recent-heading">
                <div className="mb-3 flex items-center justify-between">
                  <h2 id="recent-heading" className="font-semibold">
                    Recent tickets
                  </h2>
                  <Link to="/tickets" className="text-sm font-medium text-primary">
                    View all
                  </Link>
                </div>
                <TicketTable tickets={stats.recentTickets} showRequester={agent} />
              </section>
            </>
          )}
        </div>
      )}
    </>
  );
}
