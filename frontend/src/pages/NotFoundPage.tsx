import { Link } from 'react-router';

/** any unknown url */
export function NotFoundPage() {
  return (
    <div className="center-screen">
      <div className="stack" style={{ justifyItems: 'center' }}>
        <p className="eyebrow">404</p>
        <h1>This page took a different route.</h1>
        <Link to="/">Back to home</Link>
      </div>
    </div>
  );
}
