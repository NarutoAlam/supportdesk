import { useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FormInput } from '../../components/common/FormInput';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';

export const Register = () => {
  const { register, isAuthenticated, user, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && isAuthenticated) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'}
        replace
      />
    );
  }

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    if (form.name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (!form.email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      errors.password = 'Password must contain at least one letter and one number.';
    }
    if (!form.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      showToast('Account created successfully!', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Unable to create your account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-11 w-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm mb-3">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Get started with SupportDesk customer support portal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormInput
              id="name"
              label="Full name"
              value={form.name}
              onChange={updateField('name')}
              placeholder="Jane Doe"
              autoComplete="name"
              maxLength={100}
              required
              error={fieldErrors.name}
              disabled={submitting}
            />

            <FormInput
              id="email"
              label="Email address"
              type="email"
              value={form.email}
              onChange={updateField('email')}
              placeholder="jane@example.com"
              autoComplete="email"
              maxLength={150}
              required
              error={fieldErrors.email}
              disabled={submitting}
            />

            <FormInput
              id="password"
              label="Password"
              type="password"
              value={form.password}
              onChange={updateField('password')}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              required
              helperText="Use 8+ characters with at least one letter and one number."
              error={fieldErrors.password}
              disabled={submitting}
            />

            <FormInput
              id="confirmPassword"
              label="Confirm password"
              type="password"
              value={form.confirmPassword}
              onChange={updateField('confirmPassword')}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              error={fieldErrors.confirmPassword}
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Sign in
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">
          Setting up a company workspace?{' '}
          <Link
            to="/register-org"
            className="font-medium text-indigo-600 hover:text-indigo-700"
          >
            Register an Organization for API access
          </Link>
        </p>
      </div>
    </div>
  );
};
