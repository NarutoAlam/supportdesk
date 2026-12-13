import { useCallback, useEffect, useState } from 'react';
import { Plus, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { FilterDropdown } from '../../components/tickets/FilterDropdown';
import { SearchInput } from '../../components/tickets/SearchInput';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useDebounce } from '../../hooks/useDebounce';
import { ticketService } from '../../services/ticket.service';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';

export const MyTickets = () => {
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [category, setCategory] = useState('all');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await ticketService.list({
        search: debouncedSearch,
        status,
        priority,
        category,
        sortBy: 'createdAt',
        sortOrder,
        page,
        limit: 10,
      });
      setTickets(result.tickets);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load tickets.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, priority, category, sortOrder, page]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setPriority('all');
    setCategory('all');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <DashboardLayout title="My Tickets">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            Search, filter, and track all your support tickets.
          </p>
          <Link
            to="/tickets/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Ticket
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col lg:flex-row gap-3">
            <SearchInput value={search} onChange={handleFilterChange(setSearch)} />
            <div className="flex flex-wrap gap-2">
              <FilterDropdown
                label="Filter by status"
                value={status}
                onChange={handleFilterChange(setStatus)}
                options={TICKET_STATUSES}
                allLabel="All statuses"
              />
              <FilterDropdown
                label="Filter by priority"
                value={priority}
                onChange={handleFilterChange(setPriority)}
                options={TICKET_PRIORITIES}
                allLabel="All priorities"
              />
              <FilterDropdown
                label="Filter by category"
                value={category}
                onChange={handleFilterChange(setCategory)}
                options={TICKET_CATEGORIES}
                allLabel="All categories"
              />
              <select
                aria-label="Sort tickets"
                value={sortOrder}
                onChange={(e) => handleFilterChange(setSortOrder)(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          {error ? (
            <div className="p-5">
              <ErrorState message={error} onRetry={loadTickets} />
            </div>
          ) : loading ? (
            <div className="p-5">
              <SkeletonLoader rows={6} />
            </div>
          ) : !tickets.length ? (
            <EmptyState
              icon={Ticket}
              title="No matching tickets"
              description={
                search || status !== 'all' || priority !== 'all' || category !== 'all'
                  ? 'Try adjusting your search or filter criteria.'
                  : 'You have not submitted any tickets yet.'
              }
              action={
                search || status !== 'all' || priority !== 'all' || category !== 'all' ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                ) : (
                  <Link
                    to="/tickets/new"
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    Create Ticket
                  </Link>
                )
              }
            />
          ) : (
            <>
              <TicketTable tickets={tickets} basePath="/tickets" />
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
