import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AllTickets } from './pages/admin/AllTickets';
import { ApiKeys } from './pages/admin/ApiKeys';
import { ApiLogs } from './pages/admin/ApiLogs';
import { AdminEmailSettings } from './pages/admin/EmailSettings';
import { AdminUsers } from './pages/admin/Users';
import { ForgotPassword } from './pages/auth/ForgotPassword';
import { Login } from './pages/auth/Login';
import { NotFound } from './pages/auth/NotFound';
import { Register } from './pages/auth/Register';
import { RegisterOrg } from './pages/auth/RegisterOrg';
import { ResetPassword } from './pages/auth/ResetPassword';
import { Unauthorized } from './pages/auth/Unauthorized';
import { VerifyEmail } from './pages/auth/VerifyEmail';
import { Profile } from './pages/common/Profile';
import { TicketDetails } from './pages/common/TicketDetails';
import { CreateTicket } from './pages/customer/CreateTicket';
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { MyTickets } from './pages/customer/MyTickets';
import { AuditLogs } from './pages/superadmin/AuditLogs';
import { Organizations } from './pages/superadmin/Organizations';
import { PlatformApiKeys } from './pages/superadmin/PlatformApiKeys';
import { PlatformSettings } from './pages/superadmin/PlatformSettings';
import { SuperAdminDashboard } from './pages/superadmin/SuperAdminDashboard';

const getHomeForRole = (role) => {
  if (role === 'super_admin') return '/super-admin/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/dashboard';
};

const HomeRedirect = () => {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <LoadingSpinner fullScreen label="Loading SupportDesk..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeForRole(user.role)} replace />;
};

export const App = () => (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/register-org" element={<RegisterOrg />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Customer Routes */}
          <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDashboard /></ProtectedRoute>} />
          <Route path="/tickets" element={<ProtectedRoute allowedRoles={['customer']}><MyTickets /></ProtectedRoute>} />
          <Route path="/tickets/new" element={<ProtectedRoute allowedRoles={['customer']}><CreateTicket /></ProtectedRoute>} />
          <Route path="/tickets/:id" element={<ProtectedRoute allowedRoles={['customer']}><TicketDetails /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute allowedRoles={['customer']}><Profile /></ProtectedRoute>} />

          {/* Org Admin Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/tickets" element={<ProtectedRoute allowedRoles={['admin']}><AllTickets /></ProtectedRoute>} />
          <Route path="/admin/tickets/:id" element={<ProtectedRoute allowedRoles={['admin']}><TicketDetails /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['admin']}><AdminUsers /></ProtectedRoute>} />
          <Route path="/admin/api-keys" element={<ProtectedRoute allowedRoles={['admin']}><ApiKeys /></ProtectedRoute>} />
          <Route path="/admin/api-logs" element={<ProtectedRoute allowedRoles={['admin']}><ApiLogs /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><AdminEmailSettings /></ProtectedRoute>} />
          <Route path="/admin/profile" element={<ProtectedRoute allowedRoles={['admin']}><Profile /></ProtectedRoute>} />

          {/* Super Admin (Platform Owner) Routes */}
          <Route path="/super-admin/dashboard" element={<ProtectedRoute allowedRoles={['super_admin']}><SuperAdminDashboard /></ProtectedRoute>} />
          <Route path="/super-admin/organizations" element={<ProtectedRoute allowedRoles={['super_admin']}><Organizations /></ProtectedRoute>} />
          <Route path="/super-admin/api-keys" element={<ProtectedRoute allowedRoles={['super_admin']}><PlatformApiKeys /></ProtectedRoute>} />
          <Route path="/super-admin/audit-logs" element={<ProtectedRoute allowedRoles={['super_admin']}><AuditLogs /></ProtectedRoute>} />
          <Route path="/super-admin/settings" element={<ProtectedRoute allowedRoles={['super_admin']}><PlatformSettings /></ProtectedRoute>} />
          <Route path="/super-admin/profile" element={<ProtectedRoute allowedRoles={['super_admin']}><Profile /></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

export default App;
