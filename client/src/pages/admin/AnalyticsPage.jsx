import { useEffect, useState } from 'react';
import { Download, Star, TrendingUp, CheckCircle2, Clock } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import { DashboardSkeleton } from '../../components/common/LoadingSpinner';
import { adminApi, complaintApi } from '../../services/api';
import { formatDate } from '../../utils/formatters';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .getAnalytics()
      .then((d) => setAnalytics(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = async () => {
    try {
      const data = await complaintApi.getAll();
      const rows = data.complaints || [];
      const headers = [
        'Complaint ID',
        'Title',
        'Category',
        'Department',
        'Location',
        'Priority',
        'Status',
        'Submitted Date',
      ];
      const csvLines = [
        headers.join(','),
        ...rows.map((r) =>
          [
            r.complaintId,
            `"${(r.title || '').replace(/"/g, '""')}"`,
            `"${r.category || ''}"`,
            `"${r.assignedDepartment?.name || 'Unassigned'}"`,
            `"${(r.location || '').replace(/"/g, '""')}"`,
            r.priority,
            r.status,
            formatDate(r.createdAt),
          ].join(',')
        ),
      ];
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `campuscare-complaints-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const summary = analytics?.summary || {};
  const resolutionRate = summary.total
    ? Math.round((summary.resolved / summary.total) * 100)
    : 0;

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Performance metrics, resolution trends, and student satisfaction ratings"
      actions={
        <button onClick={exportCsv} className="btn-primary text-xs sm:text-sm">
          <Download className="h-4 w-4" /> Export CSV Report
        </button>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Resolution Rate"
              value={`${resolutionRate}%`}
              subtitle={`${summary.resolved || 0} of ${summary.total || 0} resolved`}
              icon={TrendingUp}
              accent="teal"
            />
            <StatCard
              title="Average Rating"
              value={`${summary.avgRating || '0.0'} / 5`}
              subtitle={`${analytics?.recentFeedback?.length || 0} feedback reviews`}
              icon={Star}
              accent="amber"
            />
            <StatCard
              title="Active Backlog"
              value={(summary.pending || 0) + (summary.inProgress || 0)}
              subtitle="Pending + In Progress"
              icon={Clock}
              accent="sky"
            />
            <StatCard
              title="Resolved Total"
              value={summary.resolved || 0}
              subtitle="Successfully closed"
              icon={CheckCircle2}
              accent="navy"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="text-base font-display font-bold text-navy-900">
                Complaint Volume Trend
              </h3>
              <p className="text-xs text-slate-500 mb-4">Monthly submission &amp; resolution activity</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics?.monthlyTrend || []}
                    margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="submitted"
                      name="Submitted"
                      stroke="#0F2942"
                      fill="#E2ECF5"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#0D9488"
                      fill="#CCFBF1"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="text-base font-display font-bold text-navy-900">
                Department Performance
              </h3>
              <p className="text-xs text-slate-500 mb-4">Total vs Resolved complaints per department</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics?.byDepartment || []}
                    margin={{ top: 10, right: 16, left: -16, bottom: 25 }}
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
                    <Bar dataKey="total" name="Assigned" fill="#1E4E79" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* All Feedback Table */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-display font-bold text-navy-900">
                Student Resolution Feedback Log
              </h3>
              <p className="text-xs text-slate-500">
                Ratings and comments submitted by students after resolution
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Complaint</th>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Rating</th>
                    <th className="px-5 py-3">Comment</th>
                    <th className="px-5 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!analytics?.recentFeedback || analytics.recentFeedback.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No student feedback recorded yet.
                      </td>
                    </tr>
                  ) : (
                    analytics.recentFeedback.map((fb) => (
                      <tr key={fb._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-bold text-navy-800">
                            {fb.complaint?.complaintId}
                          </span>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {fb.complaint?.title}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium text-navy-900">
                          {fb.student?.fullName || 'Student'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {fb.department?.name || '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-0.5">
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
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs">
                          {fb.comment || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatDate(fb.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
