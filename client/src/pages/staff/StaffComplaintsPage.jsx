import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import { complaintApi } from '../../services/api';
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES, formatDate } from '../../utils/formatters';

export default function StaffComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [selected, setSelected] = useState(null);

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const data = await complaintApi.getAll({
        search: search || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setComplaints(data.complaints || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
  }, [statusFilter, priorityFilter]);

  return (
    <DashboardLayout
      title="Assigned Complaints"
      subtitle="Inspect details, update status, and resolve complaints assigned to your department"
    >
      <div className="space-y-5">
        <div className="card p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadComplaints();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="input-field pl-10"
                placeholder="Search ID, title, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className="input-field"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="">All Priorities</option>
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </form>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading assigned complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="No assigned complaints match filters"
            description="Adjust your search or filters to view department complaints."
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">ID</th>
                    <th className="px-5 py-3.5">Title &amp; Category</th>
                    <th className="px-5 py-3.5">Location</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 font-mono text-xs font-bold text-navy-800 whitespace-nowrap">
                        {c.complaintId}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-navy-900">{c.title}</p>
                        <p className="text-xs text-slate-500">{c.category}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">{c.location}</td>
                      <td className="px-5 py-4">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelected(c)}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ComplaintDetailModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        complaint={selected}
        role="staff"
        onUpdated={(updated) => {
          setSelected(updated);
          loadComplaints();
        }}
      />
    </DashboardLayout>
  );
}
