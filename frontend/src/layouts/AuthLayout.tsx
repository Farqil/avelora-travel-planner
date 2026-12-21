import { CalendarRange, Users, Wallet } from 'lucide-react';
import { Outlet } from 'react-router';
import { Arches } from '../components/Arches';
import { Logo } from '../components/Logo';

// what avelora does, shown beside the login form
const FEATURES = [
  { icon: CalendarRange, text: 'A day-by-day itinerary the whole group can shape' },
  { icon: Wallet, text: 'One budget per traveller, from transport to souvenirs' },
  { icon: Users, text: 'Shared expenses that settle up in a few transfers' },
];

// login and register: brand panel on the left, the form on the right
export function AuthLayout() {
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo className="brand-logo" tone="mist" />
        <Arches />
        <div className="auth-brand-copy">
          <p className="eyebrow">Collaborative travel planner</p>
          <blockquote>Beyond every destination.</blockquote>
          <ul className="auth-features">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text}>
                <span className="auth-feature-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="auth-main">
        <Outlet />
      </main>
    </div>
  );
}
