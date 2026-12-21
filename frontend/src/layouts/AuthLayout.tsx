import { Outlet } from 'react-router';
import { Arches } from '../components/Arches';
import { Logo } from '../components/Logo';

/** login and register: navy brand panel on the left, paper form on the right. */
export function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo className="brand-logo" tone="mist" />
        <Arches />
        <div>
          <p className="eyebrow">Collaborative travel planner</p>
          <blockquote>Beyond Every Destination.</blockquote>
          <p className="lede" style={{ marginTop: 16, maxWidth: 380 }}>
            Plan trips together: itinerary, accommodation, transport and a budget for every traveller.
          </p>
        </div>
      </aside>
      <main className="auth-main">
        <Outlet />
      </main>
    </div>
  );
}
