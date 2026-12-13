import { useCallback, useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { FilterDropdown } from '../../components/tickets/FilterDropdown';
import { SearchInput } from '../../components/tickets/SearchInput';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export const Organizations = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [plan, setPlan] = useState('all');
  const [page, setPage] = useState(1);
  const [pendingToggle, setPendingToggle] = useState(null);
  const [saving, setSaving] = useState(false);

  const debouncedSearch = useDebounce(search, 300);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(
        await platformService.listOrganizations({
          search: debouncedSearch,
          status,
          plan,
          page,
          limit: 10,
        })
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load organizations.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, plan, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleStatus = async () => {
    if (!pendingToggle) return;
    setSaving(true);
    try {
      await platformService.updateOrgStatus(pendingToggle.id, !pendingToggle.isActive);
      showToast(
        pendingToggle.isActive ? 'Organization suspended.' : 'Organization reactivated.',
        'success'
      );
      setPendingToggle(null);
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update organization.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePlanChange = async (orgId, nextPlan) => {
    try {
      await platformService.updateOrgPlan(orgId, { plan: nextPlan });
      showToast(`Plan updated to ${nextPlan}.`, 'success');
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update plan.'), 'error');
    }
  };

  return (
    <DashboardLayout title="Organizations">
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search by org name or slug..."
          />
          <div className="flex gap-2">
            <FilterDropdown
              label="Filter by status"
              value={status}
              onChange={(v) => { setStatus(v); setPage(1); }}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
              ]}
              allLabel="All statuses"
            />
            <FilterDropdown
              label="Filter by plan"
              value={plan}
              onChange={(v) => { setPlan(v); setPage(1); }}
              options={[
                { value: 'free', label: 'Free' },
                { value: 'pro', label: 'Pro' },
              ]}
              allLabel="All plans"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          {error ? (
            <div className="p-5"><ErrorState message={error} onRetry={load} /></div>
          ) : loading ? (
            <div className="p-5"><SkeletonLoader rows={5} /></div>
          ) : !data?.organizations?.length ? (
            <EmptyState
              icon={Building2}
              title="No organizations found"
              description="Registered company workspaces will appear here."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50/80">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Organization</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Plan</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Usage</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Created</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.organizations.map((org) => (
                      <tr key={org.id}>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{org.name}</div>
                          <div className="text-xs text-slate-500 font-mono">{org.slug}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Plan for ${org.name}`}
                            value={org.plan}
                            onChange={(e) => handlePlanChange(org.id, e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium uppercase"
                          >
                            <option value="free">FREE</option>
                            <option value="pro">PRO</option>
                          </select>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              org.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {org.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {org.userCount} users · {org.ticketCount} tickets · {org.activeKeyCount} keys
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDate(org.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setPendingToggle(org)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                              org.isActive
                                ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {org.isActive ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.totalPages}
                total={data.pagination.total}
                limit={data.pagination.limit}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        title={pendingToggle?.isActive ? 'Suspend organization?' : 'Reactivate organization?'}
        description={
          pendingToggle?.isActive
            ? `Suspending "${pendingToggle?.name}" immediately blocks all its dashboard logins and API keys.`
            : `Reactivating "${pendingToggle?.name}" restores dashboard and API access.`
        }
        confirmLabel={pendingToggle?.isActive ? 'Suspend' : 'Reactivate'}
        variant={pendingToggle?.isActive ? 'danger' : 'primary'}
        loading={saving}
        onConfirm={handleToggleStatus}
        onCancel={() => setPendingToggle(null)}
      />
    </DashboardLayout>
  );
};
