import { useEffect, useState } from 'react';
import {
  MapPin,
  Building2,
  Calendar,
  User,
  MessageSquare,
  Star,
  Image as ImageIcon,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  CopyCheck,
  Sparkles,
  CheckCircle2,
  Droplets,
} from 'lucide-react';
import Modal from '../common/Modal';
import { PriorityBadge, StatusBadge } from '../common/StatusBadge';
import StatusTracker from './StatusTracker';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  DEFAULT_WATER_CATEGORY_MAP,
  formatDateTime,
} from '../../utils/formatters';
import { categoryApi, complaintApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ComplaintDetailModal({
  open,
  onClose,
  complaint,
  role = 'student',
  departments = [],
  staffList = [],
  onUpdated,
  onDeleted,
  onOpenFeedback,
}) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [remark, setRemark] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [assignedDepartment, setAssignedDepartment] = useState('');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [priority, setPriority] = useState('');
  const [quickRemark, setQuickRemark] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [verifiedCategory, setVerifiedCategory] = useState('');
  const [verifiedSubcategory, setVerifiedSubcategory] = useState('');
  const [verifiedPriority, setVerifiedPriority] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [categoryMap, setCategoryMap] = useState(DEFAULT_WATER_CATEGORY_MAP);

  useEffect(() => {
    if (open && isAdmin) {
      categoryApi
        .getActive()
        .then((d) => {
          const list = d.categories || [];
          if (list.length > 0) {
            const nextMap = {};
            list.forEach((c) => {
              nextMap[c.name] = (c.subcategories || []).map((s) => s.name);
            });
            setCategoryMap(nextMap);
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, role]);

  useEffect(() => {
    if (complaint) {
      setStatus(complaint.status || 'Submitted');
      setPriority(complaint.priority || 'Medium');
      setAssignedDepartment(
        complaint.assignedDepartment?._id || complaint.assignedDepartment || ''
      );
      setAssignedStaff(complaint.assignedStaff?._id || complaint.assignedStaff || '');
      setRejectionReason(complaint.rejectionReason || '');
      setRemark('');
      setQuickRemark('');
      setVerifiedCategory(
        complaint.adminVerification?.verifiedCategory ||
          complaint.category ||
          COMPLAINT_CATEGORIES[0]
      );
      setVerifiedSubcategory(
        complaint.adminVerification?.verifiedSubcategory || complaint.subcategory || ''
      );
      setVerifiedPriority(
        complaint.adminVerification?.verifiedPriority || complaint.priority || 'Medium'
      );
      setVerificationNote(complaint.adminVerification?.verificationNote || '');
    }
  }, [complaint]);

  if (!complaint) return null;

  const canManageStatus = role === 'admin' || role === 'staff';
  const isAdmin = role === 'admin';
  const filteredStaff = staffList.filter(
    (s) =>
      !assignedDepartment ||
      (s.assignedDepartment?._id || s.assignedDepartment || s.department?._id || s.department) ===
        assignedDepartment
  );

  const handleVerifyAi = async () => {
    setSaving(true);
    try {
      const res = await complaintApi.verifyAi(complaint._id, {
        verifiedCategory,
        verifiedSubcategory,
        verifiedPriority,
        verificationNote: verificationNote.trim(),
        applyToComplaint: true,
      });
      toast.success(res.message || 'AI feedback saved.');
      if (onUpdated) onUpdated(res.complaint);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async () => {
    if (!assignedDepartment) {
      toast.error('Please select a department to assign.');
      return;
    }
    setSaving(true);
    try {
      const res = await complaintApi.assign(complaint._id, {
        departmentId: assignedDepartment,
        staffId: assignedStaff || null,
        priority,
        remark: remark.trim() || undefined,
      });
      toast.success('Complaint assigned successfully.');
      setRemark('');
      if (onUpdated) onUpdated(res.complaint);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (status === 'Rejected' && !rejectionReason.trim()) {
      toast.error('Please provide a reason for rejecting this complaint.');
      return;
    }
    setSaving(true);
    try {
      const res = await complaintApi.updateStatus(complaint._id, {
        status,
        remark: remark.trim() || undefined,
        rejectionReason: status === 'Rejected' ? rejectionReason.trim() : undefined,
      });
      toast.success(`Status updated to ${status}.`);
      setRemark('');
      if (onUpdated) onUpdated(res.complaint);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddRemark = async (e) => {
    e.preventDefault();
    if (!quickRemark.trim()) return;
    setSaving(true);
    try {
      const res = await complaintApi.addRemark(complaint._id, { message: quickRemark.trim() });
      toast.success('Remark added and student notified.');
      setQuickRemark('');
      if (onUpdated) onUpdated(res.complaint);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteComplaint = async () => {
    setSaving(true);
    try {
      const res = await complaintApi.remove(
        complaint._id,
        deleteReason.trim() || 'Deleted from complaint details view'
      );
      toast.success(res.message);
      setConfirmDelete(false);
      setDeleteReason('');
      if (onDeleted) onDeleted(complaint._id);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={complaint.title}
      subtitle={`Complaint ID: ${complaint.complaintId} • Submitted ${formatDateTime(complaint.createdAt)}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Badges & Meta */}
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
          <span className="inline-flex items-center rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-800 border border-navy-100">
            {complaint.category}
          </span>
          {complaint.isAnonymous && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <ShieldAlert className="h-3.5 w-3.5" />
              Anonymous Submission
            </span>
          )}
          {(complaint.supportingCount || 1) > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-semibold text-teal-800">
              <Users className="h-3.5 w-3.5" />
              {complaint.supportingCount} Supporting Reports
            </span>
          )}
          {complaint.duplicateStatus === 'flagged' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <CopyCheck className="h-3.5 w-3.5" />
              Flagged Duplicate
            </span>
          )}
          {complaint.duplicateStatus === 'merged' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-1 text-xs font-semibold text-teal-800">
              <CopyCheck className="h-3.5 w-3.5" />
              Merged Duplicate
            </span>
          )}
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
          <div className="flex items-start gap-2.5">
            <Droplets className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Water Issue Category &amp; Subcategory</p>
              <p className="font-semibold text-navy-900">
                {complaint.category}
                {complaint.subcategory ? ` → ${complaint.subcategory}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Building, Floor &amp; Water Station</p>
              <p className="font-semibold text-navy-900">
                {[complaint.building, complaint.floor, complaint.location]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
              {(complaint.waterStationCode || complaint.waterStation?.stationId) && (
                <p className="text-xs font-mono text-teal-700">
                  Station: {complaint.waterStationCode || complaint.waterStation?.stationId}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Building2 className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Assigned Department</p>
              <p className="font-semibold text-navy-900">
                {complaint.assignedDepartment?.name || complaint.departmentName || 'Unassigned'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <User className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Submitted By</p>
              <p className="font-semibold text-navy-900">
                {complaint.isAnonymous && role !== 'student'
                  ? 'Anonymous Student'
                  : complaint.student?.fullName
                    ? `${complaint.student.fullName} (${complaint.student.studentId || 'Student'})`
                    : 'Student'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="h-4 w-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-slate-500">Assigned Staff</p>
              <p className="font-semibold text-navy-900">
                {complaint.assignedStaff?.fullName || 'Pending Staff Assignment'}
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Complaint Description
          </h4>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line rounded-xl border border-slate-200 bg-white p-4">
            {complaint.description}
          </p>
        </div>

        {/* AI Analysis Snapshot (for Admin & Staff review) */}
        {canManageStatus && complaint.aiAnalysis && complaint.aiAnalysis.modelStatus !== 'not_run' && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" /> AI Classification &amp; Priority Analysis
              </h4>
              {complaint.adminVerification?.verifiedAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Admin Verified
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  {complaint.aiAnalysis.modelStatus === 'ai_service'
                    ? 'AI Model Output'
                    : 'AI Fallback'}
                </span>
              )}
            </div>

            {complaint.aiAnalysis.safetyNotice && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <span>{complaint.aiAnalysis.safetyNotice}</span>
              </div>
            )}

            {complaint.aiAnalysis.modelStatus === 'fallback_unavailable' ? (
              <p className="text-xs text-amber-800">
                {complaint.aiAnalysis.limitationNote ||
                  'AI service was offline during submission; manual/fallback values were saved.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-semibold">AI Category &amp; Subcategory</span>
                    <span className="font-bold text-teal-700">
                      {Math.round((complaint.aiAnalysis.categoryConfidence || 0) * 100)}%
                    </span>
                  </div>
                  <p className="font-bold text-navy-900">
                    {complaint.aiAnalysis.predictedCategory || '—'}
                    {complaint.aiAnalysis.predictedSubcategory
                      ? ` → ${complaint.aiAnalysis.predictedSubcategory}`
                      : ''}
                  </p>
                  {complaint.aiAnalysis.categoryExplanation && (
                    <p className="text-slate-600">{complaint.aiAnalysis.categoryExplanation}</p>
                  )}
                </div>
                <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-semibold">AI Priority</span>
                    <span className="font-bold text-navy-900">
                      {Math.round((complaint.aiAnalysis.priorityConfidence || 0) * 100)}%
                    </span>
                  </div>
                  <p className="font-bold text-navy-900">
                    {complaint.aiAnalysis.predictedPriority || '—'}
                  </p>
                  {complaint.aiAnalysis.priorityExplanation && (
                    <p className="text-slate-600">{complaint.aiAnalysis.priorityExplanation}</p>
                  )}
                </div>
              </div>
            )}

            {complaint.adminVerification?.verifiedAt && (
              <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                Verified by {complaint.adminVerification.verifiedByName}:{' '}
                <span className="font-semibold">
                  {complaint.adminVerification.verifiedCategory}
                  {complaint.adminVerification.verifiedSubcategory
                    ? ` → ${complaint.adminVerification.verifiedSubcategory}`
                    : ''}{' '}
                  / {complaint.adminVerification.verifiedPriority}
                </span>
                {(complaint.adminVerification.categoryCorrected ||
                  complaint.adminVerification.subcategoryCorrected ||
                  complaint.adminVerification.priorityCorrected) &&
                  ' (Admin corrected AI suggestion for training feedback)'}
              </p>
            )}
          </div>
        )}

        {/* Evidence Image */}
        {complaint.evidenceImage && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" /> Uploaded Evidence
            </h4>
            <a
              href={complaint.evidenceImage}
              target="_blank"
              rel="noreferrer"
              className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-50 hover:opacity-95 transition-opacity"
            >
              <img
                src={complaint.evidenceImage}
                alt="Complaint evidence"
                className="max-h-64 w-full object-contain bg-slate-100"
              />
            </a>
          </div>
        )}

        {/* Progress Tracker */}
        <StatusTracker
          currentStatus={complaint.status}
          statusHistory={complaint.statusHistory}
          rejectionReason={complaint.rejectionReason}
        />

        {/* Administrative Remarks */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" /> Administrative Remarks
          </h4>
          {!complaint.remarks || complaint.remarks.length === 0 ? (
            <p className="text-sm text-slate-500 italic">No remarks added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {complaint.remarks.map((r, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">
                      {r.authorName || 'Administration'} ({r.authorRole || 'staff'})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(r.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Student Feedback Section */}
        {complaint.status === 'Resolved' && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
            {complaint.feedback ? (
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-navy-900">Student Feedback</h4>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= complaint.feedback.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {complaint.feedback.comment && (
                  <p className="mt-1.5 text-sm text-slate-700">{complaint.feedback.comment}</p>
                )}
              </div>
            ) : role === 'student' && onOpenFeedback ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-navy-900">Issue Resolved!</p>
                  <p className="text-xs text-slate-600">
                    Share a 1–5 star rating to help us improve campus services.
                  </p>
                </div>
                <button
                  onClick={() => onOpenFeedback(complaint)}
                  className="btn-primary text-xs py-2"
                >
                  <Star className="h-4 w-4" /> Leave Feedback
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-600">Awaiting student resolution feedback.</p>
            )}
          </div>
        )}

        {/* Admin / Staff Management Controls */}
        {canManageStatus && (
          <div className="border-t border-slate-200 pt-5 space-y-5">
            {isAdmin && departments.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <h4 className="text-sm font-bold text-navy-900">Assign Department & Staff</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="label-text">Department</label>
                    <select
                      className="input-field"
                      value={assignedDepartment}
                      onChange={(e) => {
                        setAssignedDepartment(e.target.value);
                        setAssignedStaff('');
                      }}
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Staff Member (Optional)</label>
                    <select
                      className="input-field"
                      value={assignedStaff}
                      onChange={(e) => setAssignedStaff(e.target.value)}
                    >
                      <option value="">Any department staff</option>
                      {filteredStaff.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Priority</label>
                    <select
                      className="input-field"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                    >
                      {COMPLAINT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAssign}
                    className="btn-navy text-xs py-2"
                  >
                    Save Assignment
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={handleUpdateStatus}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <h4 className="text-sm font-bold text-navy-900">Update Complaint Status</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">New Status</label>
                  <select
                    className="input-field"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {COMPLAINT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">Status Remark (Optional)</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g., Technician dispatched to Block B"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                  />
                </div>
              </div>
              {status === 'Rejected' && (
                <div>
                  <label className="label-text">Rejection Reason *</label>
                  <textarea
                    rows={2}
                    required
                    className="input-field"
                    placeholder="Explain clearly why this complaint is being rejected..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                  />
                </div>
              )}
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary text-xs py-2">
                  {saving ? 'Updating...' : 'Update Status'}
                </button>
              </div>
            </form>

            <form onSubmit={handleAddRemark} className="flex gap-2">
              <input
                type="text"
                className="input-field flex-1"
                placeholder="Add a quick remark or follow-up note..."
                value={quickRemark}
                onChange={(e) => setQuickRemark(e.target.value)}
              />
              <button
                type="submit"
                disabled={saving || !quickRemark.trim()}
                className="btn-secondary shrink-0"
              >
                <Send className="h-4 w-4" /> Send Remark
              </button>
            </form>

            {/* Admin AI Prediction Review & Labelled Feedback (Module 6) */}
            {isAdmin && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-teal-600" />
                    Verify or Correct AI Predictions
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Confirm the true category and priority. Verified corrections are stored as
                    labelled feedback for future AI retraining (unverified student entries are never
                    used for retraining).
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="label-text">Final Verified Category</label>
                    <select
                      className="input-field bg-white"
                      value={verifiedCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        setVerifiedCategory(nextCat);
                        const subs = categoryMap[nextCat] || [];
                        setVerifiedSubcategory(subs[0] || '');
                      }}
                    >
                      {Object.keys(categoryMap).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Final Verified Subcategory</label>
                    <select
                      className="input-field bg-white"
                      value={verifiedSubcategory}
                      onChange={(e) => setVerifiedSubcategory(e.target.value)}
                    >
                      <option value="">-- Optional --</option>
                      {(categoryMap[verifiedCategory] || []).map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Final Verified Priority</label>
                    <select
                      className="input-field bg-white"
                      value={verifiedPriority}
                      onChange={(e) => setVerifiedPriority(e.target.value)}
                    >
                      {COMPLAINT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    className="input-field bg-white flex-1"
                    placeholder="Optional admin verification note..."
                    value={verificationNote}
                    onChange={(e) => setVerificationNote(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleVerifyAi}
                    className="btn-primary text-xs py-2 shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {complaint.adminVerification?.verifiedAt
                      ? 'Update Verified Labels'
                      : 'Verify & Save Feedback'}
                  </button>
                </div>
              </div>
            )}

            {isAdmin && (
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                {!confirmDelete ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-red-900">Delete Complaint</p>
                      <p className="text-xs text-red-700">
                        Permanently remove invalid or spam complaints (logged in Admin Audit Log).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Complaint
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-red-900">
                      Confirm permanent deletion of {complaint.complaintId}:
                    </p>
                    <input
                      type="text"
                      className="input-field bg-white"
                      placeholder="Reason for deletion (recorded in audit log)..."
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeleteReason('');
                        }}
                        className="btn-secondary text-xs py-1.5"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleDeleteComplaint}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {saving ? 'Deleting...' : 'Confirm Permanent Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
