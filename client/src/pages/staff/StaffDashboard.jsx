import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Clock, Wrench, CheckCircle2, ArrowRight } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { DashboardSkeleton } from '../../components/common/LoadingSpinner';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import { complaintApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';

export default function StaffDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await complaintApi.getAll();
      setComplaints(data.complaints || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const total = complaints.length;
  const pending = complaints.filter((c) =>
    ['Submitted', 'Under Review'].includes(c.status)
  ).length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;

  return (
    <DashboardLayout
      title="Department Staff Portal"
      subtitle={`Handling tickets for ${user?.departmentName || user?.department || 'your department'}`}
      actions={
        <Link to="/staff/complaints" className="btn-primary text-xs sm:text-sm">
          Manage Queue <ArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Department Queue
              </p>
              <h2 className="mt-1 text-xl font-display font-bold">
                Welcome, {user?.fullName}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                You only see complaints assigned to your department. Update progress, post field
                remarks, and mark resolved tickets.
              </p>
            </div>
            <Link to="/staff/complaints" className="btn-primary shrink-0">
              View All Assigned ({total})
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Assigned Tickets"
              value={total}
              subtitle="Department total"
              icon={ClipboardList}
              accent="navy"
            />
            <StatCard
              title="Awaiting Action"
              value={pending}
              subtitle="Submitted & Under Review"
              icon={Clock}
              accent="amber"
            />
            <StatCard
              title="In Progress"
              value={inProgress}
              subtitle="Work underway"
              icon={Wrench}
              accent="sky"
            />
            <StatCard
              title="Resolved"
              value={resolved}
              subtitle="Completed by department"
              icon={CheckCircle2}
              accent="teal"
            />
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-display font-bold text-navy-900">
                  Recent Department Complaints
                </h3>
                <p className="text-xs text-slate-500">
                  Click any ticket to update status or add remarks
                </p>
              </div>
              <Link
                to="/staff/complaints"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                Full Queue →
              </Link>
            </div>

            {complaints.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No complaints assigned yet"
                  description="Your department queue is currently clear."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">ID</th>
                      <th className="px-5 py-3">Complaint</th>
                      <th className="px-5 py-3">Location</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {complaints.slice(0, 8).map((c) => (
                      <tr
                        key={c._id}
                        onClick={() => setSelected(c)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-navy-800">
                          {c.complaintId}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-navy-900 line-clamp-1">{c.title}</p>
                          <p className="text-xs text-slate-500">{c.category}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">{c.location}</td>
                        <td className="px-5 py-3.5">
                          <PriorityBadge priority={c.priority} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDate(c.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ComplaintDetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        complaint={selected}
        role="staff"
        onUpdated={(updated) => {
          setSelected(updated);
          loadData();
        }}
      />
    </DashboardLayout>
  );
}
