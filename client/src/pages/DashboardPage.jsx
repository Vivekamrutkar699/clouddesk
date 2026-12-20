import { CirclePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/errors.js';
import { listTickets } from '../api/tickets.js';
import { Button } from '../components/common/Button.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { TicketTable } from '../components/tickets/TicketTable.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useLoad } from '../hooks/useLoad.js';

export function DashboardPage() {
  const { user } = useAuth();
  const agent = user.role === 'agent';
  const recent = useLoad(() => listTickets({ limit: 5, sort: '-createdAt' }), 'recent');
  const intro = agent
    ? 'Here are the newest tickets from across the organisation.'
    : 'Here are your latest tickets.';

  return (
    <>
      <PageHeader title="Dashboard" description={`Welcome, ${user.name}. ${intro}`}>
        <Button to="/tickets/new">
          <CirclePlus aria-hidden="true" className="size-4" /> New ticket
        </Button>
      </PageHeader>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Recent tickets</h2>
        <Link to="/tickets" className="text-sm font-medium text-primary">
          View all
        </Link>
      </div>
      {recent.loading && <LoadingSkeleton label="Loading recent tickets" />}
      {recent.error && <ErrorState message={getErrorMessage(recent.error)} onRetry={recent.reload} />}
      {recent.data &&
        (recent.data.tickets.length === 0 ? (
          <EmptyState title="No tickets yet" message="New tickets will appear here." />
        ) : (
          <TicketTable tickets={recent.data.tickets} showRequester={agent} />
        ))}
    </>
  );
}
