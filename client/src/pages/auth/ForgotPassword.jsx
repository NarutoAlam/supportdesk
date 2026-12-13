import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ForgotPassword = () => (
  <div className="min-h-screen flex flex-col justify-center bg-slate-50 px-4 py-12">
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs text-center">
      <div className="mx-auto h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
        <ShieldAlert className="h-5 w-5" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">Password Recovery</h1>
      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
        Automated email-based password reset is not configured in this local
        assessment build because no external SMTP or paid email provider is
        connected.
      </p>
      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
        If you need access restored, please contact your SupportDesk
        administrator. This limitation is also documented in the project README.
      </p>
      <Link
        to="/login"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to sign in
      </Link>
    </div>
  </div>
);
