export const SkeletonLoader = ({ rows = 5 }) => (
  <div className="space-y-3 animate-pulse" aria-label="Loading content">
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="h-12 w-full rounded-lg bg-slate-100 border border-slate-200/60"
      />
    ))}
  </div>
);

export const CardSkeletonGrid = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="h-28 rounded-xl bg-white border border-slate-200 p-5"
      >
        <div className="h-3.5 w-24 rounded bg-slate-200 mb-4" />
        <div className="h-7 w-16 rounded bg-slate-200" />
      </div>
    ))}
  </div>
);
