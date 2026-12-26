import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CalendarDays, CircleCheck } from 'lucide-react';
import { api, clearStoredSession, getStoredSession, setStoredSession } from './api';
import Sidebar, { MobileNav } from './components/Sidebar';
import BrandLockup, { BrandMark } from './components/Brand';
import './index.css';

const usesGitHubPages = import.meta.env.VITE_GITHUB_PAGES === 'true';
const Router = usesGitHubPages ? HashRouter : BrowserRouter;

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Insights = lazy(() => import('./pages/Insights'));
const Log = lazy(() => import('./pages/Log'));
const Login = lazy(() => import('./pages/Login'));
const Profile = lazy(() => import('./pages/Profile'));
const Progress = lazy(() => import('./pages/Progress'));

function AuthenticatedShell({ user, onLogout }) {
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <div className="app-shell">
      <Sidebar user={user} onLogout={onLogout} />

      <div className="app-main">
        <header className="mobile-header">
          <BrandLockup caption={false} />
          <span className="online-dot" aria-label="Connected" title="Connected" />
        </header>
        <MobileNav />

        <header className="topbar">
          <span className="topbar-greeting"><span className="online-dot" /> Your wellness space</span>
          <span className="topbar-date"><CalendarDays size={15} /> {today}</span>
        </header>

        <main className="main-content">
          <Suspense fallback={<div className="route-loading">Opening your space…</div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/log" element={<Log />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        <footer className="app-footer">
          <span>NEUTRILIN · YOUR DAILY WELLNESS</span>
          <span><CircleCheck size={13} /> Nutrition figures are estimates</span>
        </footer>
      </div>
    </div>
  );
}

function BootSplash({ leaving }) {
  return (
    <div className={`boot-splash${leaving ? ' is-leaving' : ''}`} role="status" aria-label="Opening Neutrilin">
      <div className="splash-glow splash-glow-one" />
      <div className="splash-glow splash-glow-two" />
      <div className="splash-content">
        <div className="splash-orbit">
          <span />
          <div className="splash-plate" aria-hidden="true">
            <svg viewBox="0 0 56 56" fill="none">
              <circle cx="28" cy="28" r="23" stroke="currentColor" strokeOpacity=".34" />
              <circle cx="28" cy="28" r="18.5" stroke="currentColor" strokeOpacity=".58" />
              <path d="M15 30c2-5 6-7.7 10.6-7.5.4 5.3-2.8 9.2-8.5 10.2" fill="#74e59a" />
              <path d="M17.4 31.2c2.2-2.8 4.4-4.7 7-6.1" stroke="#d7f4c4" strokeLinecap="round" strokeWidth="1.2" />
              <circle cx="34.5" cy="23.5" r="3.15" fill="#e5a079" />
              <circle cx="39.1" cy="28.5" r="1.8" fill="#d8c07d" />
              <path d="M29 36.5c3.7-3.6 7.3-4.6 11-3.4-1.7 3.7-5.4 5.5-10.6 4.8" fill="#a8c97c" />
            </svg>
          </div>
        </div>
        <div className="splash-wordmark">Neutri<span>lin</span></div>
        <p>FOOD · ENERGY · WELLBEING</p>
        <div className="splash-progress"><span /></div>
      </div>
      <span className="splash-signature">A LITTLE MORE IN TUNE</span>
    </div>
  );
}

export default function App() {
  const initialSession = getStoredSession();
  const [user, setUser] = useState(() => initialSession.user);
  const [checking, setChecking] = useState(() => Boolean(initialSession.token));
  const [connectionError, setConnectionError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [splashVisible, setSplashVisible] = useState(() => {
    try {
      return sessionStorage.getItem('neutrilin_intro_seen') !== 'yes'
        && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch { return false; }
  });
  const [splashLeaving, setSplashLeaving] = useState(false);

  useEffect(() => {
    function expireSession() {
      clearStoredSession();
      setUser(null);
      setChecking(false);
      setSessionExpired(true);
    }
    window.addEventListener('neutrilin:session-expired', expireSession);
    return () => window.removeEventListener('neutrilin:session-expired', expireSession);
  }, []);

  useEffect(() => {
    if (!splashVisible) return undefined;
    const leaveTimer = window.setTimeout(() => setSplashLeaving(true), 1050);
    const doneTimer = window.setTimeout(() => {
      try { sessionStorage.setItem('neutrilin_intro_seen', 'yes'); } catch { /* storage may be unavailable */ }
      setSplashVisible(false);
    }, 1550);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, [splashVisible]);

  useEffect(() => {
    const root = document.querySelector('.main-content');
    if (!root || !('IntersectionObserver' in window)) return undefined;
    const motionDisabled = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (motionDisabled) return undefined;
    root.classList.add('scroll-motion-ready');
    const seen = new WeakSet();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('scroll-reveal-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' });
    const scan = () => {
      root.querySelectorAll('section, article, [data-scroll-reveal]').forEach((element) => {
        if (seen.has(element)) return;
        seen.add(element);
        element.classList.add('scroll-reveal');
        observer.observe(element);
      });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(root, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); root.classList.remove('scroll-motion-ready'); };
  }, [user]);

  useEffect(() => {
    const { token } = getStoredSession();
    if (!token) return undefined;

    let cancelled = false;
    async function verifySession() {
      try {
        const result = await api('/auth/me');
        if (cancelled) return;
        setStoredSession({ user: result.user });
        setUser(result.user);
        setConnectionError('');
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401 || err.status === 403) {
          clearStoredSession();
          setUser(null);
          setConnectionError('');
        } else {
          setConnectionError(err.message);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  function handleLogout() {
    clearStoredSession();
    setUser(null);
    setConnectionError('');
  }

  if (checking) {
    return (
      <>
        <div className="loading-screen"><div className="loading-mark"><BrandMark /></div><p>Connecting to Neutrilin…</p></div>
        {splashVisible && <BootSplash leaving={splashLeaving} />}
      </>
    );
  }

  if (connectionError && !user) {
    return (
      <>
        <div className="login-page">
          <div className="connection-card">
            <h2 className="text-xl font-bold text-slate-900">Neutrilin can’t connect right now</h2>
            <p className="text-sm text-slate-500 mt-2">Please check your connection and try again.</p>
            <div className="mt-6 flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setChecking(true);
                  setRetryCount((c) => c + 1);
                }}
                className="auth-submit connection-action"
              >
                Retry
              </button>
              <button type="button" onClick={handleLogout} className="auth-switch connection-signout">
                Sign out
              </button>
            </div>
          </div>
        </div>
        {splashVisible && <BootSplash leaving={splashLeaving} />}
      </>
    );
  }

  return (
    <Router basename={usesGitHubPages ? undefined : import.meta.env.BASE_URL}>
      {user ? (
        <AuthenticatedShell user={user} onLogout={handleLogout} />
      ) : (
        <Suspense fallback={<div className="loading-screen"><div className="loading-mark"><BrandMark /></div><p>Opening Neutrilin…</p></div>}>
          <Routes>
            <Route path="*" element={<Login sessionExpired={sessionExpired} onLogin={(loggedInUser) => { setSessionExpired(false); setUser(loggedInUser); }} />} />
          </Routes>
        </Suspense>
      )}
      {splashVisible && <BootSplash leaving={splashLeaving} />}
    </Router>
  );
}
