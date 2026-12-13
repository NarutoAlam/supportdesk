import { useCallback, useEffect, useState } from 'react';
import { Bell, Mail, Send, Server } from 'lucide-react';
import { ErrorState } from '../../components/common/ErrorState';
import { FormInput } from '../../components/common/FormInput';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { settingsService } from '../../services/settings.service';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';

const ToggleRow = ({ id, label, description, checked, onChange }) => (
  <label
    htmlFor={id}
    className="flex items-start justify-between gap-4 py-3 border-b border-slate-100 last:border-0 cursor-pointer"
  >
    <div>
      <div className="text-sm font-medium text-slate-900">{label}</div>
      {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
    </div>
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
    />
  </label>
);

export const AdminEmailSettings = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    enabled: false,
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPassword: '',
    clearPassword: false,
    hasPassword: false,
    fromName: 'SupportDesk',
    fromEmail: '',
    appBaseUrl: 'http://localhost:5173',
    notifications: {
      emailVerification: true,
      ticketCreated: true,
      ticketReply: true,
      ticketStatusChanged: true,
    },
  });

  const [testEmail, setTestEmail] = useState(user?.email || '');
  const [sendingTest, setSendingTest] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await settingsService.getEmailSettings();
      setForm({
        ...data,
        smtpPassword: '',
        clearPassword: false,
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load email settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateField = (key) => (value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const updateNotification = (key) => (checked) => {
    setForm((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: checked },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    try {
      const payload = {
        enabled: form.enabled,
        smtpHost: form.smtpHost.trim(),
        smtpPort: Number(form.smtpPort) || 587,
        smtpSecure: form.smtpSecure,
        smtpUser: form.smtpUser.trim(),
        clearPassword: form.clearPassword,
        fromName: form.fromName.trim(),
        fromEmail: form.fromEmail.trim(),
        appBaseUrl: form.appBaseUrl.trim(),
        notifications: form.notifications,
      };
      if (form.smtpPassword) {
        payload.smtpPassword = form.smtpPassword;
      }

      const updated = await settingsService.updateEmailSettings(payload);
      setForm({
        ...updated,
        smtpPassword: '',
        clearPassword: false,
      });
      showToast('Email & SMTP settings saved.', 'success');
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      showToast(extractErrorMessage(err, 'Failed to save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (!testEmail.trim()) {
      showToast('Enter a recipient email address.', 'error');
      return;
    }
    setSendingTest(true);
    try {
      const res = await settingsService.sendTestEmail(testEmail.trim());
      showToast(res.message || 'Test email sent!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to send test email.'), 'error');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <DashboardLayout title="Email & SMTP Settings">
      <div className="max-w-3xl space-y-6">
        {loading ? (
          <LoadingSpinner label="Loading email settings..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadSettings} />
        ) : (
          <>
            <form onSubmit={handleSave} className="space-y-6" noValidate>
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2 mb-3">
                  <Server className="h-4.5 w-4.5 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    SMTP Server Configuration
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mb-5">
                  Configure any SMTP provider (Gmail App Password, Resend SMTP, AWS SES,
                  Brevo, Mailgun, etc.). SMTP passwords are encrypted at rest with
                  AES-256-GCM and never returned in plaintext.
                </p>

                <ToggleRow
                  id="email-enabled"
                  label="Enable email notifications"
                  description="When disabled, tickets and auth still work normally without attempting SMTP delivery."
                  checked={form.enabled}
                  onChange={updateField('enabled')}
                />

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <FormInput
                      id="smtpHost"
                      label="SMTP Host"
                      value={form.smtpHost}
                      onChange={(e) => updateField('smtpHost')(e.target.value)}
                      placeholder="smtp.resend.com or smtp.gmail.com"
                      error={fieldErrors.smtpHost}
                    />
                  </div>
                  <FormInput
                    id="smtpPort"
                    label="Port"
                    type="number"
                    value={form.smtpPort}
                    onChange={(e) => updateField('smtpPort')(e.target.value)}
                    placeholder="587"
                    error={fieldErrors.smtpPort}
                  />
                </div>

                <div className="mt-3">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.smtpSecure}
                      onChange={(e) => updateField('smtpSecure')(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Use SSL/TLS (typically port 465)
                  </label>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormInput
                    id="smtpUser"
                    label="SMTP Username"
                    value={form.smtpUser}
                    onChange={(e) => updateField('smtpUser')(e.target.value)}
                    placeholder="resend or your@email.com"
                    autoComplete="off"
                    error={fieldErrors.smtpUser}
                  />
                  <div>
                    <FormInput
                      id="smtpPassword"
                      label="SMTP Password / API Key"
                      type="password"
                      value={form.smtpPassword}
                      onChange={(e) => updateField('smtpPassword')(e.target.value)}
                      placeholder={
                        form.hasPassword
                          ? '•••••••• (saved — leave blank to keep)'
                          : 'Enter SMTP password or API key'
                      }
                      autoComplete="new-password"
                      error={fieldErrors.smtpPassword}
                    />
                    {form.hasPassword && (
                      <label className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.clearPassword}
                          onChange={(e) => updateField('clearPassword')(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300"
                        />
                        Remove saved password on save
                      </label>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormInput
                    id="fromName"
                    label="From Name"
                    value={form.fromName}
                    onChange={(e) => updateField('fromName')(e.target.value)}
                    placeholder="SupportDesk"
                    error={fieldErrors.fromName}
                  />
                  <FormInput
                    id="fromEmail"
                    label="From Email"
                    type="email"
                    value={form.fromEmail}
                    onChange={(e) => updateField('fromEmail')(e.target.value)}
                    placeholder="support@yourdomain.com"
                    error={fieldErrors.fromEmail}
                  />
                </div>

                <div className="mt-4">
                  <FormInput
                    id="appBaseUrl"
                    label="App Base URL"
                    value={form.appBaseUrl}
                    onChange={(e) => updateField('appBaseUrl')(e.target.value)}
                    placeholder="http://localhost:5173"
                    helperText="Used to build password reset, verification, and ticket links inside emails."
                    error={fieldErrors.appBaseUrl}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2 mb-3">
                  <Bell className="h-4.5 w-4.5 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Notification Preferences
                  </h2>
                </div>
                <ToggleRow
                  id="notif-verify"
                  label="Email verification"
                  description="Send a verification link when a new customer registers."
                  checked={form.notifications.emailVerification}
                  onChange={updateNotification('emailVerification')}
                />
                <ToggleRow
                  id="notif-created"
                  label="Ticket created confirmation"
                  description="Send a confirmation email to the customer with their ticket number."
                  checked={form.notifications.ticketCreated}
                  onChange={updateNotification('ticketCreated')}
                />
                <ToggleRow
                  id="notif-reply"
                  label="Ticket replies"
                  description="Notify customers when an admin replies, and notify the assigned admin when a customer replies."
                  checked={form.notifications.ticketReply}
                  onChange={updateNotification('ticketReply')}
                />
                <ToggleRow
                  id="notif-status"
                  label="Ticket status changes"
                  description="Notify the customer when an admin changes their ticket status."
                  checked={form.notifications.ticketStatusChanged}
                  onChange={updateNotification('ticketStatusChanged')}
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <Mail className="h-4.5 w-4.5 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Send Test Email
                </h2>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Save your SMTP settings first, then send a test email to confirm delivery.
              </p>
              <form
                onSubmit={handleSendTest}
                className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <div className="flex-1">
                  <FormInput
                    id="test-email"
                    label="Recipient Email"
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingTest}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {sendingTest ? 'Sending...' : 'Send Test Email'}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
