import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';

/** Home (AR-06). Trip overview and activity arrive with the trip phases. */
export function HomePage() {
  const { user } = useAuth();
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">Home</p>
        <h1>Hello, {firstName}.</h1>
        <hr className="rule" />
      </header>

      <div className="stack">
        <section className="card">
          <h2>Your trips</h2>
          <p style={{ marginTop: 8 }}>
            You have no trips yet. Creating and sharing trips comes in the next phase.
          </p>
        </section>

        <div className="grid-2">
          <section className="card card-open">
            <h3>Invitations</h3>
            <p className="muted" style={{ marginTop: 8 }}>
              Trips other travellers invite you to will show up here.
            </p>
          </section>
          <section className="card card-strong">
            <h3>Complete your profile</h3>
            <p style={{ marginTop: 8, marginBottom: 16, opacity: 0.85 }}>
              Add a photo and your home city so fellow travellers recognise you.
            </p>
            <Link className="btn btn-ghost" to="/profile" style={{ color: 'inherit', borderColor: 'currentColor' }}>
              Go to profile
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
