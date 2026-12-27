import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  UserPlus,
  CheckCircle2,
  XCircle,
  MailCheck,
  RefreshCw,
  AlertTriangle,
  LogIn,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';
import { ACADEMIC_DEPARTMENTS, YEAR_SEMESTERS } from '../utils/formatters';
import {
  DEFAULT_USN_CONFIG,
  normalizeStudentName,
  normalizeUsn,
  validateEmail,
  validateStudentName,
  validateUsn,
} from '../utils/validation';

function FieldStatus({ touched, value, validation, validLabel }) {
  if (!touched && !value) return null;
  if (validation.valid) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-teal-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        {validLabel}
      </p>
    );
  }
  return (
    <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
      <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
      <span>{validation.error}</span>
    </p>
  );
}

export default function RegisterPage() {
  const { studentUser, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [usnConfig, setUsnConfig] = useState(DEFAULT_USN_CONFIG);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    email: '',
    department: ACADEMIC_DEPARTMENTS[0],
    yearSemester: YEAR_SEMESTERS[4],
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState({});
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Post-registration verification state
  const [pendingVerification, setPendingVerification] = useState(null);
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    authApi
      .getValidationConfig()
      .then((cfg) => {
        if (cfg?.usn) setUsnConfig(cfg.usn);
        setEmailVerificationRequired(Boolean(cfg?.emailVerificationRequired));
      })
      .catch(() => {});
  }, []);

  const nameCheck = useMemo(() => validateStudentName(form.fullName), [form.fullName]);
  const usnCheck = useMemo(() => validateUsn(form.studentId, usnConfig), [form.studentId, usnConfig]);
  const emailCheck = useMemo(() => validateEmail(form.email), [form.email]);
  const passwordValid = form.password.length >= 6;
  const confirmValid = Boolean(form.confirmPassword) && form.confirmPassword === form.password;

  const isFormValid =
    nameCheck.valid &&
    usnCheck.valid &&
    emailCheck.valid &&
    Boolean(form.department) &&
    Boolean(form.yearSemester) &&
    passwordValid &&
    confirmValid;

  if (studentUser) {
    const home =
      studentUser.role === 'staff' ? '/staff/dashboard' : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  const markTouched = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setServerFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({
      fullName: true,
      studentId: true,
      email: true,
      password: true,
      confirmPassword: true,
    });
    setServerFieldErrors({});
    setError('');

    const trimmedPayload = {
      ...form,
      fullName: normalizeStudentName(form.fullName),
      studentId: normalizeUsn(form.studentId),
      email: form.email.trim().toLowerCase(),
    };

    if (!isFormValid) {
      setError('Please fix the highlighted validation errors before registering.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register(trimmedPayload);
      if (!res?.requiresEmailVerification && res?.token) {
        toast.success('Registration successful! Welcome to CampusCare.');
        navigate('/student/dashboard', { replace: true });
        return;
      }
      setResendFeedback({ type: '', text: '' });
      setPendingVerification({
        email: res.email || trimmedPayload.email,
        emailSent: Boolean(res.emailSent),
        smtpConfigured: Boolean(res.smtpConfigured),
        message: res.message,
        emailError: res.emailError || null,
      });
      if (res.emailSent) {
        toast.success('Verification email sent! Please verify your email before logging in.');
      } else {
        toast.info('Account created. Email verification is required before logging in.');
      }
    } catch (err) {
      if (err.data?.fieldErrors) {
        setServerFieldErrors(err.data.fieldErrors);
      }
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingVerification?.email) return;
    setResending(true);
    setResendFeedback({ type: '', text: '' });
    try {
      const res = await authApi.resendVerification(pendingVerification.email);
      setResendFeedback({ type: 'success', text: res.message });
      toast.success(res.message);
    } catch (err) {
      setResendFeedback({ type: 'error', text: err.message });
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  const inputStateClass = (isTouchedOrDirty, isValid, hasServerError) => {
    if (hasServerError) return 'border-red-400 focus:border-red-500 focus:ring-red-200';
    if (!isTouchedOrDirty) return '';
    return isValid
      ? 'border-teal-400 focus:border-teal-500 focus:ring-teal-200'
      : 'border-red-400 focus:border-red-500 focus:ring-red-200';
  };

  if (pendingVerification) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-lg card p-7 sm:p-8 text-center space-y-5">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border ${
                pendingVerification.emailSent
                  ? 'bg-teal-50 border-teal-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              {pendingVerification.emailSent ? (
                <MailCheck className="h-7 w-7 text-teal-600" />
              ) : (
                <AlertTriangle className="h-7 w-7 text-amber-600" />
              )}
            </div>

            <div>
              <h1 className="text-2xl font-display font-bold text-navy-900">
                Please verify your email before logging in.
              </h1>
              <p className="mt-2 text-sm text-slate-600">{pendingVerification.message}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Registered Email: <span className="text-navy-900">{pendingVerification.email}</span>
              </p>
            </div>

            {!pendingVerification.smtpConfigured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs text-amber-900 space-y-1">
                <p className="font-semibold">SMTP Email Not Configured</p>
                <p>
                  No verification email could be delivered yet. To enable real email verification,
                  set <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, and{' '}
                  <code>SMTP_PASS</code> in <code>server/.env</code> and restart the backend server.
                </p>
              </div>
            )}

            {pendingVerification.emailError && pendingVerification.smtpConfigured && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {pendingVerification.emailError}
              </div>
            )}

            {resendFeedback.text && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  resendFeedback.type === 'success'
                    ? 'border-teal-200 bg-teal-50 text-teal-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {resendFeedback.text}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="btn-secondary flex-1 py-2.5"
              >
                <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Sending...' : 'Resend Verification Email'}
              </button>
              <Link to="/login" className="btn-primary flex-1 py-2.5">
                <LogIn className="h-4 w-4" />
                Go to Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl card p-7 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-display font-bold text-navy-900">
              Student Registration
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Create your CampusCare account to submit and track complaints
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

          <form onSubmit={handleSubmit} className="space-y-4" noValidate autoComplete="on">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text" htmlFor="reg-name">
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  className={`input-field ${inputStateClass(
                    touched.fullName || Boolean(form.fullName),
                    nameCheck.valid,
                    Boolean(serverFieldErrors.fullName)
                  )}`}
                  placeholder="e.g., Priya Nair"
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  onBlur={() => {
                    update('fullName', normalizeStudentName(form.fullName));
                    markTouched('fullName');
                  }}
                />
                {serverFieldErrors.fullName ? (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{serverFieldErrors.fullName}</span>
                  </p>
                ) : (
                  <FieldStatus
                    touched={touched.fullName}
                    value={form.fullName}
                    validation={nameCheck}
                    validLabel="Valid student name"
                  />
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="reg-usn">
                  USN / Student ID *
                </label>
                <input
                  id="reg-usn"
                  name="studentId"
                  type="text"
                  required
                  className={`input-field uppercase ${inputStateClass(
                    touched.studentId || Boolean(form.studentId),
                    usnCheck.valid,
                    Boolean(serverFieldErrors.studentId)
                  )}`}
                  placeholder={`e.g., ${usnConfig.example || '3BR24CD102'}`}
                  value={form.studentId}
                  onChange={(e) => update('studentId', e.target.value.toUpperCase())}
                  onBlur={() => {
                    update('studentId', normalizeUsn(form.studentId));
                    markTouched('studentId');
                  }}
                />
                {serverFieldErrors.studentId ? (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{serverFieldErrors.studentId}</span>
                  </p>
                ) : (
                  <FieldStatus
                    touched={touched.studentId}
                    value={form.studentId}
                    validation={usnCheck}
                    validLabel="Valid USN format"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="label-text" htmlFor="reg-email">
                College Email *
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className={`input-field ${inputStateClass(
                  touched.email || Boolean(form.email),
                  emailCheck.valid,
                  Boolean(serverFieldErrors.email)
                )}`}
                placeholder="student@campuscare.edu"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                onBlur={() => {
                  update('email', form.email.trim().toLowerCase());
                  markTouched('email');
                }}
              />
              {serverFieldErrors.email ? (
                <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                  <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{serverFieldErrors.email}</span>
                </p>
              ) : (
                <FieldStatus
                  touched={touched.email}
                  value={form.email}
                  validation={emailCheck}
                  validLabel={
                    emailVerificationRequired
                      ? 'Valid email format (verification required)'
                      : 'Valid email format'
                  }
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text" htmlFor="reg-dept">
                  Department *
                </label>
                <select
                  id="reg-dept"
                  className="input-field"
                  value={form.department}
                  onChange={(e) => update('department', e.target.value)}
                >
                  {ACADEMIC_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="reg-year">
                  Year / Semester *
                </label>
                <select
                  id="reg-year"
                  className="input-field"
                  value={form.yearSemester}
                  onChange={(e) => update('yearSemester', e.target.value)}
                >
                  {YEAR_SEMESTERS.map((ys) => (
                    <option key={ys} value={ys}>
                      {ys}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text" htmlFor="reg-pass">
                  Password *
                </label>
                <input
                  id="reg-pass"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  className={`input-field ${inputStateClass(
                    touched.password || Boolean(form.password),
                    passwordValid,
                    Boolean(serverFieldErrors.password)
                  )}`}
                  placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  onBlur={() => markTouched('password')}
                />
                {(touched.password || form.password) && !passwordValid && (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>Password must be at least 6 characters long.</span>
                  </p>
                )}
              </div>

              <div>
                <label className="label-text" htmlFor="reg-confirm">
                  Confirm Password *
                </label>
                <input
                  id="reg-confirm"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  className={`input-field ${inputStateClass(
                    touched.confirmPassword || Boolean(form.confirmPassword),
                    confirmValid,
                    Boolean(serverFieldErrors.confirmPassword)
                  )}`}
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={(e) => update('confirmPassword', e.target.value)}
                  onBlur={() => markTouched('confirmPassword')}
                />
                {(touched.confirmPassword || form.confirmPassword) && !confirmValid && (
                  <p className="mt-1 flex items-start gap-1 text-xs font-medium text-red-600" role="alert">
                    <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>Passwords do not match.</span>
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !isFormValid}
              className="btn-primary w-full py-2.5 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Creating Account...' : 'Register Student Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
