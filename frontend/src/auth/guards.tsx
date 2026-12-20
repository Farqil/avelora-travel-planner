import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './useAuth';

function Loading() {
  return (
    <div className="center-screen">
      <p className="muted">Loading…</p>
    </div>
  );
}

/** Pages for logged-in users. Others are sent to /login, which brings them back afterwards. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <Loading />;
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Login/register pages: a logged-in user goes straight to the app. */
export function GuestOnly() {
  const { user } = useAuth();
  if (user === undefined) return <Loading />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
