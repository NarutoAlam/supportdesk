import { useCallback, useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { ErrorState } from '../../components/common/ErrorState';
import { FormInput } from '../../components/common/FormInput';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useToast } from '../../context/ToastContext';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage } from '../../utils/formatters';

export const PlatformSettings = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setForm(await platformService.getPlatformSettings());
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load platform settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await platformService.updatePlatformSettings({
        allowOrgRegistration: form.allowOrgRegistration,
        maintenanceBanner: form.maintenanceBanner,
        plans: {
          free: {
            rateLimitPerMin: Number(form.plans.free.rateLimitPerMin),
            maxActiveKeys: Number(form.plans.free.maxActiveKeys),
          },
          pro: {
            rateLimitPerMin: Number(form.plans.pro.rateLimitPerMin),
            maxActiveKeys: Number(form.plans.pro.maxActiveKeys),
          },
        },
      });
      setForm(updated);
      showToast('Platform settings saved.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Platform Settings">
      <div className="max-w-2xl">
        {loading ? (
          <LoadingSpinner label="Loading platform settings..." />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Settings className="h-4.5 w-4.5 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-900">Global Controls</h2>
              </div>
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Allow public organization registration
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    When disabled, `/register-org` rejects new company signups (invite-only mode).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.allowOrgRegistration}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, allowOrgRegistration: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
              </label>

              <FormInput
                id="maintenanceBanner"
                label="Maintenance Banner (optional)"
                value={form.maintenanceBanner}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maintenanceBanner: e.target.value }))
                }
                placeholder="e.g., Scheduled maintenance Sunday 02:00 UTC"
                maxLength={300}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
              <h2 className="text-sm font-semibold text-slate-900">Default Plan Quotas</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  id="free-rate"
                  label="Free Plan — Req / Min"
                  type="number"
                  value={form.plans.free.rateLimitPerMin}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plans: {
                        ...p.plans,
                        free: { ...p.plans.free, rateLimitPerMin: e.target.value },
                      },
                    }))
                  }
                />
                <FormInput
                  id="free-keys"
                  label="Free Plan — Max Active Keys"
                  type="number"
                  value={form.plans.free.maxActiveKeys}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plans: {
                        ...p.plans,
                        free: { ...p.plans.free, maxActiveKeys: e.target.value },
                      },
                    }))
                  }
                />
                <FormInput
                  id="pro-rate"
                  label="Pro Plan — Req / Min"
                  type="number"
                  value={form.plans.pro.rateLimitPerMin}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plans: {
                        ...p.plans,
                        pro: { ...p.plans.pro, rateLimitPerMin: e.target.value },
                      },
                    }))
                  }
                />
                <FormInput
                  id="pro-keys"
                  label="Pro Plan — Max Active Keys"
                  type="number"
                  value={form.plans.pro.maxActiveKeys}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      plans: {
                        ...p.plans,
                        pro: { ...p.plans.pro, maxActiveKeys: e.target.value },
                      },
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Platform Settings'}
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
};
