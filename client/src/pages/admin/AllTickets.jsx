import { useCallback, useEffect, useState } from 'react';
import { Download, Ticket } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { FilterDropdown } from '../../components/tickets/FilterDropdown';
import { SearchInput } from '../../components/tickets/SearchInput';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { ticketService } from '../../services/ticket.service';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';

export const AllTickets = () => {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [category, setCategory] = useState('all');
  const [assignedTo, setAssignedTo] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await ticketService.listAllAdmin({
        search: debouncedSearch,
        status,
        priority,
        category,
        assignedTo,
        dateFrom,
        dateTo,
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
  }, [
    debouncedSearch,
    status,
    priority,
    category,
    assignedTo,
    dateFrom,
    dateTo,
    sortOrder,
    page,
  ]);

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
    setAssignedTo('all');
    setDateFrom('');
    setDateTo('');
    setSortOrder('desc');
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await ticketService.exportCsv({
        search: debouncedSearch,
        status,
        priority,
        category,
        assignedTo,
        dateFrom,
        dateTo,
        sortBy: 'createdAt',
        sortOrder,
      });
      showToast('CSV export downloaded.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to export CSV.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const hasFilters =
    search ||
    status !== 'all' ||
    priority !== 'all' ||
    category !== 'all' ||
    assignedTo !== 'all' ||
    dateFrom ||
    dateTo;

  return (
    <DashboardLayout title="All Tickets">
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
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
              <FilterDropdown
                label="Filter by assignee"
                value={assignedTo}
                onChange={handleFilterChange(setAssignedTo)}
                options={[
                  { value: 'me', label: 'Assigned to me' },
                  { value: 'unassigned', label: 'Unassigned' },
                ]}
                allLabel="All assignees"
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

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              From
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => handleFilterChange(setDateFrom)(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              To
              <input
                type="date"
                value={dateTo}
                onChange={(e) => handleFilterChange(setDateTo)(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              />
            </label>

            <div className="ml-auto flex items-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Clear all filters
                </button>
              )}
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting || !tickets.length}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? 'Exporting...' : 'Export CSV'}
              </button>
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
              title="No tickets found"
              description={
                hasFilters
                  ? 'No tickets match your selected filters.'
                  : 'No customer tickets have been created yet.'
              }
              action={
                hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                )
              }
            />
          ) : (
            <>
              <TicketTable
                tickets={tickets}
                basePath="/admin/tickets"
                showCustomer
              />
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
