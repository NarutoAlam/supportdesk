import { useCallback, useEffect, useState } from 'react';
import { Users as UsersIcon } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { FilterDropdown } from '../../components/tickets/FilterDropdown';
import { SearchInput } from '../../components/tickets/SearchInput';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { ticketService } from '../../services/ticket.service';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export const AdminUsers = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [pendingToggle, setPendingToggle] = useState(null);
  const [updating, setUpdating] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await ticketService.listUsers({
        search: debouncedSearch,
        role,
        status,
        page,
        limit: 10,
      });
      setUsers(result.users);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, role, status, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const handleConfirmToggle = async () => {
    if (!pendingToggle) return;
    setUpdating(true);
    try {
      const nextActive = !pendingToggle.isActive;
      await ticketService.updateUserStatus(pendingToggle.id, nextActive);
      showToast(
        nextActive ? 'User account activated.' : 'User account deactivated.',
        'success'
      );
      setPendingToggle(null);
      loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update user status.'), 'error');
      setPendingToggle(null);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <DashboardLayout title="Users">
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              value={search}
              onChange={handleFilterChange(setSearch)}
              placeholder="Search users by name or email..."
            />
            <div className="flex flex-wrap gap-2">
              <FilterDropdown
                label="Filter by role"
                value={role}
                onChange={handleFilterChange(setRole)}
                options={[
                  { value: 'customer', label: 'Customers' },
                  { value: 'admin', label: 'Administrators' },
                ]}
                allLabel="All roles"
              />
              <FilterDropdown
                label="Filter by status"
                value={status}
                onChange={handleFilterChange(setStatus)}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                ]}
                allLabel="All statuses"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          {error ? (
            <div className="p-5">
              <ErrorState message={error} onRetry={loadUsers} />
            </div>
          ) : loading ? (
            <div className="p-5">
              <SkeletonLoader rows={5} />
            </div>
          ) : !users.length ? (
            <EmptyState
              icon={UsersIcon}
              title="No users found"
              description="Try adjusting your search or filter criteria."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left">
                  <thead className="bg-slate-50/80">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        User
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Role
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Status
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Tickets
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Joined
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {users.map((item) => {
                      const isSelf = item.id === currentUser?.id;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3.5 text-sm">
                            <div className="font-medium text-slate-900">
                              {item.name}
                              {isSelf && (
                                <span className="ml-2 text-[10px] font-semibold uppercase text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">{item.email}</div>
                          </td>
                          <td className="px-4 py-3.5 text-sm capitalize text-slate-700">
                            {item.role}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                item.isActive
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                                  : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20'
                              }`}
                            >
                              {item.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-slate-600 tabular-nums">
                            {item.ticketCount}{' '}
                            <span className="text-xs text-slate-400">
                              {item.role === 'admin' ? 'assigned' : 'created'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {formatDate(item.createdAt)}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => setPendingToggle(item)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                  item.isActive
                                    ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {item.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        title={
          pendingToggle?.isActive
            ? 'Deactivate user account?'
            : 'Activate user account?'
        }
        description={
          pendingToggle?.isActive
            ? `${pendingToggle?.name} will immediately lose access to SupportDesk until reactivated.`
            : `${pendingToggle?.name} will regain access to SupportDesk.`
        }
        confirmLabel={pendingToggle?.isActive ? 'Deactivate' : 'Activate'}
        variant={pendingToggle?.isActive ? 'danger' : 'primary'}
        loading={updating}
        onConfirm={handleConfirmToggle}
        onCancel={() => setPendingToggle(null)}
      />
    </DashboardLayout>
  );
};
