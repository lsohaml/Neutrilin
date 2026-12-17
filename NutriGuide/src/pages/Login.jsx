import { useState } from 'react';
import { Activity, ArrowRight, Check, Eye, EyeOff, Leaf, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { api, setStoredSession } from '../api';
import BrandLockup from '../components/Brand';

const DEMO_EMAIL = 'demo@neutrilin.local';
const DEMO_PASSWORD = 'DemoPassword123';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login({ onLogin, sessionExpired = false }) {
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

  function validateForm() {
    const errors = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) errors.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(cleanEmail)) errors.email = 'Enter a valid email address.';
    if (!password) errors.password = 'Enter your password.';
    else if (isSignup && password.length < 8) errors.password = 'Use at least 8 characters.';
    if (isSignup && password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';
    return errors;
  }

  async function authenticate(targetEmail = email, targetPassword = password, targetMode = mode) {
    setBusy(true);
    setServerError(null);
    setFieldErrors({});
    try {
      const response = await api(`/auth/${targetMode === 'login' ? 'login' : 'signup'}`, {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail.trim(), password: targetPassword }),
      });
      setStoredSession({ token: response.token, user: response.user });
      onLogin(response.user);
    } catch (err) {
      const apiFieldErrors = err.details?.fieldErrors;
      if (apiFieldErrors) {
        setFieldErrors({ email: apiFieldErrors.email?.[0], password: apiFieldErrors.password?.[0] });
      }
      setServerError({ message: err.message, status: err.status || 0 });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setServerError(null);
      return;
    }
    await authenticate(email, password, mode);
  }

  return (
    <main className="login-page">
      <div className="login-shell">
        <section className="login-story" aria-label="About Neutrilin">
          <div className="login-cover-photo" aria-hidden="true">
            <img src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=85&w=1400&auto=format&fit=crop" alt="" />
          </div>
          <div className="story-top"><BrandLockup /></div>

          <div className="story-copy">
            <span className="story-eyebrow"><Sparkles size={14} /> FOOD, WITH A LITTLE MORE CONTEXT</span>
            <h2>Make room<br />for <span>real life.</span></h2>
            <p>Understand what you eat, notice your everyday patterns, and keep your wellbeing journey feeling like yours.</p>
            <div className="story-stat">
              <span className="story-stat-icon"><Activity size={17} /></span>
              <span><strong>Food, energy & progress</strong><small>A thoughtful view of your day</small></span>
            </div>
          </div>

          <div className="story-foot"><Leaf size={13} /> A FOOD JOURNAL, NOT A SCORECARD</div>
        </section>

        <section className="login-form-panel" aria-labelledby="login-heading">
          <span className="form-kicker">YOUR PERSONAL WELLNESS SPACE</span>
          <h1 id="login-heading">{isSignup ? 'Start with a fresh page.' : 'Welcome back.'}</h1>
          <p className="login-intro">
            {isSignup ? 'Create an account to keep your meals and progress together.' : 'Sign in to pick up where you left off.'}
          </p>

          {sessionExpired && <p className="auth-hint mb-4" role="status">Your session ended. Sign in again to continue.</p>}

          <div className="auth-mode-switch" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={!isSignup} onClick={() => switchMode('login')}>
              Sign in
            </button>
            <button type="button" role="tab" aria-selected={isSignup} onClick={() => switchMode('signup')}>
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-email">Email address</label>
              <span className="auth-field-wrap">
                <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                <input
                  id="auth-email" className="auth-input" type="email" autoComplete="email"
                  value={email} onChange={(event) => {
                    setEmail(event.target.value);
                    if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
                  }}
                  placeholder="you@example.com" aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                />
              </span>
              {fieldErrors.email && <p className="auth-field-error" id="auth-email-error">{fieldErrors.email}</p>}
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-password">Password</label>
              <span className="auth-field-wrap">
                <LockKeyhole size={16} className="auth-field-icon" aria-hidden="true" />
                <input
                  id="auth-password" className="auth-input auth-input-password"
                  type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password} onChange={(event) => {
                    setPassword(event.target.value);
                    if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
                  }}
                  placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
              {fieldErrors.password
                ? <p className="auth-field-error" id="auth-password-error">{fieldErrors.password}</p>
                : isSignup && <p className="auth-hint"><Check size={13} /> At least 8 characters</p>}
            </div>

            {isSignup && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="auth-confirm">Confirm password</label>
                <span className="auth-field-wrap">
                  <LockKeyhole size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="auth-confirm" className="auth-input" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                    value={confirmPassword} onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      if (fieldErrors.confirmPassword) setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
                    }}
                    placeholder="Type it once more" aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={fieldErrors.confirmPassword ? 'auth-confirm-error' : undefined}
                  />
                </span>
                {fieldErrors.confirmPassword && <p className="auth-field-error" id="auth-confirm-error">{fieldErrors.confirmPassword}</p>}
              </div>
            )}

            {serverError && (
              <div role="alert" className="auth-error">
                <p>{serverError.message}</p>
                {serverError.status === 409 && isSignup && (
                  <button type="button" onClick={() => switchMode('login')}>Sign in with this email</button>
                )}
              </div>
            )}

            <button type="submit" disabled={busy} className="auth-submit">
              {busy ? 'One moment…' : isSignup ? 'Create my account' : 'Sign in'}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          {!isSignup && import.meta.env.DEV && (
            <div className="demo-access">
              <span className="demo-divider"><span>OR TAKE A LOOK</span></span>
              <button type="button" disabled={busy} onClick={() => authenticate(DEMO_EMAIL, DEMO_PASSWORD, 'login')} className="auth-demo-button">
                Explore the demo account <ArrowRight size={15} />
              </button>
            </div>
          )}

          <p className="login-privacy"><LockKeyhole size={13} /> Your account keeps your personal tracking in one place.</p>
        </section>
      </div>
    </main>
  );
}
