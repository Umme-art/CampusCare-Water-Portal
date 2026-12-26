import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Building2,
  MapPin,
  Calendar,
  MessageSquare,
  Star,
  AlertCircle,
  SearchCheck,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import DashboardLayout from '../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../components/common/StatusBadge';
import StatusTracker from '../components/complaints/StatusTracker';
import FeedbackModal from '../components/complaints/FeedbackModal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { complaintApi } from '../services/api';
import { formatDateTime } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

export default function TrackComplaintPage({ embedded = false }) {
  const { studentUser: user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [queryId, setQueryId] = useState(initialId);
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [myRecent, setMyRecent] = useState([]);

  const fetchComplaint = async (idToFetch) => {
    const clean = idToFetch.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await complaintApi.track(clean);
      setComplaint(data.complaint);
    } catch (err) {
      setComplaint(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      fetchComplaint(initialId);
    }
  }, [initialId]);

  useEffect(() => {
    if (user?.role === 'student') {
      complaintApi
        .getMine({ limit: 5 })
        .then((d) => setMyRecent(d.complaints || []))
        .catch(() => {});
    }
  }, [user]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!queryId.trim()) return;
    setSearchParams({ id: queryId.trim().toUpperCase() });
    fetchComplaint(queryId);
  };

  const content = (
    <div className="space-y-6">
      {/* Search Box */}
      <div className="card p-6 sm:p-8">
        <div className="max-w-2xl">
          <h2 className="text-xl font-display font-bold text-navy-900">
            Track Complaint Status
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your unique Complaint ID (for example, <code className="font-semibold text-navy-800">CC-2026-0001</code>) to view real-time progress and audit timestamps.
          </p>

          <form onSubmit={handleSearch} className="mt-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="input-field pl-10 uppercase"
                placeholder="Enter Complaint ID (e.g., CC-2026-0001)"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary px-6 shrink-0">
              {loading ? 'Searching...' : 'Track Status'}
            </button>
          </form>

          {myRecent.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Your recent IDs:</span>
              {myRecent.slice(0, 4).map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => {
                    setQueryId(c.complaintId);
                    setSearchParams({ id: c.complaintId });
                    fetchComplaint(c.complaintId);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-navy-800 hover:border-teal-400 hover:bg-teal-50 transition-colors"
                >
                  {c.complaintId}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading && <LoadingSpinner label="Fetching complaint record..." />}

      {error && !loading && (
        <div className="card p-8 text-center">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto mb-3" />
          <h3 className="text-base font-display font-bold text-navy-900">Complaint Not Found</h3>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
        </div>
      )}

      {!loading && !error && !complaint && (
        <div className="card p-10 text-center">
          <SearchCheck className="h-10 w-10 text-teal-600 mx-auto mb-3" />
          <h3 className="text-base font-display font-bold text-navy-900">
            Ready to track your complaint
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Search above using any valid CampusCare Complaint ID, such as CC-2026-0001.
          </p>
        </div>
      )}

      {complaint && !loading && (
        <div className="card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-bold text-white">
                  {complaint.complaintId}
                </span>
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
              </div>
              <h3 className="text-xl font-display font-bold text-navy-900">{complaint.title}</h3>
              <p className="mt-1 text-xs font-semibold text-teal-700">
                {complaint.category}
                {complaint.subcategory ? ` → ${complaint.subcategory}` : ''}
                {complaint.waterStationCode ? ` • Station ${complaint.waterStationCode}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <Calendar className="h-4 w-4 text-teal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Submission Date</p>
                <p className="font-semibold text-navy-900">{formatDateTime(complaint.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="h-4 w-4 text-teal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Assigned Department</p>
                <p className="font-semibold text-navy-900">
                  {complaint.assignedDepartment?.name || complaint.departmentName || 'Pending Assignment'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-teal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Building, Floor &amp; Station</p>
                <p className="font-semibold text-navy-900">
                  {[complaint.building, complaint.floor, complaint.location]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Description
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>
          </div>

          <StatusTracker
            currentStatus={complaint.status}
            statusHistory={complaint.statusHistory}
            rejectionReason={complaint.rejectionReason}
          />

          {complaint.remarks && complaint.remarks.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" /> Administration Remarks
              </h4>
              <div className="space-y-2">
                {complaint.remarks.map((r, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy-900">
                        {r.authorName || 'Administration'}
                      </span>
                      <span className="text-slate-400">{formatDateTime(r.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{r.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {complaint.status === 'Resolved' &&
            user?.role === 'student' &&
            complaint.isOwner &&
            !complaint.feedback && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-navy-900">
                    How was the resolution experience?
                  </p>
                  <p className="text-xs text-slate-600">
                    Submit a 1–5 star rating for this resolved complaint.
                  </p>
                </div>
                <button onClick={() => setFeedbackOpen(true)} className="btn-primary text-xs">
                  <Star className="h-4 w-4" /> Rate Resolution
                </button>
              </div>
            )}
        </div>
      )}

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        complaint={complaint}
        onSubmitted={(fb) => setComplaint((prev) => (prev ? { ...prev, feedback: fb } : prev))}
      />
    </div>
  );

  if (embedded) {
    return (
      <DashboardLayout
        title="Track Complaint"
        subtitle="Search any complaint ID and inspect its full timeline"
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 sm:px-6 lg:px-8 py-10">
        {content}
      </main>
    </div>
  );
}
