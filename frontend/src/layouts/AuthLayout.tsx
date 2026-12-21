import { Outlet } from 'react-router';
import { Arches } from '../components/Arches';
import { Logo } from '../components/Logo';

// login and register: brand panel on the left, the form on the right
export function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo className="brand-logo" tone="mist" />
        <Arches />
        <div className="auth-brand-copy">
          <blockquote>Plan trips with your friends.</blockquote>
          <p className="auth-sub">Itinerary, budget and shared costs in one place.</p>
        </div>
      </aside>
      <main className="auth-main">
        <Outlet />
      </main>
    </div>
  );
}
