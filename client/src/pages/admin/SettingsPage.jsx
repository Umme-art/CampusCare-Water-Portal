import { useEffect, useState } from 'react';
import { Save, ShieldAlert } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { adminApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function SettingsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    campusName: 'CampusCare Institute of Technology',
    supportEmail: 'support@campuscare.edu',
    supportPhone: '+91 80 2345 6789',
    campusAddress: 'Administrative Block, Ground Floor, Campus Care Cell',
    allowAnonymousComplaints: true,
    autoMoveToReviewOnAssign: true,
    duplicateSimilarityThreshold: 0.55,
  });

  useEffect(() => {
    adminApi
      .getSettings()
      .then((d) => {
        if (d.settings) setSettings(d.settings);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApi.updateSettings(settings);
      setSettings(res.settings);
      toast.success('System settings saved successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="System Settings"
      subtitle="Configure portal policies, anonymous complaint rules, and campus contact details"
    >
      {loading ? (
        <LoadingSpinner label="Loading settings..." />
      ) : (
        <form onSubmit={handleSave} className="max-w-3xl space-y-6">
          <div className="card p-6 space-y-4">
            <h3 className="text-base font-display font-bold text-navy-900">
              Campus Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Institution Name</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={settings.campusName}
                  onChange={(e) => setSettings({ ...settings, campusName: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Support Email</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  value={settings.supportEmail}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Support Phone</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.supportPhone}
                  onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Helpdesk Office Address</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.campusAddress}
                  onChange={(e) => setSettings({ ...settings, campusAddress: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h3 className="text-base font-display font-bold text-navy-900 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-teal-600" />
              Complaint Governance Policies
            </h3>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={Boolean(settings.allowAnonymousComplaints)}
                onChange={(e) =>
                  setSettings({ ...settings, allowAnonymousComplaints: e.target.checked })
                }
                className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <div>
                <p className="text-sm font-semibold text-navy-900">
                  Allow Anonymous Student Complaints
                </p>
                <p className="text-xs text-slate-500">
                  When enabled, students can toggle an anonymous option on the Submit Complaint
                  form to hide their identity from staff and public tracking views.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={Boolean(settings.autoMoveToReviewOnAssign)}
                onChange={(e) =>
                  setSettings({ ...settings, autoMoveToReviewOnAssign: e.target.checked })
                }
                className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <div>
                <p className="text-sm font-semibold text-navy-900">
                  Automatically Advance Status to &quot;Under Review&quot; on Assignment
                </p>
                <p className="text-xs text-slate-500">
                  Automatically updates newly submitted tickets to Under Review when assigned to a
                  department.
                </p>
              </div>
            </label>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-navy-900" htmlFor="dup-threshold">
                  Duplicate Detection Similarity Threshold
                </label>
                <span className="rounded-lg bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                  {Math.round((settings.duplicateSimilarityThreshold ?? 0.55) * 100)}%
                </span>
              </div>
              <input
                id="dup-threshold"
                type="range"
                min="0.30"
                max="0.90"
                step="0.05"
                value={settings.duplicateSimilarityThreshold ?? 0.55}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    duplicateSimilarityThreshold: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-teal-600"
              />
              <p className="text-xs text-slate-500">
                Controls TF-IDF + Cosine Similarity sensitivity when detecting duplicate complaints
                (default 55%). Lower catches more variations; higher requires closer wording.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary px-6">
              <Save className="h-4 w-4" />
              {saving ? 'Saving Settings...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
