import { House, LogOut, Luggage, Mail, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';

// main navigation from the requirements: home, my trips, invitations, profile
const NAV = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/trips', label: 'My Trips', icon: Luggage },
  { to: '/invitations', label: 'Invitations', icon: Mail },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

// the app shell: sidebar on desktop, top bar and bottom tabs on phones
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // logs out, then goes to the login page
  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      {/* keyboard users can jump past the navigation */}
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar">
        <Link to="/" className="sidebar-brand" aria-label="Avelora home">
          <Logo className="sidebar-logo" />
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="sidebar-user">
            <Link to="/profile" className="sidebar-user-link">
              <Avatar name={user.name} url={user.avatarUrl} />
              <span className="sidebar-user-text">
                <span className="name">{user.name}</span>
                <span className="email">{user.email}</span>
              </span>
            </Link>
            <button type="button" className="icon-button" aria-label="Log out" title="Log out" onClick={handleLogout}>
              <LogOut size={18} />
            </button>
          </div>
        )}
      </aside>

      <main className="content" id="main" tabIndex={-1}>
        <Outlet />
      </main>

      {/* phones: the same navigation as tabs along the bottom */}
      <nav className="bottom-nav" aria-label="Main">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
