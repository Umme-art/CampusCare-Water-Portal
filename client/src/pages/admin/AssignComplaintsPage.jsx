import { useEffect, useState } from 'react';
import { UserCheck, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { adminApi, complaintApi, departmentApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { COMPLAINT_PRIORITIES, formatDate } from '../../utils/formatters';

export default function AssignComplaintsPage() {
  const toast = useToast();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const [compRes, deptRes, staffRes] = await Promise.all([
        complaintApi.getAll(),
        departmentApi.getAll(),
        adminApi.getUsers({ role: 'staff' }),
      ]);
      const pendingList = (compRes.complaints || []).filter((c) =>
        ['Submitted', 'Under Review'].includes(c.status)
      );
      setComplaints(pendingList);
      setDepartments(deptRes.departments || []);
      setStaffList(staffRes.users || []);

      const init = {};
      pendingList.forEach((c) => {
        init[c._id] = {
          departmentId: c.assignedDepartment?._id || deptRes.departments?.[0]?._id || '',
          staffId: c.assignedStaff?._id || '',
          priority: c.priority || 'Medium',
          remark: '',
        };
      });
      setDrafts(init);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const updateDraft = (id, key, val) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [key]: val,
        ...(key === 'departmentId' ? { staffId: '' } : {}),
      },
    }));
  };

  const handleAssign = async (complaint) => {
    const draft = drafts[complaint._id];
    if (!draft?.departmentId) {
      toast.error('Please select a target department.');
      return;
    }
    setAssigningId(complaint._id);
    try {
      await complaintApi.assign(complaint._id, {
        departmentId: draft.departmentId,
        staffId: draft.staffId || null,
        priority: draft.priority,
        remark: draft.remark.trim() || 'Assigned to department for resolution.',
      });
      toast.success(`${complaint.complaintId} assigned successfully!`);
      loadQueue();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <DashboardLayout
      title="Assign Complaints"
      subtitle="Review newly submitted complaints and route them to department staff"
    >
      {loading ? (
        <LoadingSpinner label="Loading assignment queue..." />
      ) : complaints.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All pending complaints are assigned!"
          description="There are no Submitted or Under Review complaints waiting in the queue."
        />
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => {
            const draft = drafts[c._id] || {};
            const deptStaff = staffList.filter(
              (s) =>
                !draft.departmentId ||
                (s.assignedDepartment?._id || s.assignedDepartment) === draft.departmentId
            );

            return (
              <div key={c._id} className="card p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="rounded bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {c.complaintId}
                      </span>
                      <StatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                      <span className="text-xs text-slate-500">
                        {c.category} • {c.location}
                      </span>
                    </div>
                    <h3 className="text-base font-display font-bold text-navy-900">{c.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 line-clamp-2">{c.description}</p>
                  </div>
                  <div className="text-xs text-slate-500 shrink-0 text-left lg:text-right">
                    <p>Submitted {formatDate(c.createdAt)}</p>
                    <p className="font-medium text-navy-800 mt-0.5">
                      By: {c.isAnonymous ? 'Anonymous' : c.student?.fullName}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100 items-end">
                  <div>
                    <label className="label-text">Department</label>
                    <select
                      className="input-field"
                      value={draft.departmentId || ''}
                      onChange={(e) => updateDraft(c._id, 'departmentId', e.target.value)}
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
                    <label className="label-text">Staff Member</label>
                    <select
                      className="input-field"
                      value={draft.staffId || ''}
                      onChange={(e) => updateDraft(c._id, 'staffId', e.target.value)}
                    >
                      <option value="">Any department staff</option>
                      {deptStaff.map((s) => (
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
                      value={draft.priority || 'Medium'}
                      onChange={(e) => updateDraft(c._id, 'priority', e.target.value)}
                    >
                      {COMPLAINT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label-text">Assignment Note</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Optional instruction..."
                      value={draft.remark || ''}
                      onChange={(e) => updateDraft(c._id, 'remark', e.target.value)}
                    />
                  </div>

                  <button
                    onClick={() => handleAssign(c)}
                    disabled={assigningId === c._id}
                    className="btn-primary w-full"
                  >
                    <UserCheck className="h-4 w-4" />
                    {assigningId === c._id ? 'Assigning...' : 'Assign Now'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
