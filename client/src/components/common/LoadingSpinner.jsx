export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-teal-600" />
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 p-5">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="mt-4 h-7 w-16 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-72 rounded-2xl bg-white border border-slate-200" />
        <div className="h-72 rounded-2xl bg-white border border-slate-200" />
      </div>
    </div>
  );
}
