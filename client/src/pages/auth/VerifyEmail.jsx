import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth.service';
import { extractErrorMessage } from '../../utils/formatters';

export const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const { updateUser, isAuthenticated } = useAuth();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? '' : 'Verification token is missing from the URL.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;

    authService
      .verifyEmail(token)
      .then((user) => {
        if (!active) return;
        if (isAuthenticated && user) {
          updateUser(user);
        }
        setStatus('success');
        setMessage('Your email address has been verified successfully.');
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(
          extractErrorMessage(err, 'Verification link is invalid or has expired.')
        );
      });

    return () => {
      active = false;
    };
  }, [token, isAuthenticated, updateUser]);

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs text-center">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600 mb-3" />
            <h1 className="text-lg font-semibold text-slate-900">Verifying email...</h1>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="mx-auto h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Email verified</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {isAuthenticated ? 'Go to dashboard' : 'Sign in'}
            </Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="mx-auto h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Verification failed</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link
              to={isAuthenticated ? '/profile' : '/login'}
              className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {isAuthenticated ? 'Back to profile' : 'Back to sign in'}
            </Link>
          </>
        )}
      </div>
    </div>
  );
};
