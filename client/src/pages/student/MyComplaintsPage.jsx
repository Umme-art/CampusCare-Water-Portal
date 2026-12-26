import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, FilePlus2, Star, Eye, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import FeedbackModal from '../../components/complaints/FeedbackModal';
import { complaintApi } from '../../services/api';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, formatDate } from '../../utils/formatters';

export default function MyComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [feedbackTarget, setFeedbackTarget] = useState(null);

  const loadComplaints = async () => {
    setLoading(true);
    try {
      const data = await complaintApi.getMine({
        search: search || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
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
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    const onFocus = () => loadComplaints();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadComplaints();
  };

  return (
    <DashboardLayout
      title="My Complaints"
      subtitle="View, filter, and manage all complaints you have submitted"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={loadComplaints}
            className="btn-secondary text-xs sm:text-sm"
            title="Refresh my complaints"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link to="/student/submit" className="btn-primary text-xs sm:text-sm">
            <FilePlus2 className="h-4 w-4" /> New Complaint
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Filters */}
        <div className="card p-4">
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center"
          >
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="input-field pl-10"
                placeholder="Search by Complaint ID or title..."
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
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </form>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title="No matching complaints"
            description="No complaints match your current filter criteria, or you haven't submitted any yet."
            action={
              <Link to="/student/submit" className="btn-primary">
                <FilePlus2 className="h-4 w-4" /> Submit Complaint
              </Link>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Complaint ID</th>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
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
                        <p className="text-xs text-slate-500">
                          {c.category} • {c.location}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-700">
                        {c.assignedDepartment?.name || 'Pending'}
                      </td>
                      <td className="px-5 py-4">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap space-x-2">
                        {c.status === 'Resolved' && !c.feedback && (
                          <button
                            onClick={() => setFeedbackTarget(c)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                          >
                            <Star className="h-3.5 w-3.5" /> Rate
                          </button>
                        )}
                        <button
                          onClick={() => setSelected(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Details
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
        role="student"
        onOpenFeedback={(c) => {
          setSelected(null);
          setFeedbackTarget(c);
        }}
      />

      <FeedbackModal
        open={Boolean(feedbackTarget)}
        onClose={() => setFeedbackTarget(null)}
        complaint={feedbackTarget}
        onSubmitted={() => loadComplaints()}
      />
    </DashboardLayout>
  );
}
