import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  KeyRound,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react';
import { ErrorState } from '../../components/common/ErrorState';
import { CardSkeletonGrid } from '../../components/common/SkeletonLoader';
import { StatCard } from '../../components/dashboard/StatCard';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

export const SuperAdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await platformService.getSuperDashboard());
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load platform dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.stats || {};

  return (
    <DashboardLayout title="Platform Overview">
      <div className="space-y-6">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading ? (
          <CardSkeletonGrid count={5} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              title="Organizations"
              value={s.totalOrgs}
              subtitle={`${s.activeOrgs} active · ${s.suspendedOrgs} suspended`}
              icon={Building2}
              tone="indigo"
            />
            <StatCard title="Users" value={s.totalUsers} icon={Users} tone="blue" />
            <StatCard
              title="Total Tickets"
              value={s.totalTickets}
              subtitle={`${s.apiTickets} via API`}
              icon={Ticket}
              tone="emerald"
            />
            <StatCard title="Active API Keys" value={s.activeApiKeys} icon={KeyRound} tone="amber" />
            <StatCard
              title="API Calls (24h)"
              value={s.requests24h}
              subtitle={`${s.requests7d} last 7d`}
              icon={Activity}
              tone="rose"
            />
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Recent Organizations
              </h3>
              {!data?.recentOrgs?.length ? (
                <p className="text-sm text-slate-500 py-4">No organizations yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recentOrgs.map((org) => (
                    <li key={org._id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium text-slate-900">{org.name}</div>
                        <div className="text-xs text-slate-500 font-mono">{org.slug}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-xs font-medium uppercase">
                          {org.plan}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            org.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {org.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="h-4.5 w-4.5 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Recent Platform Audit Events
                </h3>
              </div>
              {!data?.recentAudits?.length ? (
                <p className="text-sm text-slate-500 py-4">No audit events recorded yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.recentAudits.map((log) => (
                    <li key={log._id} className="border-l-2 border-indigo-200 pl-3 py-0.5">
                      <p className="text-xs font-medium text-slate-800">{log.details}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {log.actor?.name} · {formatDateTime(log.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
