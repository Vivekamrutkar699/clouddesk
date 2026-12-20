import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorState, LoadingSkeleton } from '../components/common/States.jsx';
import { useAuth } from '../hooks/useAuth.js';

// Shown until we know whether there is a session, so no page flashes first.
export function SessionGate() {
  const { status, message, retry } = useAuth();

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-md p-6">
        <LoadingSkeleton label="Restoring your session" />
      </div>
    );
  }
  if (status === 'unavailable') {
    return (
      <main className="mx-auto max-w-md p-6">
        <ErrorState title="CloudDesk is unavailable" message={message} onRetry={retry} />
      </main>
    );
  }
  return <Outlet />;
}

// Convenience for the user only: the server enforces every permission itself.
export function ProtectedRoute({ role }) {
  const { user, reason } = useAuth();
  const location = useLocation();

  if (!user) {
    // After a deliberate logout, do not send the next person back to this page.
    const from = reason === 'logout' ? undefined : location;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  if (role && user.role !== role) {
    return (
      <ErrorState
        title="You do not have access to this page"
        message="This page is for a different role."
      />
    );
  }
  return <Outlet />;
}

// Login and registration: a signed-in user is sent on to where they were going.
export function GuestRoute() {
  const { user } = useAuth();
  const { state } = useLocation();

  if (!user) return <Outlet />;
  const { pathname = '/', search = '' } = state?.from ?? {};
  return <Navigate to={`${pathname}${search}`} replace />;
}
