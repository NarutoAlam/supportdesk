import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ProtectedRoute } from '../components/common/ProtectedRoute';
import { TicketStatusBadge } from '../components/tickets/TicketStatusBadge';
import { ToastProvider } from '../context/ToastContext';
import { Login } from '../pages/auth/Login';
import { Register } from '../pages/auth/Register';
import { Profile } from '../pages/common/Profile';
import { CreateTicket } from '../pages/customer/CreateTicket';

let mockAuthState = {
  user: { id: 'u1', name: 'Jane Customer', email: 'jane@example.com', role: 'customer', createdAt: '2026-01-01T00:00:00.000Z' },
  loading: false,
  isAuthenticated: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateUser: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

const renderWithProviders = (ui, initialEntries = ['/']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>{ui}</ToastProvider>
    </MemoryRouter>
  );

describe('Frontend Components, Validation & Guards', () => {
  it('renders TicketStatusBadge labels accurately', () => {
    const { rerender } = render(<TicketStatusBadge status="open" />);
    expect(screen.getByText('Open')).toBeInTheDocument();

    rerender(<TicketStatusBadge status="in_progress" />);
    expect(screen.getByText('In Progress')).toBeInTheDocument();

    rerender(<TicketStatusBadge status="resolved" />);
    expect(screen.getByText('Resolved')).toBeInTheDocument();

    rerender(<TicketStatusBadge status="closed" />);
    expect(screen.getByText('Closed')).toBeInTheDocument();
  });

  it('renders LoadingSpinner and ErrorState properly', () => {
    render(
      <>
        <LoadingSpinner label="Fetching tickets..." />
        <ErrorState title="Load error" message="Server unavailable" />
      </>
    );

    expect(screen.getByText('Fetching tickets...')).toBeInTheDocument();
    expect(screen.getByText('Load error')).toBeInTheDocument();
    expect(screen.getByText('Server unavailable')).toBeInTheDocument();
  });

  it('shows validation errors on empty Login form submit', async () => {
    mockAuthState = { ...mockAuthState, isAuthenticated: false };
    const user = userEvent.setup();
    renderWithProviders(<Login />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it('shows validation errors for mismatched passwords on Register form', async () => {
    mockAuthState = { ...mockAuthState, isAuthenticated: false };
    const user = userEvent.setup();
    renderWithProviders(<Register />);

    await user.type(screen.getByLabelText(/full name/i), 'Jane Doe');
    await user.type(screen.getByLabelText(/email address/i), 'jane@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'Password123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('shows validation errors on empty CreateTicket form submit', async () => {
    mockAuthState = { ...mockAuthState, isAuthenticated: true };
    const user = userEvent.setup();
    renderWithProviders(<CreateTicket />);

    await user.click(screen.getByRole('button', { name: /submit ticket/i }));
    expect(screen.getByText(/title must be at least 5 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/please select a category/i)).toBeInTheDocument();
    expect(screen.getByText(/description must be at least 10 characters/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', () => {
    mockAuthState = { ...mockAuthState, isAuthenticated: false };
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['customer']}>
              <div>Secret Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      ['/dashboard']
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('redirects customer users away from admin ProtectedRoute to /unauthorized', () => {
    mockAuthState = {
      ...mockAuthState,
      isAuthenticated: true,
      user: { ...mockAuthState.user, role: 'customer' },
    };
    renderWithProviders(
      <Routes>
        <Route path="/unauthorized" element={<div>Unauthorized Page</div>} />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <div>Admin Area</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      ['/admin/dashboard']
    );

    expect(screen.getByText('Unauthorized Page')).toBeInTheDocument();
  });

  it('validates change password form on Profile page', async () => {
    mockAuthState = {
      ...mockAuthState,
      isAuthenticated: true,
      user: { ...mockAuthState.user, role: 'customer' },
    };
    const user = userEvent.setup();
    renderWithProviders(<Profile />);

    await user.type(screen.getByLabelText(/^current password/i), 'OldPass123');
    await user.type(screen.getByLabelText(/^new password/i), 'NewPass123');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Mismatch123');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(screen.getByText(/new passwords do not match/i)).toBeInTheDocument();
  });
});
