import { useEffect, useState } from 'react';
import { Building2, Plus, Pencil, Power } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { departmentApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ManageDepartmentsPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    headName: '',
    contactEmail: '',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const data = await departmentApi.getAll();
      setDepartments(data.departments || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', headName: '', contactEmail: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({
      name: dept.name || '',
      code: dept.code || '',
      headName: dept.headName || '',
      contactEmail: dept.contactEmail || '',
      description: dept.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await departmentApi.update(editing._id, form);
        toast.success('Department updated.');
      } else {
        await departmentApi.create(form);
        toast.success('Department created.');
      }
      setModalOpen(false);
      loadDepartments();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (dept) => {
    try {
      await departmentApi.update(dept._id, { isActive: !dept.isActive });
      toast.success(`Department ${dept.isActive ? 'deactivated' : 'activated'}.`);
      loadDepartments();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Manage Departments"
      subtitle="Configure campus service departments that handle student complaints"
      actions={
        <button onClick={openCreate} className="btn-primary text-xs sm:text-sm">
          <Plus className="h-4 w-4" /> Add Department
        </button>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading departments..." />
      ) : departments.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No departments configured"
          description="Create your first service department to start routing student complaints."
          action={
            <button onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Create Department
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((d) => (
            <div key={d._id} className="card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-800 font-bold text-xs border border-navy-100">
                      {d.code}
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-navy-900">{d.name}</h3>
                      <p className="text-xs text-slate-500">{d.headName || 'Department Head'}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      d.isActive
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-slate-100 text-slate-500 border border-slate-200'
                    }`}
                  >
                    {d.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-600 line-clamp-2">
                  {d.description || 'Handles campus complaints and resolution workflows.'}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <p className="text-lg font-display font-bold text-navy-900">
                      {d.complaintCount ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Complaints</p>
                  </div>
                  <div>
                    <p className="text-lg font-display font-bold text-teal-700">
                      {d.staffCount ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Staff Members</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400 truncate max-w-[160px]">
                  {d.contactEmail || '—'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(d)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                    title="Edit department"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleActive(d)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                    title={d.isActive ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Add New Department'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="label-text">Department Name *</label>
              <input
                type="text"
                required
                className="input-field"
                placeholder="e.g., IT & Network Support"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Code *</label>
              <input
                type="text"
                required
                className="input-field uppercase"
                placeholder="IT"
                maxLength={8}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">Head / Coordinator</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g., Prof. R. Kulkarni"
                value={form.headName}
                onChange={(e) => setForm({ ...form, headName: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Contact Email</label>
              <input
                type="email"
                className="input-field"
                placeholder="dept@campuscare.edu"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label-text">Description</label>
            <textarea
              rows={3}
              className="input-field"
              placeholder="Scope of campus facilities managed by this department..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Department' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
