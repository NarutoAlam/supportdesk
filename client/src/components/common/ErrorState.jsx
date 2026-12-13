import { AlertTriangle, RotateCw } from 'lucide-react';

export const ErrorState = ({
  title = 'Something went wrong',
  message = 'Unable to load this content right now.',
  onRetry = null,
}) => (
  <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
    <div className="mx-auto h-10 w-10 rounded-full bg-rose-100 flex items-center justify-center mb-3">
      <AlertTriangle className="h-5 w-5 text-rose-600" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 text-sm text-slate-600">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors"
      >
        <RotateCw className="h-3.5 w-3.5" />
        Try again
      </button>
    )}
  </div>
);
