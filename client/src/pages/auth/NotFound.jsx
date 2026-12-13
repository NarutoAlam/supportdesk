import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const NotFound = () => {
  const { user } = useAuth();
  const home =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user
        ? '/dashboard'
        : '/login';

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-slate-50 px-4 text-center">
      <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
        <FileQuestion className="h-6 w-6" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
        404 Not Found
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600 max-w-sm">
        The page you are looking for does not exist or may have been moved.
      </p>
      <Link
        to={home}
        className="mt-6 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        Return home
      </Link>
    </div>
  );
};
