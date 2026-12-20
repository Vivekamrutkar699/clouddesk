import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES, TYPES } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';
import { PriorityBadge, StatusBadge } from './Badges.jsx';

// A table on wide screens; on phones the same rows stack as cards.
export function TicketTable({ tickets, showRequester }) {
  const navigate = useNavigate();

  // Mouse users can click anywhere on a row. Keyboard users use the title link.
  const open = (event, id) => {
    if (!event.target.closest('a') && !window.getSelection()?.toString()) {
      navigate(`/tickets/${id}`);
    }
  };

  return (
    <div className="card overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead className="hidden border-b border-slate-200 bg-slate-50 text-xs text-muted md:table-header-group">
          <tr>
            {['Ticket', 'Status', 'Priority', 'Category', ...(showRequester ? ['Requester'] : []), 'Created'].map(
              (heading) => (
                <th key={heading} scope="col" className="px-4 py-3 font-medium">
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {tickets.map((ticket) => (
            <tr
              key={ticket.id}
              onClick={(event) => open(event, ticket.id)}
              className="flex cursor-pointer flex-wrap items-center gap-2 p-4 hover:bg-slate-50 md:table-row md:p-0"
            >
              <td className="w-full md:w-auto md:px-4 md:py-3">
                <Link to={`/tickets/${ticket.id}`} className="font-medium break-words hover:text-primary">
                  {ticket.title}
                </Link>
                <p className="text-xs text-muted">
                  {ticket.reference} · {TYPES[ticket.type]}
                </p>
              </td>
              <td className="md:px-4 md:py-3">
                <StatusBadge status={ticket.status} />
              </td>
              <td className="md:px-4 md:py-3">
                <PriorityBadge priority={ticket.priority} />
              </td>
              <td className="text-muted md:px-4 md:py-3">{CATEGORIES[ticket.category]}</td>
              {showRequester && (
                <td className="text-muted md:px-4 md:py-3">{ticket.createdBy?.name ?? 'Unknown'}</td>
              )}
              <td className="text-muted md:px-4 md:py-3 md:whitespace-nowrap">
                {formatDate(ticket.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
