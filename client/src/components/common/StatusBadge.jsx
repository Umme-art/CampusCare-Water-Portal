import {
  Clock,
  Eye,
  Wrench,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowUp,
  Minus,
  Flame,
} from 'lucide-react';

const STATUS_CONFIG = {
  Submitted: {
    bg: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    icon: Clock,
  },
  'Under Review': {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    icon: Eye,
  },
  'In Progress': {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
    icon: Wrench,
  },
  Resolved: {
    bg: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600',
    icon: CheckCircle2,
  },
  Rejected: {
    bg: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
    icon: XCircle,
  },
};

const PRIORITY_CONFIG = {
  Low: {
    bg: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Minus,
  },
  Medium: {
    bg: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: ArrowUp,
  },
  High: {
    bg: 'bg-orange-50 text-orange-700 border-orange-200',
    icon: AlertTriangle,
  },
  Urgent: {
    bg: 'bg-red-50 text-red-700 border-red-200',
    icon: Flame,
  },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Submitted;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${cfg.bg}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.Medium;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.bg}`}
    >
      <Icon className="h-3 w-3" />
      {priority}
    </span>
  );
}
