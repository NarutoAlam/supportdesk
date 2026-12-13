import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const Unauthorized = () => {
  const { user } = useAuth();
  const home =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user
        ? '/dashboard'
        : '/login';

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-slate-50 px-4 text-center">
      <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
        <Lock className="h-6 w-6" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
        403 Forbidden
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Access denied</h1>
      <p className="mt-2 text-sm text-slate-600 max-w-sm">
        You do not have permission to view this page with your current account role.
      </p>
      <Link
        to={home}
        className="mt-6 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        Go to dashboard
      </Link>
    </div>
  );
};
