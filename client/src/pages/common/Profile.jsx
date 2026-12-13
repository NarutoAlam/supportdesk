import { useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  KeyRound,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { FormInput } from '../../components/common/FormInput';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/auth.service';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDate,
  getInitials,
} from '../../utils/formatters';

export const Profile = () => {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [nameError, setNameError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const handleResendVerification = async () => {
    setResendingVerify(true);
    try {
      const res = await authService.resendVerification();
      showToast(res.message, res.data?.emailSent ? 'success' : 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not resend verification email.'), 'error');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setNameError('Full name must be at least 2 characters.');
      return;
    }
    setNameError('');
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({ name: trimmed });
      updateUser(updated);
      setName(updated.name);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      const fields = extractFieldErrors(err);
      setNameError(fields.name || extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = (key) => (e) => {
    setPasswords((prev) => ({ ...prev, [key]: e.target.value }));
    if (passwordErrors[key]) {
      setPasswordErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!passwords.currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (passwords.newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters.';
    } else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(passwords.newPassword)) {
      errors.newPassword = 'Must include at least one letter and one number.';
    }
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      errors.confirmNewPassword = 'New passwords do not match.';
    }

    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingPassword(true);
    try {
      await authService.changePassword(passwords);
      setPasswords({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
      showToast('Password changed successfully.', 'success');
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) {
        setPasswordErrors(fields);
      } else {
        showToast(extractErrorMessage(err, 'Failed to change password.'), 'error');
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <DashboardLayout title="My Profile">
      <div className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
            <div className="h-14 w-14 rounded-full bg-indigo-600 text-white flex items-center justify-center text-lg font-bold">
              {getInitials(user?.name)}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{user?.name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 capitalize">
                  {user?.role} account
                </span>
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Email verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingVerify}
                    className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 hover:bg-amber-100 transition-colors disabled:opacity-60"
                  >
                    {resendingVerify ? 'Sending...' : 'Unverified · Resend link'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex items-start gap-3">
              <Mail className="h-4.5 w-4.5 text-slate-400 mt-0.5" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Email Address</dt>
                <dd className="text-sm font-medium text-slate-900 mt-0.5 break-all">
                  {user?.email}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4.5 w-4.5 text-slate-400 mt-0.5" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Account Role</dt>
                <dd className="text-sm font-medium text-slate-900 capitalize mt-0.5">
                  {user?.role}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="h-4.5 w-4.5 text-slate-400 mt-0.5" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Member Since</dt>
                <dd className="text-sm font-medium text-slate-900 mt-0.5">
                  {formatDate(user?.createdAt)}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <UserIcon className="h-4.5 w-4.5 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Edit Profile</h3>
          </div>
          <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
            <FormInput
              id="profile-name"
              label="Full Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError('');
              }}
              maxLength={100}
              required
              error={nameError}
              disabled={savingProfile}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile || name.trim() === user?.name}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                {savingProfile ? 'Saving...' : 'Save Name'}
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="h-4.5 w-4.5 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Change Password</h3>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
            <FormInput
              id="currentPassword"
              label="Current Password"
              type="password"
              value={passwords.currentPassword}
              onChange={handlePasswordChange('currentPassword')}
              autoComplete="current-password"
              required
              error={passwordErrors.currentPassword}
              disabled={savingPassword}
            />
            <FormInput
              id="newPassword"
              label="New Password"
              type="password"
              value={passwords.newPassword}
              onChange={handlePasswordChange('newPassword')}
              autoComplete="new-password"
              helperText="Use 8+ characters with at least one letter and one number."
              required
              error={passwordErrors.newPassword}
              disabled={savingPassword}
            />
            <FormInput
              id="confirmNewPassword"
              label="Confirm New Password"
              type="password"
              value={passwords.confirmNewPassword}
              onChange={handlePasswordChange('confirmNewPassword')}
              autoComplete="new-password"
              required
              error={passwordErrors.confirmNewPassword}
              disabled={savingPassword}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};
