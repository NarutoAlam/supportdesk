import {
  Activity,
  Building2,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  PlusCircle,
  Settings,
  ShieldCheck,
  Ticket,
  User,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const Sidebar = ({ open, onClose }) => {
  const { user, logout } = useAuth();
  const role = user?.role;
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'admin';

  const navItems = isSuperAdmin
    ? [
        { to: '/super-admin/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/super-admin/organizations', label: 'Organizations', icon: Building2 },
        { to: '/super-admin/api-keys', label: 'API Oversight', icon: KeyRound },
        { to: '/super-admin/audit-logs', label: 'Audit Log', icon: ShieldCheck },
        { to: '/super-admin/settings', label: 'Platform Settings', icon: Settings },
        { to: '/super-admin/profile', label: 'Profile', icon: User },
      ]
    : isAdmin
      ? [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/tickets', label: 'All Tickets', icon: Ticket },
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/api-keys', label: 'API Keys', icon: KeyRound },
          { to: '/admin/api-logs', label: 'API Logs', icon: Activity },
          { to: '/admin/settings', label: 'Email Settings', icon: Mail },
          { to: '/admin/profile', label: 'Profile', icon: User },
        ]
      : [
          { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/tickets', label: 'My Tickets', icon: Ticket },
          { to: '/tickets/new', label: 'Create Ticket', icon: PlusCircle },
          { to: '/profile', label: 'Profile', icon: User },
        ];

  const homePath = isSuperAdmin
    ? '/super-admin/dashboard'
    : isAdmin
      ? '/admin/dashboard'
      : '/dashboard';

  const subtitle = isSuperAdmin
    ? 'Platform Owner'
    : isAdmin
      ? 'Org Console'
      : 'Customer Portal';

  const linkClasses = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <NavLink
            to={homePath}
            className="flex items-center gap-2.5"
            onClick={onClose}
          >
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <LifeBuoy className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-900">SupportDesk</div>
              <div className="text-[11px] font-medium text-slate-500">{subtitle}</div>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden text-slate-400 hover:text-slate-600 p-1 rounded"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/tickets' || item.to === '/admin/tickets'}
              onClick={onClose}
              className={linkClasses}
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};
