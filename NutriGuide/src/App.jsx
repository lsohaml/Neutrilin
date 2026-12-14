import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { api, clearStoredSession, getStoredSession, setStoredSession } from './api';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Insights from './pages/Insights';
import Log from './pages/Log';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Progress from './pages/Progress';
import './index.css';

function AuthenticatedShell({ user, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        user={user}
        onLogout={onLogout}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 lg:ml-64 min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-100 px-4 py-3 flex items-center justify-between">
          <span className="text-xl font-black text-emerald-700 tracking-tight italic">Neutrilin</span>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
        </header>

        <main className="p-6 md:p-10 lg:p-12">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/log" element={<Log />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const initialSession = getStoredSession();
  const [user, setUser] = useState(() => initialSession.user);
  const [checking, setChecking] = useState(() => Boolean(initialSession.token));
  const [connectionError, setConnectionError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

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
      <div className="min-h-screen bg-slate-50 grid place-items-center text-slate-500 text-sm font-medium">
        Connecting to Neutrilin…
      </div>
    );
  }

  if (connectionError && !user) {
    return (
      <div className="min-h-screen bg-slate-50 grid place-items-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-100 p-8 shadow-sm text-center">
          <h2 className="text-xl font-bold text-slate-900">Unable to reach Neutrilin API</h2>
          <p className="text-sm text-slate-500 mt-2">{connectionError}</p>
          <div className="mt-6 flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => {
                setChecking(true);
                setRetryCount((c) => c + 1);
              }}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="border border-slate-200 text-slate-700 px-5 py-2.5 rounded-xl font-semibold text-sm"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      {user ? (
        <AuthenticatedShell user={user} onLogout={handleLogout} />
      ) : (
        <Routes>
          <Route path="*" element={<Login onLogin={(loggedInUser) => setUser(loggedInUser)} />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}
