import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  CopyCheck,
  Star,
  ArrowRight,
  RefreshCw,
  Sparkles,
  AlertTriangle,
  Bot,
  Building2,
  Droplets,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { DashboardSkeleton } from '../../components/common/LoadingSpinner';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import { adminApi, departmentApi } from '../../services/api';
import { formatDate } from '../../utils/formatters';

const PRIORITY_COLORS = {
  Low: '#64748B',
  Medium: '#3B82F6',
  High: '#F97316',
  Urgent: '#EF4444',
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ana, deptRes, usersRes] = await Promise.all([
        adminApi.getAnalytics(),
        departmentApi.getAll(),
        adminApi.getUsers({ role: 'staff' }),
      ]);
      setAnalytics(ana);
      setDepartments(deptRes.departments || []);
      setStaffList(usersRes.users || []);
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

  const summary = analytics?.summary || {
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0,
    urgent: 0,
    duplicatesDetected: 0,
    flaggedDuplicates: 0,
    avgRating: 0,
  };

  return (
    <DashboardLayout
      title="Water Complaints Admin Dashboard"
      subtitle="Campus drinking water monitoring, station tracking, AI insights & resolution management"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="btn-secondary text-xs sm:text-sm"
            title="Refresh complaints from database"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link to="/admin/ai-insights" className="btn-secondary text-xs sm:text-sm">
            <Sparkles className="h-4 w-4 text-teal-600" />
            <span className="hidden sm:inline">AI Insights</span>
          </Link>
          <Link to="/admin/aqua-ai" className="btn-secondary text-xs sm:text-sm">
            <Bot className="h-4 w-4 text-teal-600" />
            <span className="hidden sm:inline">AquaAI</span>
          </Link>
          <Link to="/admin/assign" className="btn-primary text-xs sm:text-sm">
            Assign Pending <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard
              title="Total Water Complaints"
              value={summary.total}
              subtitle="All recorded tickets"
              icon={ClipboardList}
              accent="navy"
            />
            <StatCard
              title="Pending"
              value={summary.pending}
              subtitle="Submitted & Under Review"
              icon={Clock}
              accent="amber"
            />
            <StatCard
              title="In Progress"
              value={summary.inProgress}
              subtitle="Assigned & active"
              icon={Wrench}
              accent="sky"
            />
            <StatCard
              title="Resolved"
              value={summary.resolved}
              subtitle={`Avg rating ${summary.avgRating || '—'}/5`}
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              title="Urgent Open"
              value={summary.urgent ?? 0}
              subtitle="Immediate safety/urgent"
              icon={AlertTriangle}
              accent="red"
              onClick={() => navigate('/admin/complaints')}
            />
            <StatCard
              title="Potential Duplicates"
              value={summary.duplicatesDetected ?? 0}
              subtitle={`${summary.flaggedDuplicates ?? 0} pending review`}
              icon={CopyCheck}
              accent="amber"
              onClick={() => navigate('/admin/duplicates')}
            />
          </div>

          {/* Interactive Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 card p-5">
              <div className="mb-4">
                <h3 className="text-base font-display font-bold text-navy-900">
                  Category-Wise Complaint Analysis
                </h3>
                <p className="text-xs text-slate-500">Volume of complaints by campus category</p>
              </div>
              <div className="h-72 w-full">
                {(analytics?.byCategory || []).length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No complaints registered yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics?.byCategory || []}
                      margin={{ top: 5, right: 16, left: -16, bottom: 25 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        angle={-20}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Complaints" fill="#0F2942" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 card p-5">
              <div className="mb-4">
                <h3 className="text-base font-display font-bold text-navy-900">
                  Priority-Wise Distribution
                </h3>
                <p className="text-xs text-slate-500">Urgency breakdown across campus</p>
              </div>
              <div className="h-72 w-full">
                {!(analytics?.byPriority || []).some((p) => p.count > 0) ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    No complaints registered yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={(analytics?.byPriority || []).filter((p) => p.count > 0)}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                      >
                        {(analytics?.byPriority || [])
                          .filter((p) => p.count > 0)
                          .map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={PRIORITY_COLORS[entry.name] || '#0D9488'}
                            />
                          ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Department-Wise Chart + Recent Student Feedback */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 card p-5">
              <div className="mb-4">
                <h3 className="text-base font-display font-bold text-navy-900">
                  Department-Wise Complaint Load
                </h3>
                <p className="text-xs text-slate-500">
                  Total vs resolved tickets across service departments
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics?.byDepartment || []}
                    margin={{ top: 5, right: 16, left: -16, bottom: 25 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      angle={-15}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total" name="Total" fill="#1E4E79" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Student Feedback Feed */}
            <div className="lg:col-span-5 card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-display font-bold text-navy-900">
                    Recent Student Feedback
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ratings on resolved campus complaints
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-bold text-amber-800">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {summary.avgRating || '—'} / 5
                </span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto max-h-64">
                {!analytics?.recentFeedback || analytics.recentFeedback.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">
                    No student feedback submitted yet.
                  </p>
                ) : (
                  analytics.recentFeedback.map((fb) => (
                    <div
                      key={fb._id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-navy-900 truncate">
                          {fb.complaint?.complaintId} • {fb.student?.fullName || 'Student'}
                        </p>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`h-3.5 w-3.5 ${
                                n <= fb.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                        {fb.comment || 'No written comment provided.'}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Building-Wise Complaint Management & Frequent Water Stations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-teal-600" />
                  <div>
                    <h3 className="text-base font-display font-bold text-navy-900">
                      Building-Wise Water Complaint Summary
                    </h3>
                    <p className="text-xs text-slate-500">
                      Click any building to filter complaints &amp; spot recurring building issues
                    </p>
                  </div>
                </div>
                <Link
                  to="/admin/complaints"
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Filter by building →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">College Building</th>
                      <th className="px-4 py-3 text-center">Total</th>
                      <th className="px-4 py-3 text-center">Pending</th>
                      <th className="px-4 py-3 text-center">In Progress</th>
                      <th className="px-4 py-3 text-center">Resolved</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics?.byBuilding || []).map((b) => (
                      <tr
                        key={b.name}
                        onClick={() =>
                          navigate(`/admin/complaints?building=${encodeURIComponent(b.name)}`)
                        }
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 font-semibold text-navy-900">{b.name}</td>
                        <td className="px-4 py-3 text-center font-bold text-navy-900 tabular-nums">
                          {b.total ?? b.count ?? 0}
                        </td>
                        <td className="px-4 py-3 text-center text-amber-700 font-semibold tabular-nums">
                          {b.pending ?? 0}
                        </td>
                        <td className="px-4 py-3 text-center text-sky-700 font-semibold tabular-nums">
                          {b.inProgress ?? 0}
                        </td>
                        <td className="px-4 py-3 text-center text-teal-700 font-semibold tabular-nums">
                          {b.resolved ?? 0}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {b.recurring ? (
                            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              Recurring Issues
                            </span>
                          ) : (b.total ?? b.count ?? 0) > 0 ? (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              Active
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">No complaints</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 card p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-teal-600" />
                  <div>
                    <h3 className="text-base font-display font-bold text-navy-900">
                      Frequent Problem Stations
                    </h3>
                    <p className="text-xs text-slate-500">Water stations with highest complaints</p>
                  </div>
                </div>
                <Link
                  to="/admin/water-stations"
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Stations
                </Link>
              </div>
              <div className="flex-1 space-y-2.5">
                {!(analytics?.frequentStations || []).length ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    No water station complaints recorded yet.
                  </p>
                ) : (
                  analytics.frequentStations.slice(0, 6).map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 truncate">
                          {st.stationId !== 'Unlinked Station'
                            ? `${st.stationId} • ${st.building}`
                            : st.building}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {st.floor ? `${st.floor} • ` : ''}
                          {st.location}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-navy-900 text-white px-2.5 py-0.5 text-[11px] font-bold">
                        {st.totalComplaints} ({st.openComplaints} open)
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recent Complaints Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-display font-bold text-navy-900">
                  Recent Campus Complaints
                </h3>
                <p className="text-xs text-slate-500">
                  Click any row to assign, update status, or inspect details
                </p>
              </div>
              <Link
                to="/admin/complaints"
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                View all complaints →
              </Link>
            </div>
            {(analytics?.recentComplaints || []).length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={ClipboardList}
                  title="No complaints registered yet."
                  description="Complaints submitted by students through the Submit Complaint form will automatically appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">ID</th>
                      <th className="px-5 py-3">Title &amp; Category</th>
                      <th className="px-5 py-3">Department</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics?.recentComplaints || []).map((c) => (
                      <tr
                        key={c._id}
                        onClick={() => setSelected(c)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-navy-800 whitespace-nowrap">
                          {c.complaintId}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-navy-900 line-clamp-1">{c.title}</p>
                          <p className="text-xs text-slate-500">
                            {c.category} • {c.isAnonymous ? 'Anonymous' : c.student?.fullName}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                          {c.assignedDepartment?.name || 'Unassigned'}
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
        role="admin"
        departments={departments}
        staffList={staffList}
        onUpdated={(updated) => {
          setSelected(updated);
          loadData();
        }}
        onDeleted={() => {
          setSelected(null);
          loadData();
        }}
      />
    </DashboardLayout>
  );
}
