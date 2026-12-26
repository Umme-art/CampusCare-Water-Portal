import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Loader2, Mail, RefreshCw, LogIn } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { authApi } from '../services/api';
import { validateEmail } from '../utils/validation';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const requestedRef = useRef(false);

  const [status, setStatus] = useState('verifying'); // verifying | success | error
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('Verifying your email address...');
  const [email, setEmail] = useState('');
  const [resendMsg, setResendMsg] = useState('');
  const [resendError, setResendError] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (requestedRef.current) return;
    requestedRef.current = true;

    if (!token) {
      setStatus('error');
      setCode('INVALID_TOKEN');
      setMessage('Verification link is missing a token. Please request a new verification email.');
      return;
    }

    authApi
      .verifyEmail(token)
      .then((res) => {
        setStatus('success');
        setMessage(res.message || 'Your email has been verified successfully!');
        if (res.email) setEmail(res.email);
      })
      .catch((err) => {
        setStatus('error');
        setCode(err.data?.code || 'INVALID_TOKEN');
        setMessage(err.message || 'Verification link is invalid or has expired.');
        if (err.data?.email) setEmail(err.data.email);
      });
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendMsg('');
    setResendError('');

    const check = validateEmail(email);
    if (!check.valid) {
      setResendError(check.error);
      return;
    }

    setResending(true);
    try {
      const res = await authApi.resendVerification(check.value);
      setResendMsg(res.message);
    } catch (err) {
      setResendError(err.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md card p-7 sm:p-8 text-center">
          {status === 'verifying' && (
            <div className="space-y-4 py-4">
              <Loader2 className="h-10 w-10 text-teal-600 animate-spin mx-auto" />
              <h1 className="text-xl font-display font-bold text-navy-900">
                Verifying Email...
              </h1>
              <p className="text-sm text-slate-600">{message}</p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4 py-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 border border-teal-200">
                <CheckCircle2 className="h-8 w-8 text-teal-600" />
              </div>
              <h1 className="text-2xl font-display font-bold text-navy-900">Email Verified</h1>
              <p className="text-sm text-slate-600">{message}</p>
              <Link to="/login" className="btn-primary w-full py-2.5 mt-2">
                <LogIn className="h-4 w-4" />
                Go to Student Login
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 border border-amber-200">
                {code === 'ALREADY_USED' ? (
                  <CheckCircle2 className="h-8 w-8 text-teal-600" />
                ) : (
                  <AlertTriangle className="h-8 w-8 text-amber-600" />
                )}
              </div>
              <h1 className="text-2xl font-display font-bold text-navy-900">
                {code === 'ALREADY_USED'
                  ? 'Already Verified'
                  : code === 'EXPIRED_TOKEN'
                    ? 'Link Expired'
                    : 'Verification Failed'}
              </h1>
              <p className="text-sm text-slate-600">{message}</p>

              {code === 'ALREADY_USED' ? (
                <Link to="/login" className="btn-primary w-full py-2.5">
                  <LogIn className="h-4 w-4" />
                  Go to Student Login
                </Link>
              ) : (
                <form onSubmit={handleResend} className="space-y-3 pt-2 text-left border-t border-slate-100">
                  <label className="label-text" htmlFor="resend-email">
                    <Mail className="inline h-3.5 w-3.5 mr-1 text-slate-400" />
                    Resend verification link to your registered email
                  </label>
                  <input
                    id="resend-email"
                    type="email"
                    required
                    className="input-field"
                    placeholder="student@college.edu"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setResendError('');
                      setResendMsg('');
                    }}
                  />
                  {resendError && (
                    <p className="text-xs font-medium text-red-600">{resendError}</p>
                  )}
                  {resendMsg && (
                    <p className="text-xs font-medium text-teal-700">{resendMsg}</p>
                  )}
                  <button type="submit" disabled={resending} className="btn-primary w-full py-2.5">
                    <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
                    {resending ? 'Sending...' : 'Resend Verification Email'}
                  </button>
                </form>
              )}

              <p className="pt-2 text-xs text-slate-500">
                <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-800">
                  Back to Student Login
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
