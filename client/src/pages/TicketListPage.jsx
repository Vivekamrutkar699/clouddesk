import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getErrorMessage } from '../api/errors.js';
import { listTickets } from '../api/tickets.js';
import { Button } from '../components/common/Button.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { Pagination } from '../components/tickets/Pagination.jsx';
import { SearchAndFilters } from '../components/tickets/SearchAndFilters.jsx';
import { TicketTable } from '../components/tickets/TicketTable.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useLoad } from '../hooks/useLoad.js';
import { CATEGORIES, PAGE_SIZE, PRIORITIES, SORTS, STATUSES, TYPES } from '../utils/constants.js';

const ALLOWED = { status: STATUSES, priority: PRIORITIES, category: CATEGORIES, type: TYPES, sort: SORTS };

// Filters live in the URL. Hand-typed values the API would refuse are dropped.
function readFilters(params) {
  const filters = {};
  for (const [name, values] of Object.entries(ALLOWED)) {
    const value = params.get(name);
    if (value && Object.hasOwn(values, value)) filters[name] = value;
  }
  const search = params.get('search')?.trim().slice(0, 100);
  if (search) filters.search = search;
  // Plain digits only, like the server. Number() alone would also accept "1e2" or "0x10".
  const rawPage = params.get('page') ?? '';
  const page = /^\d+$/.test(rawPage) ? Number(rawPage) : 0;
  filters.page = page > 0 && page <= 100000 ? page : 1;
  return filters;
}

export function TicketListPage() {
  const { user } = useAuth();
  const agent = user.role === 'agent';
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const query = { ...filters, limit: PAGE_SIZE };
  const result = useLoad(() => listTickets(query), JSON.stringify(query));

  // Changing any filter goes back to page 1.
  const setFilter = useCallback(
    (name, value) =>
      setParams(
        (old) => {
          const next = new URLSearchParams(old);
          if (value) next.set(name, value);
          else next.delete(name);
          if (name !== 'page') next.delete('page');
          return next;
        },
        { replace: name === 'search' },
      ),
    [setParams],
  );

  const filtered = ['search', 'status', 'priority', 'category', 'type'].some((key) => filters[key]);
  const { tickets, pagination } = result.data ?? {};

  return (
    <>
      <PageHeader
        title={agent ? 'All Tickets' : 'My Tickets'}
        description={agent ? 'Every active ticket.' : 'The tickets you have reported.'}
      >
        <Button to="/tickets/new">New ticket</Button>
      </PageHeader>
      <SearchAndFilters values={filters} onChange={setFilter} />
      <div className="mb-2 flex min-h-6 items-center justify-between text-sm text-muted">
        <p role="status">
          {pagination && `${pagination.total} ${pagination.total === 1 ? 'ticket' : 'tickets'}`}
        </p>
        {filtered && (
          <button type="button" className="font-medium text-primary" onClick={() => setParams({})}>
            Clear filters
          </button>
        )}
      </div>
      {result.loading && <LoadingSkeleton rows={6} label="Loading tickets" />}
      {result.error && <ErrorState message={getErrorMessage(result.error)} onRetry={result.reload} />}
      {tickets?.length > 0 && (
        <>
          <TicketTable tickets={tickets} showRequester={agent} />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onChange={(page) => setFilter('page', String(page))}
          />
        </>
      )}
      {tickets?.length === 0 &&
        (pagination.total > 0 ? (
          <EmptyState title="Nothing on this page" message="The list has become shorter.">
            <Button variant="secondary" onClick={() => setFilter('page', '')}>
              Go to the first page
            </Button>
          </EmptyState>
        ) : (
          <EmptyState
            title={filtered ? 'No matching tickets' : 'No tickets yet'}
            message={filtered ? 'Try different search words or filters.' : 'Create a ticket to get started.'}
          />
        ))}
    </>
  );
}
