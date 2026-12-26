import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, ShieldCheck, RefreshCw, XCircle } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';
import { validateEmail } from '../utils/validation';

export default function LoginPage() {
  const { studentUser, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    () => localStorage.getItem('campuscare_saved_student_email') || ''
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState({ type: '', text: '' });

  const emailCheck = useMemo(() => validateEmail(email), [email]);

  if (studentUser) {
    const home =
      studentUser.role === 'staff' ? '/staff/dashboard' : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setError('');
    setUnverifiedEmail('');
    setResendFeedback({ type: '', text: '' });

    if (!emailCheck.valid) {
      setError(emailCheck.error);
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(emailCheck.value, password, rememberMe);
      if (rememberMe) {
        localStorage.setItem('campuscare_saved_student_email', emailCheck.value);
      } else {
        localStorage.removeItem('campuscare_saved_student_email');
      }
      toast.success(`Welcome back, ${loggedUser.fullName}!`);
      if (loggedUser.role === 'staff') navigate('/staff/dashboard', { replace: true });
      else navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      if (err.data?.emailNotVerified) {
        setUnverifiedEmail(err.data?.email || emailCheck.value);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const targetEmail = unverifiedEmail || emailCheck.value;
    if (!targetEmail) return;
    setResending(true);
    setResendFeedback({ type: '', text: '' });
    try {
      const res = await authApi.resendVerification(targetEmail);
      setResendFeedback({ type: 'success', text: res.message });
      toast.success(res.message);
    } catch (err) {
      setResendFeedback({ type: 'error', text: err.message });
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="card p-7 sm:p-8">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-display font-bold text-navy-900">
                Sign in to CampusCare
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Access your Student or Department Staff dashboard
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
                  unverifiedEmail
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <p>{error}</p>
                {unverifiedEmail && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-900 underline"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                    {resending ? 'Sending verification email...' : 'Resend verification email'}
                  </button>
                )}
              </div>
            )}

            {resendFeedback.text && (
              <div
                className={`mb-5 rounded-xl border px-4 py-3 text-xs font-medium ${
                  resendFeedback.type === 'success'
                    ? 'border-teal-200 bg-teal-50 text-teal-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {resendFeedback.text}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on" noValidate>
              <div>
                <label className="label-text" htmlFor="login-email">
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className={`input-field ${
                    touched.email && !emailCheck.valid
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                      : ''
                  }`}
                  placeholder="Enter your college email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                    setUnverifiedEmail('');
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                />
                {touched.email && !emailCheck.valid && (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{emailCheck.error}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="login-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    className={`input-field pr-10 ${
                      touched.password && !password
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                        : ''
                    }`}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {touched.password && !password && (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>Password is required.</span>
                  </p>
                )}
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

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                <LogIn className="h-4 w-4" />
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              New student?{' '}
              <Link to="/register" className="font-semibold text-teal-700 hover:text-teal-800">
                Create an account
              </Link>
            </p>
            <div className="mt-3 pt-3 border-t border-slate-100 text-center">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:text-teal-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                College Administrator? Sign in at Admin Portal →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
