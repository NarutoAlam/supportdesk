export const StatCard = ({ title, value, icon: Icon, tone = 'slate', subtitle }) => {
  const tones = {
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-500">{title}</span>
        {Icon && (
          <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${tones[tone] || tones.slate}`}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
      <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        {value ?? 0}
      </div>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
};
