export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.05)]"
        >
          <div className="aspect-square w-full animate-pulse bg-[#ECFDF5]" />
          <div className="space-y-2.5 p-3.5">
            <div className="h-3 w-16 animate-pulse rounded-full bg-[#ECFDF5]" />
            <div className="h-3.5 w-full animate-pulse rounded-full bg-slate-100" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-slate-100" />
            <div className="pt-1 h-4 w-1/2 animate-pulse rounded-full bg-[#ECFDF5]" />
            <div className="flex gap-1.5 pt-1">
              <div className="h-5 w-12 animate-pulse rounded-full bg-slate-100" />
              <div className="h-5 w-16 animate-pulse rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
      <div className="bg-[#ECFDF5] px-5 py-3.5">
        <div className="h-4 w-48 animate-pulse rounded-full bg-emerald-200/70" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-4 px-5 py-4"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, c) => (
              <div key={c} className="h-4 animate-pulse rounded-full bg-slate-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${count >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-[0_2px_16px_rgba(15,23,42,0.05)]"
        >
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[#ECFDF5]" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-20 animate-pulse rounded-full bg-slate-100" />
            <div className="h-6 w-24 animate-pulse rounded-full bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
