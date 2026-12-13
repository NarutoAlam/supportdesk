import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { FormInput } from '../../components/common/FormInput';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';

export const RegisterOrg = () => {
  const { registerOrg } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    organizationName: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (e) => {
    setForm((p) => ({ ...p, [key]: e.target.value }));
    if (fieldErrors[key]) setFieldErrors((p) => ({ ...p, [key]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errors = {};
    if (form.organizationName.trim().length < 2) {
      errors.organizationName = 'Organization name must be at least 2 characters.';
    }
    if (form.name.trim().length < 2) {
      errors.name = 'Admin name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Please enter a valid work email.';
    }
    if (form.password.length < 8 || !/(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      errors.password = 'Use 8+ characters with at least one letter and one number.';
    }
    if (form.password !== form.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await registerOrg({
        organizationName: form.organizationName.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      showToast('Organization workspace created!', 'success');
      navigate('/admin/api-keys', { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Failed to create organization.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-11 w-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm mb-3">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create an Organization
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Get API keys and a dedicated helpdesk inbox for your company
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
              id="organizationName"
              label="Organization / Company name"
              value={form.organizationName}
              onChange={update('organizationName')}
              placeholder="Acme Corp"
              required
              error={fieldErrors.organizationName}
              disabled={submitting}
            />
            <FormInput
              id="name"
              label="Your full name"
              value={form.name}
              onChange={update('name')}
              placeholder="Alex Rivera"
              required
              error={fieldErrors.name}
              disabled={submitting}
            />
            <FormInput
              id="email"
              label="Work email"
              type="email"
              value={form.email}
              onChange={update('email')}
              placeholder="alex@acme.com"
              required
              error={fieldErrors.email}
              disabled={submitting}
            />
            <FormInput
              id="password"
              label="Password"
              type="password"
              value={form.password}
              onChange={update('password')}
              helperText="8+ characters with at least one letter and one number."
              required
              error={fieldErrors.password}
              disabled={submitting}
            />
            <FormInput
              id="confirmPassword"
              label="Confirm password"
              type="password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              required
              error={fieldErrors.confirmPassword}
              disabled={submitting}
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {submitting ? 'Creating workspace...' : 'Create organization'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Just need support?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Register as a customer
          </Link>
        </p>
      </div>
    </div>
  );
};
