import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getErrorMessage } from '../api/errors.js';
import { getTicket } from '../api/tickets.js';
import { Button } from '../components/common/Button.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { ActivityTimeline } from '../components/tickets/ActivityTimeline.jsx';
import { AgentControls } from '../components/tickets/AgentControls.jsx';
import { PriorityBadge, StatusBadge } from '../components/tickets/Badges.jsx';
import { CommentSection } from '../components/tickets/CommentSection.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useLoad } from '../hooks/useLoad.js';
import { CATEGORIES, TYPES } from '../utils/constants.js';
import { formatDate } from '../utils/format.js';

const NotFound = () => (
  <ErrorState title="Ticket not found" message="It may have been deleted, or you do not have access to it.">
    <Button variant="secondary" to="/tickets">
      Back to tickets
    </Button>
  </ErrorState>
);

function Details({ id }) {
  const { user } = useAuth();
  const { data: ticket, error, loading, reload, setData } = useLoad(() => getTicket(id), id);
  const [missing, setMissing] = useState(false);
  const onMissing = () => setMissing(true);

  if (loading) return <LoadingSkeleton rows={8} label="Loading ticket" />;
  // 400 means the address holds something that is not a ticket id.
  if (missing || [400, 404].includes(error?.response?.status)) return <NotFound />;
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={reload} />;

  const requester = ticket.createdBy
    ? `${ticket.createdBy.name} (${ticket.createdBy.email})`
    : 'Unknown';
  const facts = [
    ['Type', TYPES[ticket.type]],
    ['Category', CATEGORIES[ticket.category]],
    ['Requester', requester],
    ['Assignee', ticket.assignedTo?.name ?? 'Unassigned'],
    ['Created', formatDate(ticket.createdAt)],
    ['Updated', formatDate(ticket.updatedAt)],
  ];

  return (
    <>
      <Link to="/tickets" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft aria-hidden="true" className="size-4" /> Back to tickets
      </Link>
      <PageHeader title={ticket.title} description={ticket.reference}>
        <div className="flex gap-2">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <section className="card p-5">
            <h2 className="font-semibold">Description</h2>
            <p className="mt-2 text-sm break-words whitespace-pre-wrap">{ticket.description}</p>
          </section>
          {ticket.resolution && (
            <section className="rounded-xl border border-green-200 bg-green-50 p-5">
              <h2 className="font-semibold text-green-900">Resolution</h2>
              <p className="mt-2 text-sm break-words whitespace-pre-wrap">{ticket.resolution}</p>
              <p className="mt-2 text-xs text-green-900">Resolved {formatDate(ticket.resolvedAt)}</p>
            </section>
          )}
          <CommentSection ticketId={ticket.id} comments={ticket.comments} onUpdated={setData} onMissing={onMissing} />
        </div>
        <div className="min-w-0 space-y-4">
          <section className="card p-5">
            <h2 className="font-semibold">Details</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="min-w-0 text-right break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {user.role === 'agent' && (
            <AgentControls ticket={ticket} onUpdated={setData} onReload={reload} onMissing={onMissing} />
          )}
          <ActivityTimeline activity={ticket.activity} />
        </div>
      </div>
    </>
  );
}

export function TicketDetailsPage() {
  const { id } = useParams();
  // The key starts each ticket with fresh state.
  return <Details key={id} id={id} />;
}
