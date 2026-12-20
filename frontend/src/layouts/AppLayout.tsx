import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';

/** Main navigation from the requirements (section 4): Home, My Trips, Invitations, Profile. */
const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/trips', label: 'My Trips' },
  { to: '/invitations', label: 'Invitations', soon: true },
  { to: '/profile', label: 'Profile' },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo className="sidebar-logo" />
        <div>
          <p className="nav-label">Navigate</p>
          <nav className="nav" aria-label="Main">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.label}
                {item.soon && <span className="tag">soon</span>}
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
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
