import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, RotateCcw, Eye, Trash2, AlertTriangle, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import ComplaintDetailModal from '../../components/complaints/ComplaintDetailModal';
import {
  adminApi,
  categoryApi,
  complaintApi,
  departmentApi,
  waterStationApi,
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  COLLEGE_BUILDINGS,
  COLLEGE_FLOORS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  DEFAULT_WATER_CATEGORY_MAP,
  formatDate,
} from '../../utils/formatters';

export default function AdminComplaintsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialBuilding = searchParams.get('building') || '';
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    category: '',
    subcategory: '',
    building: initialBuilding,
    floor: '',
    waterStation: '',
    department: '',
    priority: '',
    status: '',
    dateFrom: '',
    dateTo: '',
  });

  const loadMeta = async () => {
    try {
      const [deptRes, staffRes, catRes, stationRes] = await Promise.all([
        departmentApi.getAll(),
        adminApi.getUsers({ role: 'staff' }),
        categoryApi.getActive().catch(() => ({ categories: [] })),
        waterStationApi.getAll().catch(() => ({ stations: [] })),
      ]);
      setDepartments(deptRes.departments || []);
      setStaffList(staffRes.users || []);
      setCategories(catRes.categories || []);
      setStations(stationRes.stations || []);
    } catch {
      // ignore
    }
  };

  const loadComplaints = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const data = await complaintApi.getAll(params);
      setComplaints(data.complaints || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadComplaints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.category,
    filters.subcategory,
    filters.building,
    filters.floor,
    filters.waterStation,
    filters.department,
    filters.priority,
    filters.status,
    filters.dateFrom,
    filters.dateTo,
  ]);

  useEffect(() => {
    const onFocus = () => loadComplaints();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categoryOptions = useMemo(() => {
    if (categories.length > 0) return categories.map((c) => c.name);
    return COMPLAINT_CATEGORIES;
  }, [categories]);

  const subcategoryOptions = useMemo(() => {
    if (categories.length > 0) {
      if (filters.category) {
        const match = categories.find((c) => c.name === filters.category);
        return (match?.subcategories || []).map((s) => s.name);
      }
      return categories.flatMap((c) => (c.subcategories || []).map((s) => s.name));
    }
    if (filters.category && DEFAULT_WATER_CATEGORY_MAP[filters.category]) {
      return DEFAULT_WATER_CATEGORY_MAP[filters.category];
    }
    return Object.values(DEFAULT_WATER_CATEGORY_MAP).flat();
  }, [categories, filters.category]);

  const resetFilters = () => {
    const empty = {
      search: '',
      category: '',
      subcategory: '',
      building: '',
      floor: '',
      waterStation: '',
      department: '',
      priority: '',
      status: '',
      dateFrom: '',
      dateTo: '',
    };
    setFilters(empty);
    loadComplaints(empty);
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await complaintApi.remove(
        deleteTarget._id,
        deleteReason.trim() || 'Deleted from All Water Complaints'
      );
      toast.success(res.message);
      setDeleteTarget(null);
      setDeleteReason('');
      loadComplaints();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilter = Object.values(filters).some(Boolean);

  return (
    <DashboardLayout
      title="All Water Complaints"
      subtitle="Filter drinking water complaints by category, subcategory, building, floor, and water station"
      actions={
        <button
          onClick={() => loadComplaints()}
          className="btn-secondary text-xs sm:text-sm"
          title="Refresh complaints from database"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      }
    >
      <div className="space-y-5">
        {/* Advanced Filter Bar */}
        <div className="card p-4 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadComplaints();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="input-field pl-10"
                placeholder="Search by Complaint ID, title, station ID, or building..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
            <button type="submit" className="btn-primary shrink-0">
              Search
            </button>
            <button type="button" onClick={resetFilters} className="btn-secondary shrink-0">
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              className="input-field"
              value={filters.category}
              onChange={(e) =>
                setFilters({ ...filters, category: e.target.value, subcategory: '' })
              }
            >
              <option value="">All Water Categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.subcategory}
              onChange={(e) => setFilters({ ...filters, subcategory: e.target.value })}
            >
              <option value="">All Subcategories</option>
              {subcategoryOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.building}
              onChange={(e) => setFilters({ ...filters, building: e.target.value })}
            >
              <option value="">All 7 Campus Buildings</option>
              {COLLEGE_BUILDINGS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.floor}
              onChange={(e) => setFilters({ ...filters, floor: e.target.value })}
            >
              <option value="">All Floors</option>
              {COLLEGE_FLOORS.map((fl) => (
                <option key={fl} value={fl}>
                  {fl}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.waterStation}
              onChange={(e) => setFilters({ ...filters, waterStation: e.target.value })}
            >
              <option value="">All Water Stations</option>
              {stations.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.stationId} ({s.building})
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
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
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
            >
              <option value="">All Priorities</option>
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={filters.department}
              onChange={(e) => setFilters({ ...filters, department: e.target.value })}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="input-field"
              title="From Date"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
            />

            <input
              type="date"
              className="input-field"
              title="To Date"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading drinking water complaints..." />
        ) : complaints.length === 0 ? (
          <EmptyState
            title={
              hasActiveFilter
                ? 'No water complaints match these filters'
                : 'No complaints registered yet.'
            }
            description={
              hasActiveFilter
                ? 'Try clearing filters or searching with another Complaint ID.'
                : 'Complaints submitted by students through the Report Drinking Water Issue form will appear here.'
            }
            action={
              hasActiveFilter ? (
                <button onClick={resetFilters} className="btn-secondary">
                  Clear Filters
                </button>
              ) : null
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">ID</th>
                    <th className="px-4 py-3.5">Issue &amp; Station</th>
                    <th className="px-4 py-3.5">Category &amp; Subcategory</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-4 font-mono text-xs font-bold text-navy-800 whitespace-nowrap">
                        <div>{c.complaintId}</div>
                        {c.waterStationCode && (
                          <span className="mt-1 inline-block rounded bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                            {c.waterStationCode}
                          </span>
                        )}
                        {c.duplicateStatus === 'flagged' && (
                          <span className="mt-1 ml-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Duplicate
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-navy-900 line-clamp-1">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          {c.building || c.location}
                          {c.floor ? ` • ${c.floor}` : ''} •{' '}
                          {c.isAnonymous ? 'Anonymous' : c.student?.fullName || 'Student'}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-700">
                        <p className="font-semibold text-navy-900">{c.category}</p>
                        {c.subcategory && <p className="text-slate-500">{c.subcategory}</p>}
                      </td>
                      <td className="px-4 py-4">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="px-4 py-4 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => setSelected(c)}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" /> Manage
                        </button>
                        <button
                          onClick={() => setDeleteTarget(c)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                          title="Delete complaint"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
        role="admin"
        departments={departments}
        staffList={staffList}
        onUpdated={(updated) => {
          setSelected(updated);
          loadComplaints();
        }}
        onDeleted={() => {
          setSelected(null);
          loadComplaints();
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteReason('');
        }}
        title="Confirm Complaint Deletion"
        subtitle={deleteTarget ? `${deleteTarget.complaintId} — ${deleteTarget.title}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmDelete} className="space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>
              Are you sure you want to permanently delete this complaint? This action cannot be
              undone and will be recorded in the Admin Audit Log.
            </span>
          </div>
          <div>
            <label className="label-text">Reason for Deletion (Optional)</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g., Invalid submission or duplicate"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteReason('');
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
