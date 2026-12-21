import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './useAuth';

/** shown while the session is being restored */
function Loading() {
  return (
    <div className="center-screen" role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** pages for logged-in users; others go to /login and come back afterwards */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Loading />;
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** login and register: a logged-in user goes straight to the app */
export function GuestOnly() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
