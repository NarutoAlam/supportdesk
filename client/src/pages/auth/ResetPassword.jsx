import { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { FormInput } from '../../components/common/FormInput';
import { authService } from '../../services/auth.service';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';

export const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errors = {};
    if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      errors.password = 'Must include at least one letter and one number.';
    }
    if (form.password !== form.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await authService.resetPassword({
        token,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      setDone(true);
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Invalid or expired reset link.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs text-center">
          <h1 className="text-xl font-bold text-slate-900">Invalid reset link</h1>
          <p className="mt-2 text-sm text-slate-600">
            This password reset link is missing a token. Please request a new one.
          </p>
          <Link
            to="/forgot-password"
            className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Request new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
        {done ? (
          <div className="text-center">
            <div className="mx-auto h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Password updated</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your password has been reset successfully. You can now sign in.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <div className="mx-auto h-11 w-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                <KeyRound className="h-5 w-5" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">Set new password</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Choose a strong password for your SupportDesk account.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormInput
                id="new-password"
                label="New password"
                type="password"
                value={form.password}
                onChange={(e) => {
                  setForm((p) => ({ ...p, password: e.target.value }));
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                helperText="Use 8+ characters with at least one letter and one number."
                required
                error={fieldErrors.password}
                disabled={submitting}
              />
              <FormInput
                id="confirm-password"
                label="Confirm new password"
                type="password"
                value={form.confirmPassword}
                onChange={(e) => {
                  setForm((p) => ({ ...p, confirmPassword: e.target.value }));
                  if (fieldErrors.confirmPassword)
                    setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }}
                required
                error={fieldErrors.confirmPassword}
                disabled={submitting}
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Resetting...' : 'Reset password'}
              </button>
            </form>

            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
