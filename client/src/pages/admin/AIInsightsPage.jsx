import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Building2,
  Droplets,
  Repeat,
  CheckCircle2,
  BrainCircuit,
  Filter,
  Waves,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import StatCard from '../../components/common/StatCard';
import { DashboardSkeleton } from '../../components/common/LoadingSpinner';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { aiApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AIInsightsPage() {
  const toast = useToast();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const data = await aiApi.getInsights();
      setInsights(data);
    } catch (err) {
      toast.error(err.message || 'Failed to load AI insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const res = await aiApi.retrain();
      toast.success(res.message || 'Drinking Water AI models retrained.');
      await loadInsights();
    } catch (err) {
      toast.error(err.message || 'Could not retrain AI models.');
    } finally {
      setRetraining(false);
    }
  };

  const summary = insights?.summaryMetrics || {};
  const verifiedStats = insights?.verifiedFeedbackStats || { verifiedCount: 0, correctedCount: 0 };

  return (
    <DashboardLayout
      title="Drinking Water AI Insights"
      subtitle="Real-data pattern detection across campus water stations, buildings, purification units & leaks"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadInsights}
            disabled={loading}
            className="btn-secondary text-xs sm:text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={handleRetrain}
            disabled={retraining || !insights?.aiServiceOnline}
            className="btn-primary text-xs sm:text-sm"
            title="Retrain Scikit-learn models using labelled dataset + admin-verified records only"
          >
            <BrainCircuit className={`h-4 w-4 ${retraining ? 'animate-pulse' : ''}`} />
            {retraining ? 'Retraining...' : 'Retrain With Verified Feedback'}
          </button>
        </div>
      }
    >
      {loading ? (
        <DashboardSkeleton />
      ) : !insights ? (
        <EmptyState
          title="Could not load AI insights"
          description="Verify your backend connection and try refreshing."
        />
      ) : (
        <div className="space-y-6">
          {/* AI Service & Model Health Banner */}
          <div className="card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-teal-600">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-teal-300">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-display font-bold text-navy-900">
                    Drinking Water NLP Analytics Engine
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      insights.aiServiceOnline
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        insights.aiServiceOnline ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {insights.aiServiceOnline
                      ? 'Python AI Service Online'
                      : 'AI Service Offline (Node Fallback Active)'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Analysing{' '}
                  <span className="font-semibold text-navy-900">{insights.totalAnalyzed || 0}</span>{' '}
                  real drinking water complaint(s) from MongoDB. Admin-verified records:{' '}
                  <span className="font-semibold">{verifiedStats.verifiedCount}</span> (
                  {verifiedStats.correctedCount} AI corrections saved).
                </p>
              </div>
            </div>

            {insights.modelMeta && (
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 shrink-0">
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5">
                  Samples:{' '}
                  <span className="font-bold text-navy-900">{insights.modelMeta.totalSamples}</span>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5">
                  Cat Acc:{' '}
                  <span className="font-bold text-teal-700">
                    {Math.round((insights.modelMeta.categoryAccuracy || 0) * 100)}%
                  </span>
                </div>
                {insights.modelMeta.subcategoryAccuracy !== undefined && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5">
                    Subcat Acc:{' '}
                    <span className="font-bold text-teal-700">
                      {Math.round((insights.modelMeta.subcategoryAccuracy || 0) * 100)}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Short AI-Assisted Summaries from MongoDB */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-display font-bold text-navy-900">
                AI-Assisted Campus Water Summaries (Live Database Data)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(insights.textualInsights || []).map((text, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs sm:text-sm text-navy-900 leading-relaxed flex items-start gap-2.5"
                >
                  <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Top Water Issue"
              value={summary.topSubcategory || summary.topCategory || '—'}
              subtitle={
                insights.topSubcategories?.[0]
                  ? `${insights.topSubcategories[0].count} complaint(s)`
                  : 'No complaints yet'
              }
              icon={Droplets}
              accent="teal"
            />
            <StatCard
              title="Top Building"
              value={summary.topBuilding || '—'}
              subtitle={
                insights.topBuildings?.[0]
                  ? `${insights.topBuildings[0].count} complaint(s)`
                  : 'No building data yet'
              }
              icon={Building2}
              accent="navy"
            />
            <StatCard
              title="Pending Urgent"
              value={summary.pendingUrgentCount ?? 0}
              subtitle={`${summary.pendingHighPriorityCount ?? 0} Urgent + High open`}
              icon={AlertTriangle}
              accent="red"
            />
            <StatCard
              title="Recurring Leakages & Purifiers"
              value={`${summary.leakageIssuesCount ?? 0} / ${summary.purificationIssuesCount ?? 0}`}
              subtitle="Leakage reports / Purification issues"
              icon={Waves}
              accent="amber"
            />
          </div>

          {insights.totalAnalyzed === 0 ? (
            <EmptyState
              title="No drinking water complaints registered yet"
              description="Charts for water issues, buildings, repeated water stations, purification faults, leakages, and monthly trends will populate automatically from real MongoDB complaints."
            />
          ) : (
            <>
              {/* Most Frequently Reported Water Issues & Buildings with Highest Complaints */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card p-5">
                  <h3 className="text-sm font-display font-bold text-navy-900 mb-4">
                    Most Frequently Reported Water Issues
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={insights.topSubcategories || insights.topCategories || []}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={160}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip />
                        <Bar dataKey="count" name="Complaints" fill="#0d9488" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card p-5">
                  <h3 className="text-sm font-display font-bold text-navy-900 mb-4">
                    Buildings With Highest Water Complaints
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={insights.topBuildings || []}
                        margin={{ top: 5, right: 20, left: 0, bottom: 25 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11 }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Complaints" fill="#0f2942" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Purification Problems & Monthly Trends */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-teal-600" />
                    <h3 className="text-sm font-display font-bold text-navy-900">
                      Common Water Purification Problems
                    </h3>
                  </div>
                  {(insights.purificationProblems || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No water purification or filter complaints logged yet.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={insights.purificationProblems}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Purification Reports"
                            fill="#0284c7"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="card p-5">
                  <h3 className="text-sm font-display font-bold text-navy-900 mb-4">
                    Monthly Drinking Water Complaint Trends
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={insights.monthlyTrends || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="submitted"
                          name="Submitted"
                          stroke="#0f2942"
                          fill="#cbd5e1"
                        />
                        <Area
                          type="monotone"
                          dataKey="resolved"
                          name="Resolved"
                          stroke="#0d9488"
                          fill="#99f6e4"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Actionable Hotspots: Repeated Stations, Recurring Leakages & Pending Urgent */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Water Stations With Repeated Complaints + Recurring Leakages */}
                <div className="card p-5 space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-display font-bold text-navy-900 flex items-center gap-1.5">
                        <Repeat className="h-4 w-4 text-teal-600" /> Water Stations With Complaints
                      </h3>
                      <Link
                        to="/admin/water-stations"
                        className="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        Manage Stations
                      </Link>
                    </div>
                    {(insights.topStations || []).length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">
                        No water station clusters recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {insights.topStations.map((st, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-navy-900 truncate">
                                {st.station}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                Top issue: {st.topIssue}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-navy-900 text-white px-2.5 py-0.5 text-[11px] font-bold">
                              {st.count} report{st.count > 1 ? 's' : ''} ({st.unresolvedCount} open)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-sm font-display font-bold text-navy-900 mb-2 flex items-center gap-1.5">
                      <Waves className="h-4 w-4 text-sky-600" /> Locations With Recurring Leakage
                    </h3>
                    {(insights.recurringLeakages || []).length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">
                        No water leakage complaints reported.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {insights.recurringLeakages.map((rl, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-navy-900">{rl.location}</p>
                              <p className="text-[11px] text-slate-600 truncate">
                                Latest: {rl.latestTitle}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-900">
                              {rl.count} leak report(s)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pending Urgent Complaints */}
                <div className="card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-display font-bold text-navy-900">
                      Pending Urgent Drinking Water Complaints
                    </h3>
                    <Link
                      to="/admin/complaints"
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Manage All
                    </Link>
                  </div>
                  {(insights.pendingUrgentComplaints || []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No pending Urgent complaints right now.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {insights.pendingUrgentComplaints.map((c) => (
                        <div
                          key={c._id || c.complaintId}
                          className="rounded-xl border border-red-200 bg-red-50/40 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-navy-900">
                                {c.complaintId}
                              </span>
                              <PriorityBadge priority={c.priority} />
                              <StatusBadge status={c.status} />
                            </div>
                            <p className="mt-1 text-xs font-semibold text-navy-900 truncate">
                              {c.title}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {c.subcategory || c.category} • {c.building || c.location}
                              {c.floor ? ` (${c.floor})` : ''}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
