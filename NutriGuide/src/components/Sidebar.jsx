import { Brain, CalendarDays, LayoutDashboard, LogOut, Scale, UserRound, Utensils } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import BrandLockup from './Brand';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/log', label: 'Food log', icon: Utensils },
  { to: '/insights', label: 'Insights', icon: Brain },
  { to: '/progress', label: 'Progress', icon: Scale },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

function NavigationLinks({ mobile = false }) {
  return NAV_ITEMS.map(({ to, label, icon: Icon }) => (
    <NavLink
      key={`${mobile ? 'mobile-' : ''}${to}`}
      to={to}
      end={to === '/'}
      className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
      aria-label={mobile ? label : undefined}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span>{label}</span>
    </NavLink>
  ));
}

export function MobileNav() {
  return <nav className="mobile-nav" aria-label="Main navigation"><div className="mobile-nav-list"><NavigationLinks mobile /></div></nav>;
}

export default function Sidebar({ user, onLogout }) {
  const initials = (user?.email || 'N').slice(0, 1).toUpperCase();

  return (
    <>
      <aside className="sidebar">
        <BrandLockup />
        <p className="sidebar-section-label">YOUR SPACE</p>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <NavigationLinks />
        </nav>

        <div className="sidebar-bottom-card">
          <div className="sidebar-bottom-icon"><CalendarDays size={16} /></div>
          <p>A clearer picture of your day</p>
          <span>Meals, routines, and progress in one calm space.</span>
        </div>

        <div className="sidebar-account">
          <span className="account-avatar" aria-hidden="true">{initials}</span>
          <span className="account-copy">
            <span className="account-label">SIGNED IN</span>
            <span className="account-email" title={user?.email}>{user?.email}</span>
          </span>
          <button type="button" onClick={onLogout} className="icon-button logout-button" aria-label="Sign out" title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

    </>
  );
}
