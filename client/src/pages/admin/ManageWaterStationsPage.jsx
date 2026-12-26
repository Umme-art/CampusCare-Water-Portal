import { useEffect, useState } from 'react';
import {
  Droplets,
  Plus,
  MapPin,
  Wrench,
  Trash2,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import { waterStationApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  COLLEGE_BUILDINGS,
  COLLEGE_FLOORS,
  STATION_MAINTENANCE_STATUSES,
  WATER_STATION_TYPES,
  formatDate,
} from '../../utils/formatters';

const STATUS_STYLE = {
  Operational: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Needs Maintenance': 'bg-amber-50 text-amber-800 border-amber-200',
  'Under Repair': 'bg-sky-50 text-sky-800 border-sky-200',
  'Out of Service': 'bg-red-50 text-red-700 border-red-200',
};

export default function ManageWaterStationsPage() {
  const toast = useToast();
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    stationId: '',
    building: COLLEGE_BUILDINGS[0],
    floor: COLLEGE_FLOORS[0],
    locationDescription: '',
    stationType: WATER_STATION_TYPES[0],
    maintenanceStatus: STATION_MAINTENANCE_STATUSES[0],
  });

  const [editingStation, setEditingStation] = useState(null);

  const loadStations = async () => {
    setLoading(true);
    try {
      const data = await waterStationApi.getAll();
      setStations(data.stations || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load water stations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await waterStationApi.create(form);
      toast.success(`Water station ${form.stationId.toUpperCase()} registered.`);
      setForm({
        stationId: '',
        building: COLLEGE_BUILDINGS[0],
        floor: COLLEGE_FLOORS[0],
        locationDescription: '',
        stationType: WATER_STATION_TYPES[0],
        maintenanceStatus: STATION_MAINTENANCE_STATUSES[0],
      });
      await loadStations();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingStation) return;
    setSaving(true);
    try {
      await waterStationApi.update(editingStation._id, editingStation);
      toast.success(`Water station ${editingStation.stationId} updated.`);
      setEditingStation(null);
      await loadStations();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (station) => {
    if (!window.confirm(`Remove water station ${station.stationId}?`)) return;
    try {
      await waterStationApi.remove(station._id);
      toast.success(`Removed ${station.stationId}.`);
      await loadStations();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Manage Water Stations"
      subtitle="Register campus drinking water points, coolers, RO purifiers & track station complaints"
      actions={
        <button onClick={loadStations} className="btn-secondary text-xs sm:text-sm">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Register Water Station Form */}
        <div className="lg:col-span-4 card p-5 h-fit space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-teal-400">
              <Droplets className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-navy-900">
                Register Water Station
              </h2>
              <p className="text-xs text-slate-500">Connect complaints to physical campus stations</p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-3.5">
            <div>
              <label className="label-text">Water Station ID *</label>
              <input
                type="text"
                required
                className="input-field uppercase"
                placeholder="e.g., WS-BLK-A-02"
                value={form.stationId}
                onChange={(e) => setForm({ ...form, stationId: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">Building *</label>
                <select
                  required
                  className="input-field"
                  value={form.building}
                  onChange={(e) => setForm({ ...form, building: e.target.value })}
                >
                  {COLLEGE_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Floor *</label>
                <select
                  required
                  className="input-field"
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: e.target.value })}
                >
                  {COLLEGE_FLOORS.map((fl) => (
                    <option key={fl} value={fl}>
                      {fl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-text">Location Description *</label>
              <input
                type="text"
                required
                className="input-field"
                placeholder="e.g., Corridor beside Computer Lab 1"
                value={form.locationDescription}
                onChange={(e) => setForm({ ...form, locationDescription: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">Station Type *</label>
                <select
                  className="input-field"
                  value={form.stationType}
                  onChange={(e) => setForm({ ...form, stationType: e.target.value })}
                >
                  {WATER_STATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">Maintenance Status *</label>
                <select
                  className="input-field"
                  value={form.maintenanceStatus}
                  onChange={(e) => setForm({ ...form, maintenanceStatus: e.target.value })}
                >
                  {STATION_MAINTENANCE_STATUSES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" disabled={saving} className="btn-primary w-full">
              <Plus className="h-4 w-4" />
              {saving ? 'Registering...' : 'Register Water Station'}
            </button>
          </form>
        </div>

        {/* Registered Stations List */}
        <div className="lg:col-span-8">
          {loading ? (
            <LoadingSpinner label="Loading campus water stations..." />
          ) : stations.length === 0 ? (
            <EmptyState
              icon={Droplets}
              title="No water stations registered"
              description="Use the form on the left to add drinking water coolers, taps, dispensers, or purifiers."
            />
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Station ID</th>
                      <th className="px-4 py-3.5">Location</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Complaints</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stations.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-navy-900 whitespace-nowrap">
                          {s.stationId}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-navy-900 flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                            {s.building} • {s.floor}
                          </p>
                          <p className="text-xs text-slate-500">{s.locationDescription}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                          {s.stationType}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_STYLE[s.maintenanceStatus] || STATUS_STYLE.Operational
                            }`}
                          >
                            <Wrench className="h-3 w-3" />
                            {s.maintenanceStatus}
                          </span>
                          {s.lastServicedAt && (
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              Serviced {formatDate(s.lastServicedAt)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                          <span className="font-bold text-navy-900">{s.totalComplaints || 0}</span>{' '}
                          total
                          {(s.unresolvedComplaints || 0) > 0 && (
                            <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              {s.unresolvedComplaints} open
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setEditingStation({ ...s })}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            className="inline-flex items-center rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            title="Delete station"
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
      </div>

      {/* Edit Station Modal */}
      <Modal
        open={Boolean(editingStation)}
        onClose={() => setEditingStation(null)}
        title={`Edit Water Station ${editingStation?.stationId || ''}`}
        maxWidth="max-w-lg"
      >
        {editingStation && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">Building</label>
                <select
                  required
                  className="input-field"
                  value={editingStation.building}
                  onChange={(e) =>
                    setEditingStation({ ...editingStation, building: e.target.value })
                  }
                >
                  {COLLEGE_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Floor</label>
                <select
                  required
                  className="input-field"
                  value={editingStation.floor}
                  onChange={(e) =>
                    setEditingStation({ ...editingStation, floor: e.target.value })
                  }
                >
                  {COLLEGE_FLOORS.map((fl) => (
                    <option key={fl} value={fl}>
                      {fl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label-text">Location Description</label>
              <input
                type="text"
                required
                className="input-field"
                value={editingStation.locationDescription}
                onChange={(e) =>
                  setEditingStation({ ...editingStation, locationDescription: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">Station Type</label>
                <select
                  className="input-field"
                  value={editingStation.stationType}
                  onChange={(e) =>
                    setEditingStation({ ...editingStation, stationType: e.target.value })
                  }
                >
                  {WATER_STATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Maintenance Status</label>
                <select
                  className="input-field"
                  value={editingStation.maintenanceStatus}
                  onChange={(e) =>
                    setEditingStation({ ...editingStation, maintenanceStatus: e.target.value })
                  }
                >
                  {STATION_MAINTENANCE_STATUSES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStation(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
