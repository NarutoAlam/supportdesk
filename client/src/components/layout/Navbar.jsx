import { Menu, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getInitials } from '../../utils/formatters';

export const Navbar = ({ title, onOpenSidebar }) => {
  const { user } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'super_admin';
  const profilePath =
    user?.role === 'super_admin'
      ? '/super-admin/profile'
      : user?.role === 'admin'
        ? '/admin/profile'
        : '/profile';

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-semibold text-slate-900 truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        {!isStaff && (
          <Link
            to="/tickets/new"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Ticket
          </Link>
        )}

        <Link
          to={profilePath}
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-100 transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-semibold">
            {getInitials(user?.name)}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <div className="text-sm font-medium text-slate-900 max-w-[140px] truncate">
              {user?.name}
            </div>
            <div className="text-[11px] font-medium text-slate-500 capitalize">
              {user?.role}
            </div>
          </div>
        </Link>
      </div>
    </header>
  );
};
