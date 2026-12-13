import { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Clock, KeyRound } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { StatCard } from '../../components/dashboard/StatCard';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { FilterDropdown } from '../../components/tickets/FilterDropdown';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

export const ApiLogs = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [method, setMethod] = useState('all');
  const [statusGroup, setStatusGroup] = useState('all');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await platformService.listApiLogs({ method, statusGroup, page, limit: 20 });
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load API logs.'));
    } finally {
      setLoading(false);
    }
  }, [method, statusGroup, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <DashboardLayout title="API Logs & Usage">
      <div className="space-y-6">
        {data?.stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Requests Today" value={data.stats.requestsToday} icon={Activity} tone="indigo" />
            <StatCard title="Success Rate" value={`${data.stats.successRate}%`} icon={CheckCircle2} tone="emerald" />
            <StatCard title="Avg Latency" value={`${data.stats.avgLatencyMs}ms`} icon={Clock} tone="amber" />
            <StatCard title="Active Keys" value={data.stats.activeKeys} icon={KeyRound} tone="blue" />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <FilterDropdown
            label="Filter by method"
            value={method}
            onChange={(v) => { setMethod(v); setPage(1); }}
            options={['GET', 'POST', 'PATCH', 'DELETE']}
            allLabel="All methods"
          />
          <FilterDropdown
            label="Filter by status"
            value={statusGroup}
            onChange={(v) => { setStatusGroup(v); setPage(1); }}
            options={[
              { value: '2xx', label: '2xx Success' },
              { value: '4xx', label: '4xx Client Error' },
              { value: '5xx', label: '5xx Server Error' },
            ]}
            allLabel="All status codes"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          {error ? (
            <div className="p-5"><ErrorState message={error} onRetry={loadLogs} /></div>
          ) : loading ? (
            <div className="p-5"><SkeletonLoader rows={6} /></div>
          ) : !data?.logs?.length ? (
            <EmptyState
              icon={Activity}
              title="No API requests logged yet"
              description="Requests sent with your API keys to /api/v1/* will appear here (retained for 30 days)."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50/80">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Method</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Path</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Key</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Latency</th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.logs.map((log) => (
                      <tr key={log._id}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">{log.method}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">{log.path}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded px-2 py-0.5 text-xs font-mono font-medium ${log.statusCode < 400 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {log.statusCode}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{log.keyPrefix}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">{log.latencyMs}ms</td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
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
    </DashboardLayout>
  );
};
