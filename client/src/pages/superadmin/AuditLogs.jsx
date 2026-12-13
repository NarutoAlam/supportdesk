import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

export const AuditLogs = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await platformService.listAuditLogs({ page, limit: 20 }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <DashboardLayout title="Platform Audit Log">
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {error ? (
          <div className="p-5"><ErrorState message={error} onRetry={load} /></div>
        ) : loading ? (
          <div className="p-5"><SkeletonLoader rows={6} /></div>
        ) : !data?.logs?.length ? (
          <EmptyState
            icon={ShieldCheck}
            title="No audit events yet"
            description="Sensitive Super Admin actions will be recorded here automatically."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/80">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Action</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Details</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Actor</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.logs.map((log) => (
                    <tr key={log._id}>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-indigo-700 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{log.details}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {log.actor?.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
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
    </DashboardLayout>
  );
};
