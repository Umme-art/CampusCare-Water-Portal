import { useEffect, useState } from 'react';
import {
  CopyCheck,
  GitMerge,
  CheckCircle2,
  Trash2,
  Eye,
  History,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import { adminApi, complaintApi, departmentApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';

export default function DuplicateComplaintsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('matches');
  const [statusFilter, setStatusFilter] = useState('flagged');
  const [duplicates, setDuplicates] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [mergeTarget, setMergeTarget] = useState(null);
  const [dismissTarget, setDismissTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dupRes, logRes, deptRes, staffRes] = await Promise.all([
        adminApi.getDuplicates(),
        adminApi.getAuditLogs(),
        departmentApi.getAll(),
        adminApi.getUsers({ role: 'staff' }),
      ]);
      setDuplicates(dupRes.duplicates || []);
      setAuditLogs(logRes.logs || []);
      setDepartments(deptRes.departments || []);
      setStaffList(staffRes.users || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMerge = async () => {
    if (!mergeTarget) return;
    setProcessing(true);
    try {
      const res = await adminApi.mergeDuplicate(mergeTarget._id, {
        originalId: mergeTarget.duplicateOf?._id,
      });
      toast.success(res.message);
      setMergeTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleDismiss = async () => {
    if (!dismissTarget) return;
    setProcessing(true);
    try {
      const res = await adminApi.dismissDuplicate(dismissTarget._id);
      toast.success(res.message);
      setDismissTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setProcessing(true);
    try {
      const res = await complaintApi.remove(
        deleteTarget._id,
        deleteReason.trim() || 'Deleted from Duplicate Review queue.'
      );
      toast.success(res.message);
      setDeleteTarget(null);
      setDeleteReason('');
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const filteredDuplicates =
    statusFilter === 'all'
      ? duplicates
      : duplicates.filter((d) => d.duplicateStatus === statusFilter);

  const flaggedCount = duplicates.filter((d) => d.duplicateStatus === 'flagged').length;

  return (
    <DashboardLayout
      title="Duplicate Complaints"
      subtitle="Review potential duplicate matches, merge supporting reports, or inspect admin audit logs"
    >
      <div className="space-y-5">
        {/* Top Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('matches')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'matches'
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CopyCheck className="h-4 w-4" />
              Duplicate Matches
              {flaggedCount > 0 && (
                <span className="rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {flaggedCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setTab('audit')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'audit'
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <History className="h-4 w-4" />
              Admin Audit Log ({auditLogs.length})
            </button>
          </div>

          {tab === 'matches' && (
            <div className="flex items-center gap-2">
              {['flagged', 'merged', 'dismissed', 'all'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-teal-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading duplicate review queue..." />
        ) : tab === 'matches' ? (
          filteredDuplicates.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={`No ${statusFilter === 'all' ? '' : statusFilter} duplicate complaints`}
              description="Potential duplicates flagged during submission will appear here for review."
            />
          ) : (
            <div className="space-y-4">
              {filteredDuplicates.map((dup) => (
                <div key={dup._id} className="card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          dup.duplicateStatus === 'flagged'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : dup.duplicateStatus === 'merged'
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {dup.duplicateStatus}
                      </span>
                      {dup.similarityScore > 0 && (
                        <span className="rounded-full bg-navy-50 border border-navy-100 px-2.5 py-0.5 text-xs font-semibold text-navy-800">
                          {Math.round(dup.similarityScore * 100)}% Text &amp; Location Similarity
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      Reported {formatDateTime(dup.createdAt)}
                    </span>
                  </div>

                  {/* Side-by-Side Comparison */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Original Complaint */}
                    <div className="rounded-xl border border-teal-200 bg-teal-50/30 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                          Original Complaint
                        </span>
                        {dup.duplicateOf && (
                          <span className="font-mono text-xs font-bold text-navy-900">
                            {dup.duplicateOf.complaintId}
                          </span>
                        )}
                      </div>
                      {dup.duplicateOf ? (
                        <>
                          <h4 className="font-display font-bold text-navy-900 text-sm">
                            {dup.duplicateOf.title}
                          </h4>
                          <p className="text-xs text-slate-600 line-clamp-2">
                            {dup.duplicateOf.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <StatusBadge status={dup.duplicateOf.status} />
                            <span className="text-xs text-slate-500">
                              {dup.duplicateOf.location}
                            </span>
                            <span className="text-xs font-semibold text-teal-700">
                              • {dup.duplicateOf.supportingCount || 1} report(s)
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          Original complaint reference cleared or dismissed.
                        </p>
                      )}
                    </div>

                    {/* Flagged Duplicate Complaint */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                          Duplicate Candidate
                        </span>
                        <span className="font-mono text-xs font-bold text-navy-900">
                          {dup.complaintId}
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-navy-900 text-sm">{dup.title}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">{dup.description}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <StatusBadge status={dup.status} />
                        <PriorityBadge priority={dup.priority} />
                        <span className="text-xs text-slate-500">
                          {dup.location} • By{' '}
                          {dup.isAnonymous ? 'Anonymous' : dup.student?.fullName || 'Student'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Admin Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      onClick={() => setSelectedComplaint(dup)}
                      className="btn-secondary text-xs py-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspect Full Details
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {dup.duplicateStatus === 'flagged' && dup.duplicateOf && (
                        <>
                          <button
                            onClick={() => setMergeTarget(dup)}
                            className="btn-primary text-xs py-1.5"
                          >
                            <GitMerge className="h-3.5 w-3.5" /> Merge into{' '}
                            {dup.duplicateOf.complaintId}
                          </button>
                          <button
                            onClick={() => setDismissTarget(dup)}
                            className="btn-secondary text-xs py-1.5"
                          >
                            Dismiss Flag
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setDeleteTarget(dup)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : auditLogs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No audit activity recorded yet"
            description="Complaint deletions, duplicate merges, and dismissals performed by administrators will be logged here."
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Action</th>
                    <th className="px-5 py-3.5">Complaint</th>
                    <th className="px-5 py-3.5">Administrator</th>
                    <th className="px-5 py-3.5">Details</th>
                    <th className="px-5 py-3.5">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            log.action === 'DELETE_COMPLAINT'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : log.action === 'MERGE_DUPLICATE'
                                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {log.action.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-xs font-bold text-navy-900">
                          {log.targetComplaintId}
                          {log.relatedComplaintId && (
                            <span className="inline-flex items-center gap-1 ml-1 text-teal-700">
                              <ArrowRight className="h-3 w-3" /> {log.relatedComplaintId}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-1">{log.targetTitle}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-semibold text-navy-900">{log.performedByName}</p>
                        <p className="text-slate-400">{log.performedByEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs">
                        {log.details}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Merge Confirmation Modal */}
      <Modal
        open={Boolean(mergeTarget)}
        onClose={() => setMergeTarget(null)}
        title="Merge Duplicate Complaint"
        subtitle="Preserves complaint history and adds supporting report to the original complaint"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Merge <span className="font-bold">{mergeTarget?.complaintId}</span> into original
            complaint{' '}
            <span className="font-bold text-teal-700">
              {mergeTarget?.duplicateOf?.complaintId}
            </span>
            ? Both complaint histories will be preserved and the student will be notified.
          </p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setMergeTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleMerge} disabled={processing} className="btn-primary">
              <GitMerge className="h-4 w-4" />
              {processing ? 'Merging...' : 'Confirm Merge'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Dismiss Confirmation Modal */}
      <Modal
        open={Boolean(dismissTarget)}
        onClose={() => setDismissTarget(null)}
        title="Dismiss Duplicate Flag"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Confirm that <span className="font-bold">{dismissTarget?.complaintId}</span> is a
            genuinely separate issue and should be tracked independently?
          </p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setDismissTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleDismiss} disabled={processing} className="btn-navy">
              {processing ? 'Updating...' : 'Dismiss Duplicate Flag'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteReason('');
        }}
        title="Delete Complaint Permanently"
        subtitle={deleteTarget ? `${deleteTarget.complaintId} — ${deleteTarget.title}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDelete} className="space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>
              This action permanently deletes the complaint from MongoDB and records the deletion in
              the Admin Audit Log.
            </span>
          </div>
          <div>
            <label className="label-text">Deletion Reason (Recorded in Audit Log)</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g., Spam / Invalid test submission"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteReason('');
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" />
              {processing ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </form>
      </Modal>

      <ComplaintDetailModal
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        complaint={selectedComplaint}
        role="admin"
        departments={departments}
        staffList={staffList}
        onUpdated={(updated) => {
          setSelectedComplaint(updated);
          loadData();
        }}
        onDeleted={() => {
          setSelectedComplaint(null);
          loadData();
        }}
      />
    </DashboardLayout>
  );
}
