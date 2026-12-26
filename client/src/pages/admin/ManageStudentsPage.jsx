import { useEffect, useState } from 'react';
import { Search, UserPlus, Users, ShieldCheck, ShieldOff } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { adminApi, departmentApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';

export default function ManageStudentsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('student');
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    departmentId: '',
    password: 'Password@123',
  });
  const [creating, setCreating] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const [uRes, dRes] = await Promise.all([
        adminApi.getUsers({ role: tab, search: search || undefined }),
        departmentApi.getAll(),
      ]);
      setUsers(uRes.users || []);
      const depts = dRes.departments || [];
      setDepartments(depts);
      if (depts.length > 0 && !staffForm.departmentId) {
        setStaffForm((prev) => ({ ...prev, departmentId: depts[0]._id }));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [tab]);

  const handleToggleUser = async (u) => {
    try {
      await adminApi.toggleUserStatus(u._id, !u.isActive);
      toast.success(`Account ${u.isActive ? 'suspended' : 'activated'}.`);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminApi.createStaff(staffForm);
      toast.success('Department staff account created!');
      setStaffModal(false);
      setStaffForm({
        fullName: '',
        email: '',
        departmentId: departments[0]?._id || '',
        password: 'Password@123',
      });
      setTab('staff');
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout
      title="Manage Students & Staff"
      subtitle="View registered students, monitor activity, and onboard department staff"
      actions={
        <button onClick={() => setStaffModal(true)} className="btn-primary text-xs sm:text-sm">
          <UserPlus className="h-4 w-4" /> Add Dept. Staff
        </button>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('student')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'student'
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Students
            </button>
            <button
              onClick={() => setTab('staff')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'staff'
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Department Staff
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadUsers();
            }}
            className="flex gap-2 w-full sm:w-80"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search name, email, USN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-secondary">
              Search
            </button>
          </form>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading accounts..." />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title={`No ${tab === 'staff' ? 'department staff' : 'students'} found`}
            description="No user accounts match your current search."
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Name &amp; Email</th>
                    <th className="px-5 py-3.5">
                      {tab === 'student' ? 'USN / ID' : 'Assigned Service Dept'}
                    </th>
                    <th className="px-5 py-3.5">
                      {tab === 'student' ? 'Academic Dept & Sem' : 'Role'}
                    </th>
                    <th className="px-5 py-3.5">Complaints</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Joined</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-navy-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-4 text-xs font-semibold text-navy-800">
                        {tab === 'student'
                          ? u.studentId || '—'
                          : u.assignedDepartment?.name || u.department || '—'}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {tab === 'student' ? (
                          <>
                            <p>{u.department}</p>
                            <p className="text-slate-400">{u.yearSemester}</p>
                          </>
                        ) : (
                          'Department Staff'
                        )}
                      </td>
                      <td className="px-5 py-4 font-semibold text-navy-900">
                        {u.complaintCount ?? 0}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.isActive !== false
                              ? 'bg-teal-50 text-teal-700 border border-teal-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {u.isActive !== false ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleToggleUser(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {u.isActive !== false ? (
                            <>
                              <ShieldOff className="h-3.5 w-3.5 text-red-500" /> Suspend
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Activate
                            </>
                          )}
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

      <Modal
        open={staffModal}
        onClose={() => setStaffModal(false)}
        title="Add Department Staff Account"
        subtitle="Staff members can manage and resolve complaints assigned to their department"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div>
            <label className="label-text">Full Name *</label>
            <input
              type="text"
              required
              className="input-field"
              placeholder="e.g., Suresh Verma"
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
            />
          </div>
          <div>
            <label className="label-text">Email *</label>
            <input
              type="email"
              required
              className="input-field"
              placeholder="staff@campuscare.edu"
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label-text">Service Department *</label>
            <select
              required
              className="input-field"
              value={staffForm.departmentId}
              onChange={(e) => setStaffForm({ ...staffForm, departmentId: e.target.value })}
            >
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Initial Password *</label>
            <input
              type="text"
              required
              minLength={6}
              className="input-field"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setStaffModal(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="btn-primary">
              {creating ? 'Creating...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
