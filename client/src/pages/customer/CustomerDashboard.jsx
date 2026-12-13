import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderOpen,
  Plus,
  Ticket,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { CardSkeletonGrid, SkeletonLoader } from '../../components/common/SkeletonLoader';
import { StatCard } from '../../components/dashboard/StatCard';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { TicketTable } from '../../components/tickets/TicketTable';
import { useAuth } from '../../context/AuthContext';
import { dashboardService } from '../../services/dashboard.service';
import { extractErrorMessage } from '../../utils/formatters';

export const CustomerDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await dashboardService.getCustomerDashboard();
      setData(result);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Welcome back, {user?.name?.split(' ')[0]}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Here is a summary of your support requests.
            </p>
          </div>
          <Link
            to="/tickets/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Ticket
          </Link>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={loadDashboard} />
        ) : loading ? (
          <CardSkeletonGrid count={4} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Tickets
            </h3>
            <Link
              to="/tickets"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5">
              <SkeletonLoader rows={4} />
            </div>
          ) : !data?.recentTickets?.length ? (
            <EmptyState
              icon={Ticket}
              title="No tickets yet"
              description="Need help? Create your first support ticket and our team will respond soon."
              action={
                <Link
                  to="/tickets/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Create Ticket
                </Link>
              }
            />
          ) : (
            <TicketTable tickets={data.recentTickets} basePath="/tickets" />
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
