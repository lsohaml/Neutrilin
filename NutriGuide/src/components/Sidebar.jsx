import { Brain, LayoutDashboard, LogOut, Scale, User, Utensils, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/log', label: 'Food Log', icon: Utensils },
  { to: '/insights', label: 'Insights', icon: Brain },
  { to: '/progress', label: 'Progress', icon: Scale },
  { to: '/profile', label: 'Profile', icon: User },
];

export default function Sidebar({ user, onLogout, open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-100 p-4 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex items-center justify-between p-4 mb-6">
            <div>
              <h1 className="text-2xl font-black text-emerald-700 tracking-tighter italic">Neutrilin</h1>
              <p className="text-xs text-slate-400 mt-1">Connected to Neutrilin API</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Main navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 p-3 rounded-2xl transition-all ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon size={20} />
                <span className="font-semibold text-sm">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <div className="px-3 mb-2">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Signed in as</p>
            <p className="text-xs text-slate-600 font-medium truncate mt-0.5">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 p-3 text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 rounded-2xl transition-colors"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
