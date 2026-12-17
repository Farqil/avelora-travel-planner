import { ApiError } from '../lib/api';

/** Shows an API error; validation errors (several messages) become a list. */
export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const messages =
    error instanceof ApiError
      ? error.messages
      : ['Could not reach the server. Is the API running?'];

  return (
    <div className="alert alert-error" role="alert">
      {messages.length === 1 ? (
        messages[0]
      ) : (
        <ul>
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
