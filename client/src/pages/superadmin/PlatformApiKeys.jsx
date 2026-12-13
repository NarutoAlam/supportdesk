import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useToast } from '../../context/ToastContext';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

export const PlatformApiKeys = () => {
  const { showToast } = useToast();
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setKeys(await platformService.listAllApiKeys());
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load API keys.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevoke = async () => {
    if (!target) return;
    setRevoking(true);
    try {
      await platformService.emergencyRevokeKey(target.id);
      showToast('API key revoked.', 'success');
      setTarget(null);
      load();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to revoke key.'), 'error');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <DashboardLayout title="API Oversight">
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <p className="text-xs text-slate-500">
            Metadata only — raw API secrets are SHA-256 hashed and never viewable by Super Admins.
          </p>
        </div>
        {error ? (
          <div className="p-5"><ErrorState message={error} onRetry={load} /></div>
        ) : loading ? (
          <div className="p-5"><SkeletonLoader rows={5} /></div>
        ) : !keys.length ? (
          <EmptyState
            icon={KeyRound}
            title="No API keys issued yet"
            description="API key metadata across all organizations will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Organization</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Name</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Prefix</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Status</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Last Used</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {k.organization?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{k.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{k.keyPrefix}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          k.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {k.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {k.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => setTarget(k)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Emergency Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(target)}
        title="Emergency revoke API key?"
        description={`Immediately kill "${target?.keyPrefix}" for ${target?.organization?.name}? This action is logged in the platform audit log.`}
        confirmLabel="Revoke Key"
        loading={revoking}
        onConfirm={handleRevoke}
        onCancel={() => setTarget(null)}
      />
    </DashboardLayout>
  );
};
