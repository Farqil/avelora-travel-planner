import { Outlet } from 'react-router';
import { Logo } from '../components/Logo';

/** Login and register: navy brand panel on the left, form on the right. */
export function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo tone="light" />
        <div>
          <hr className="rule" />
          <blockquote>Beyond Every Destination.</blockquote>
          <p className="muted" style={{ marginTop: 16, maxWidth: 360 }}>
            Plan trips together: itinerary, accommodation, transport and a budget for every
            traveller.
          </p>
        </div>
      </aside>
      <main className="auth-main">
        <Outlet />
      </main>
    </div>
  );
}
