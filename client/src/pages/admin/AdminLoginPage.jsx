import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck, ArrowLeft, MailCheck } from 'lucide-react';
import Logo from '../../components/common/Logo';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi } from '../../services/api';

export default function AdminLoginPage() {
  const { adminUser, adminLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    () => localStorage.getItem('campuscare_saved_admin_email') || ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState('');

  if (adminUser?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanIdentifier = email.trim();
    if (!cleanIdentifier || cleanIdentifier.length < 3) {
      setError('Please enter your administrator email or username.');
      return;
    }
    if (cleanIdentifier.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanIdentifier)) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const adminUser = await adminLogin(cleanIdentifier, password, rememberMe);
      if (rememberMe) {
        localStorage.setItem('campuscare_saved_admin_email', cleanIdentifier);
      } else {
        localStorage.removeItem('campuscare_saved_admin_email');
      }
      toast.success(`Welcome, ${adminUser.fullName}`);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setResetting(true);
    try {
      const res = await authApi.adminForgotPassword({ email: resetEmail.trim() });
      setResetSentMsg(res.message);
      toast.success('Password reset request submitted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Student Website
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="card p-7 sm:p-8 border-t-4 border-t-navy-900">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="mb-4">
                <Logo />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 border border-navy-100 px-3 py-1 text-xs font-semibold text-navy-800 mb-3">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                Restricted Administrative Access
              </div>
              <h1 className="text-2xl font-display font-bold text-navy-900">
                Administrator Login
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Sign in with your authorized college administrator credentials
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label className="label-text" htmlFor="admin-email">
                  Administrator Email or Username
                </label>
                <input
                  id="admin-email"
                  name="email"
                  type="text"
                  required
                  autoComplete="username"
                  className="input-field"
                  placeholder="Enter admin email or username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label-text mb-0" htmlFor="admin-password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetSentMsg('');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    className="input-field pr-10"
                    placeholder="Enter administrator password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Keep me signed in &amp; remember email
              </label>

              <button type="submit" disabled={submitting} className="btn-navy w-full py-2.5 mt-2">
                <Lock className="h-4 w-4 text-teal-400" />
                {submitting ? 'Authenticating...' : 'Login to Admin Dashboard'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              Looking for the student portal?{' '}
              <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
                Go to Student Login
              </Link>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Administrator Password Recovery"
        subtitle="Request password verification via the IT / Chief System Administrator"
        maxWidth="max-w-md"
      >
        {resetSentMsg ? (
          <div className="space-y-4 text-center py-2">
            <MailCheck className="h-10 w-10 text-teal-600 mx-auto" />
            <p className="text-sm text-slate-700">{resetSentMsg}</p>
            <button onClick={() => setForgotOpen(false)} className="btn-primary w-full">
              Return to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="label-text" htmlFor="reset-admin-email">
                Registered Admin Email
              </label>
              <input
                id="reset-admin-email"
                type="email"
                required
                className="input-field"
                placeholder="admin@campuscare.edu"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={resetting} className="btn-primary">
                {resetting ? 'Submitting...' : 'Request Password Reset'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
