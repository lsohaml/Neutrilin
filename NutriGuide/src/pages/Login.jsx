import { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { api, setStoredSession } from '../api';

const DEMO_EMAIL = 'demo@neutrilin.local';
const DEMO_PASSWORD = 'DemoPassword123';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'signup';

  function switchMode(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setServerError(null);
    setConfirmPassword('');
  }

  function validateForm(targetEmail, targetPassword, targetConfirm) {
    const errors = {};
    const trimmedEmail = targetEmail.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address (e.g. name@example.com).';
    }

    if (!targetPassword) {
      errors.password = 'Password is required.';
    } else if (isSignup && targetPassword.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    if (isSignup && targetPassword !== targetConfirm) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    return errors;
  }

  async function authenticate(targetEmail, targetPassword, targetMode) {
    setBusy(true);
    setServerError(null);
    setFieldErrors({});

    try {
      const response = await api(`/auth/${targetMode === 'login' ? 'login' : 'signup'}`, {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail.trim(),
          password: targetPassword,
        }),
      });

      setStoredSession({ token: response.token, user: response.user });
      onLogin(response.user);
    } catch (err) {
      const apiFieldErrors = err.details?.fieldErrors;
      if (apiFieldErrors) {
        setFieldErrors({
          email: apiFieldErrors.email?.[0],
          password: apiFieldErrors.password?.[0],
        });
      }
      setServerError({
        message: err.message,
        status: err.status || 0,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm(email, password, confirmPassword);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError(null);
      return;
    }
    await authenticate(email, password, mode);
  }

  async function handleDemoLogin() {
    setMode('login');
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setConfirmPassword('');
    await authenticate(DEMO_EMAIL, DEMO_PASSWORD, 'login');
  }

  return (
    <div className="min-h-screen bg-slate-50 grid place-items-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-sm border border-slate-100">
        <div className="mb-6">
          <h1 className="text-3xl font-black text-emerald-700 tracking-tight italic">Neutrilin</h1>
          <p className="text-sm text-slate-500 mt-1.5">
            {isSignup
              ? 'Create a Neutrilin account to track nutrition, goals, and weight.'
              : 'Sign in to access your nutrition dashboard and logs.'}
          </p>
        </div>

        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl mb-6" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!isSignup}
            onClick={() => switchMode('login')}
            className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
              !isSignup ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignup}
            onClick={() => switchMode('signup')}
            className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
              isSignup ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 text-slate-900 outline-none border transition-colors ${
                  fieldErrors.email
                    ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                    : 'border-transparent focus:ring-2 focus:ring-emerald-500'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                aria-invalid={Boolean(fieldErrors.password)}
                className={`w-full pl-10 pr-11 py-3 rounded-xl bg-slate-50 text-slate-900 outline-none border transition-colors ${
                  fieldErrors.password
                    ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                    : 'border-transparent focus:ring-2 focus:ring-emerald-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.password}</p>
            )}
            {isSignup && (
              <p
                className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                  password.length >= 8 ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                <CheckCircle2 size={13} />
                Minimum 8 characters
              </p>
            )}
          </div>

          {isSignup && (
            <div>
              <label htmlFor="auth-confirm" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Confirm password
              </label>
              <div className="relative">
                <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  placeholder="Re-enter your password"
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 text-slate-900 outline-none border transition-colors ${
                    fieldErrors.confirmPassword
                      ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                      : 'border-transparent focus:ring-2 focus:ring-emerald-500'
                  }`}
                />
              </div>
              {fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm flex items-start gap-2.5"
            >
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{serverError.message}</p>
                {serverError.status === 409 && isSignup && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-bold underline text-red-800"
                  >
                    Sign in with this email instead
                  </button>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white p-3.5 rounded-xl font-bold disabled:opacity-50 transition-colors"
          >
            {busy ? 'Working…' : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {!isSignup && (
          <div className="mt-5 pt-5 border-t border-slate-100">
            <button
              type="button"
              disabled={busy}
              onClick={handleDemoLogin}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold disabled:opacity-50 transition-colors"
            >
              Sign in with demo account ({DEMO_EMAIL})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
