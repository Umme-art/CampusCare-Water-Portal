export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'navy',
  onClick,
}) {
  const accents = {
    navy: 'bg-navy-50 text-navy-800 border-navy-100',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    sky: 'bg-sky-50 text-sky-700 border-sky-100',
    red: 'bg-red-50 text-red-700 border-red-100',
  };

  return (
    <div
      onClick={onClick}
      className={`card p-5 flex items-start justify-between gap-4 ${
        onClick ? 'cursor-pointer card-hover' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="mt-2 text-2xl sm:text-3xl font-display font-bold text-navy-900 tabular-nums">
          {value}
        </p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div
          className={`h-11 w-11 shrink-0 rounded-xl border flex items-center justify-center ${
            accents[accent] || accents.navy
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
