import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, KeyRound, LogOut } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi } from '../../services/api';
import { ACADEMIC_DEPARTMENTS, YEAR_SEMESTERS } from '../../utils/formatters';

export default function ProfilePage() {
  const { user, updateUserState, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [department, setDepartment] = useState(user?.department || ACADEMIC_DEPARTMENTS[0]);
  const [yearSemester, setYearSemester] = useState(user?.yearSemester || YEAR_SEMESTERS[0]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = { fullName: fullName.trim() };
      if (user?.role === 'student') {
        payload.department = department;
        payload.yearSemester = yearSemester;
      }
      const res = await authApi.updateProfile(payload);
      updateUserState(res.user);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    setSavingPass(true);
    try {
      await authApi.updateProfile({ currentPassword, newPassword });
      toast.success('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <DashboardLayout
      title={user?.role === 'admin' ? 'Admin Profile' : 'Account Profile'}
      subtitle="Manage your personal information and security settings"
      actions={
        <button
          onClick={async () => {
            const wasAdmin = user?.role === 'admin';
            await logout(wasAdmin ? 'admin' : 'student');
            navigate(wasAdmin ? '/admin/login' : '/login', { replace: true });
          }}
          className="btn-secondary text-xs text-red-600 hover:bg-red-50 hover:border-red-200"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      }
    >
      <div className="max-w-3xl space-y-6">
        <div className="card p-6 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-xl font-display font-bold text-teal-400">
            {(user?.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-navy-900">{user?.fullName}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-semibold text-teal-800 capitalize">
                {user?.role}
              </span>
              {user?.studentId && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  USN: {user.studentId}
                </span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-navy-900">Personal Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Full Name</label>
              <input
                type="text"
                required
                className="input-field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <label className="label-text">Email</label>
              <input type="email" disabled className="input-field" value={user?.email || ''} />
            </div>
          </div>

          {user?.role === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Academic Department</label>
                <select
                  className="input-field"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  {ACADEMIC_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Year / Semester</label>
                <select
                  className="input-field"
                  value={yearSemester}
                  onChange={(e) => setYearSemester(e.target.value)}
                >
                  {YEAR_SEMESTERS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={savingProfile} className="btn-primary">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-navy-900">Change Password</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Current Password</label>
              <input
                type="password"
                required
                className="input-field"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="label-text">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="input-field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={savingPass} className="btn-navy">
              <KeyRound className="h-4 w-4" />
              {savingPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
