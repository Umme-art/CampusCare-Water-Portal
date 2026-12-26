import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  FilePlus2,
  ArrowRight,
  Star,
  RefreshCw,
  Droplets,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { DashboardSkeleton } from '../../components/common/LoadingSpinner';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import FeedbackModal from '../../components/complaints/FeedbackModal';
import { complaintApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';

const STATUS_COLORS = {
  Submitted: '#64748B',
  'Under Review': '#F59E0B',
  'In Progress': '#0284C7',
  Resolved: '#0D9488',
  Rejected: '#EF4444',
};

export default function StudentDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
    breakdown: [],
    byCategory: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [feedbackTarget, setFeedbackTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await complaintApi.getMine();
      setComplaints(data.complaints || []);
      setStats(
        data.stats || {
          total: 0,
          pending: 0,
          inProgress: 0,
          resolved: 0,
          rejected: 0,
          breakdown: [],
        }
      );
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onFocus = () => loadData();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const chartData = (stats.breakdown || []).filter((item) => item.value > 0);

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.fullName?.split(' ')[0] || 'Student'}`}
      subtitle={`Drinking Water Portal • ${user?.studentId ? `${user.studentId} • ` : ''}${user?.department || 'Student Portal'}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="btn-secondary text-xs sm:text-sm"
            title="Refresh complaints"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link to="/student/submit" className="btn-primary text-xs sm:text-sm">
            <FilePlus2 className="h-4 w-4" />
            <span className="hidden sm:inline">Submit New Complaint</span>
            <span className="sm:hidden">New</span>
          </Link>
        </div>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                <Droplets className="h-3.5 w-3.5" /> Campus Drinking Water Hub
              </p>
              <h2 className="mt-1 text-xl font-display font-bold">
                Hello, {user?.fullName}! Report or track campus drinking water issues.
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {user?.yearSemester ? `${user.yearSemester} • ` : ''}
                {user?.department}
              </p>
            </div>
            <Link to="/student/submit" className="btn-primary shrink-0">
              <FilePlus2 className="h-4 w-4" /> Submit Water Complaint
            </Link>
          </div>

          {/* KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Submitted"
              value={stats.total}
              subtitle="All time complaints"
              icon={ClipboardList}
              accent="navy"
            />
            <StatCard
              title="Pending Review"
              value={stats.pending}
              subtitle="Submitted & Under Review"
              icon={Clock}
              accent="amber"
            />
            <StatCard
              title="In Progress"
              value={stats.inProgress}
              subtitle="Currently being resolved"
              icon={Wrench}
              accent="sky"
            />
            <StatCard
              title="Resolved"
              value={stats.resolved}
              subtitle="Completed complaints"
              icon={CheckCircle2}
              accent="teal"
            />
          </div>

          {/* Chart & Recent Complaints */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Status Summary Chart */}
            <div className="lg:col-span-4 card p-5 flex flex-col">
              <h3 className="text-base font-display font-bold text-navy-900">
                Complaint Status Summary
              </h3>
              <p className="text-xs text-slate-500 mb-3">Distribution across lifecycle stages</p>
              {chartData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-400">
                  Submit a complaint to view status analytics.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {chartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={STATUS_COLORS[entry.name] || '#0F2942'}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Recent Complaints Table */}
            <div className="lg:col-span-8 card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h3 className="text-base font-display font-bold text-navy-900">
                    Recent Drinking Water Complaints
                  </h3>
                  <p className="text-xs text-slate-500">Click any complaint to inspect timeline &amp; AI analysis</p>
                </div>
                <Link
                  to="/student/complaints"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {complaints.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No water complaints submitted yet"
                    description="Spotted an empty dispenser, leaking tap, purifier fault, or water quality concern? Submit a report in seconds."
                    action={
                      <Link to="/student/submit" className="btn-primary">
                        <FilePlus2 className="h-4 w-4" /> Submit Water Complaint
                      </Link>
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-5 py-3">ID</th>
                        <th className="px-5 py-3">Issue &amp; Water Station</th>
                        <th className="px-5 py-3">AI Analysis</th>
                        <th className="px-5 py-3">Priority</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {complaints.slice(0, 6).map((c) => (
                        <tr
                          key={c._id}
                          onClick={() => setSelectedComplaint(c)}
                          className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-bold text-navy-800 whitespace-nowrap">
                            {c.complaintId}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-navy-900 line-clamp-1">{c.title}</p>
                            <p className="text-xs text-slate-500">
                              {c.category}
                              {c.subcategory ? ` • ${c.subcategory}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {c.building || c.location}
                              {c.floor ? ` (${c.floor})` : ''}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs">
                            {c.aiAnalysis?.predictedCategory ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                                  <Sparkles className="h-3 w-3" />
                                  {c.aiAnalysis.predictedSubcategory || c.aiAnalysis.predictedCategory}
                                </span>
                                <p className="text-[11px] text-slate-500">
                                  {Math.round((c.aiAnalysis.categoryConfidence || 0) * 100)}% conf.
                                </p>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Manual / Fallback</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <PriorityBadge priority={c.priority} />
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                            {formatDate(c.createdAt)}
                          </td>
                          <td
                            className="px-5 py-3.5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {c.status === 'Resolved' && !c.feedback ? (
                              <button
                                onClick={() => setFeedbackTarget(c)}
                                className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                              >
                                <Star className="h-3.5 w-3.5" /> Rate
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedComplaint(c)}
                                className="text-xs font-semibold text-navy-700 hover:text-teal-700"
                              >
                                View
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Drinking Water Category Distribution */}
          {(stats.byCategory || []).length > 0 && (
            <div className="card p-5">
              <div className="mb-3">
                <h3 className="text-base font-display font-bold text-navy-900">
                  Complaint Category Distribution
                </h3>
                <p className="text-xs text-slate-500">
                  Breakdown of your submitted complaints across drinking water categories
                </p>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      <ComplaintDetailModal
        open={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        complaint={selectedComplaint}
        role="student"
        onOpenFeedback={(c) => {
          setSelectedComplaint(null);
          setFeedbackTarget(c);
        }}
      />

      <FeedbackModal
        open={Boolean(feedbackTarget)}
        onClose={() => setFeedbackTarget(null)}
        complaint={feedbackTarget}
        onSubmitted={() => loadData()}
      />
    </DashboardLayout>
  );
}
