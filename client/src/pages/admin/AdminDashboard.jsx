import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderOpen,
  MessageSquare,
  Ticket,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { CardSkeletonGrid, SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DistributionCard } from '../../components/dashboard/DistributionCard';
import { StatCard } from '../../components/dashboard/StatCard';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { TicketTable } from '../../components/tickets/TicketTable';
import { dashboardService } from '../../services/dashboard.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

export const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await dashboardService.getAdminDashboard();
      setData(result);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const total = data?.stats?.total || 0;

  return (
    <DashboardLayout title="Admin Dashboard">
      <div className="space-y-6">
        {error ? (
          <ErrorState message={error} onRetry={loadDashboard} />
        ) : loading ? (
          <CardSkeletonGrid count={5} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              title="Total Tickets"
              value={data?.stats?.total}
              icon={Ticket}
              tone="indigo"
            />
            <StatCard
              title="Open"
              value={data?.stats?.open}
              icon={FolderOpen}
              tone="blue"
            />
            <StatCard
              title="In Progress"
              value={data?.stats?.inProgress}
              icon={Clock}
              tone="amber"
            />
            <StatCard
              title="Resolved"
              value={data?.stats?.resolved}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="High Priority"
              value={data?.stats?.highPriority}
              icon={AlertOctagon}
              tone="rose"
            />
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <DistributionCard
              title="Status Distribution"
              total={total}
              items={[
                {
                  label: 'Open',
                  count: data?.statusDistribution?.open || 0,
                  barClass: 'bg-blue-500',
                },
                {
                  label: 'In Progress',
                  count: data?.statusDistribution?.in_progress || 0,
                  barClass: 'bg-amber-500',
                },
                {
                  label: 'Resolved',
                  count: data?.statusDistribution?.resolved || 0,
                  barClass: 'bg-emerald-500',
                },
                {
                  label: 'Closed',
                  count: data?.statusDistribution?.closed || 0,
                  barClass: 'bg-slate-400',
                },
              ]}
            />

            <DistributionCard
              title="Priority Distribution"
              total={total}
              items={[
                {
                  label: 'High',
                  count: data?.priorityDistribution?.high || 0,
                  barClass: 'bg-rose-500',
                },
                {
                  label: 'Medium',
                  count: data?.priorityDistribution?.medium || 0,
                  barClass: 'bg-indigo-500',
                },
                {
                  label: 'Low',
                  count: data?.priorityDistribution?.low || 0,
                  barClass: 'bg-slate-400',
                },
              ]}
            />

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">
                Latest Activity
              </h3>
              {!data?.latestActivity?.length ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No recent comment activity yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.latestActivity.map((item) => (
                    <li
                      key={item._id}
                      className="flex items-start gap-2.5 text-sm border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
                    >
                      <MessageSquare className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-slate-700 truncate">
                          <span className="font-medium text-slate-900">
                            {item.author?.name}
                          </span>{' '}
                          on{' '}
                          <Link
                            to={`/admin/tickets/${item.ticket?._id}`}
                            className="font-mono text-xs text-indigo-600 hover:underline"
                          >
                            {item.ticket?.ticketNumber}
                          </Link>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {item.message}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Customer Tickets
            </h3>
            <Link
              to="/admin/tickets"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Manage all tickets
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5">
              <SkeletonLoader rows={5} />
            </div>
          ) : !data?.recentTickets?.length ? (
            <EmptyState
              icon={Ticket}
              title="No tickets submitted yet"
              description="Customer support tickets will appear here once created."
            />
          ) : (
            <TicketTable
              tickets={data.recentTickets}
              basePath="/admin/tickets"
              showCustomer
            />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
