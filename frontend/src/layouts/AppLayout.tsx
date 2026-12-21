import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';

/** main navigation: home, my trips, invitations, profile */
const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/trips', label: 'My Trips' },
  { to: '/invitations', label: 'Invitations' },
  { to: '/profile', label: 'Profile' },
];

/** the app shell: sidebar navigation, user menu and the page */
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // logs out, then the guard sends the user to /login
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
        <Logo className="sidebar-logo" />
        <div>
          <p className="nav-label">Navigate</p>
          <nav className="nav" aria-label="Main">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        {user && (
          <div className="sidebar-user">
            <Avatar name={user.name} url={user.avatarUrl} />
            <div style={{ minWidth: 0 }}>
              <div className="name">{user.name}</div>
              <button type="button" className="link-button" onClick={handleLogout}>
                Log out
              </button>
            </div>
          </div>
        )}
      </aside>
      <main className="content" id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
