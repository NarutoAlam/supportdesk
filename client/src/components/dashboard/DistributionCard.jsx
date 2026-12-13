export const DistributionCard = ({ title, items, total }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
    <h3 className="text-sm font-semibold text-slate-900 mb-4">{title}</h3>
    <div className="space-y-3.5">
      {items.map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="text-slate-500 tabular-nums">
                {item.count} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${item.barClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
