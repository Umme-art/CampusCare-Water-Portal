import { Check, Clock, Eye, Wrench, CheckCircle2, XCircle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';

const STEPS = [
  { key: 'Submitted', label: 'Submitted', icon: Clock },
  { key: 'Under Review', label: 'Under Review', icon: Eye },
  { key: 'In Progress', label: 'In Progress', icon: Wrench },
  { key: 'Resolved', label: 'Resolved', icon: CheckCircle2 },
];

export default function StatusTracker({ currentStatus, statusHistory = [], rejectionReason }) {
  const isRejected = currentStatus === 'Rejected';
  const activeIdx = STEPS.findIndex((s) => s.key === currentStatus);

  const getStepTimestamp = (stepKey) => {
    const entry = [...statusHistory].reverse().find((h) => h.status === stepKey);
    return entry ? formatDateTime(entry.updatedAt || entry.timestamp) : null;
  };

  return (
    <div className="space-y-5">
      {isRejected ? (
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 flex items-start gap-3">
          <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-red-900">Complaint Rejected</p>
            <p className="mt-1 text-sm text-red-700">
              {rejectionReason || 'This complaint was marked invalid or out of scope by administration.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 relative">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isCompleted = activeIdx > idx || currentStatus === 'Resolved';
              const isCurrent = activeIdx === idx && currentStatus !== 'Resolved';
              const ts = getStepTimestamp(step.key);

              return (
                <div key={step.key} className="relative flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2">
                  {/* Connector line on desktop */}
                  {idx < STEPS.length - 1 && (
                    <div
                      className={`hidden sm:block absolute top-5 left-[55%] w-[90%] h-0.5 ${
                        activeIdx > idx ? 'bg-teal-500' : 'bg-slate-200'
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                      isCompleted
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : isCurrent
                          ? 'border-navy-900 bg-navy-900 text-white ring-4 ring-navy-100'
                          : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold ${
                        isCompleted || isCurrent ? 'text-navy-900' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ts || (isCompleted || isCurrent ? 'Updated' : 'Pending')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Status History */}
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Status History & Audit Timeline
        </h4>
        {statusHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No history entries recorded yet.</p>
        ) : (
          <div className="space-y-3 border-l-2 border-slate-200 ml-2.5 pl-4">
            {[...statusHistory].reverse().map((item, idx) => (
              <div key={idx} className="relative">
                <span
                  className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                    item.status === 'Resolved'
                      ? 'bg-teal-600'
                      : item.status === 'Rejected'
                        ? 'bg-red-500'
                        : 'bg-navy-700'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy-900">{item.status}</span>
                  <span className="text-xs text-slate-500">
                    {formatDateTime(item.updatedAt || item.timestamp)}
                  </span>
                </div>
                {item.note && <p className="mt-0.5 text-xs text-slate-600">{item.note}</p>}
                {item.updatedByName && (
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Updated by {item.updatedByName}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
