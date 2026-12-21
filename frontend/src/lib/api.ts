import type { AuthResponse } from './types';

/**
 * Small fetch wrapper for the Avelora API.
 *
 * Token handling:
 * - The access token lives only in this module's memory (not localStorage), so injected scripts can't read it
 *   from storage. It is lost on reload, which is why the app calls refreshSession() on start.
 * - The refresh token is an httpOnly cookie the browser sends to /api/auth/* by itself.
 * - When a request gets 401, we refresh once and retry it.
 */

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** An error response from the API, with the server's message(s). */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? `Request failed (${status})`);
    this.status = status;
    this.messages = messages;
  }
}

/** Called when the session is definitely over (refresh failed), so the app can show the login page. */
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

/**
 * The refresh request currently in flight, if any.
 * Refresh tokens are single-use (the API rotates them and treats reuse as theft), so two parallel
 * refreshes would log the user out. Every caller shares this one promise instead.
 */
let refreshInFlight: Promise<AuthResponse | null> | null = null;

export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= (async () => {
    try {
      const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
      if (!res.ok) {
        setAccessToken(null);
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      setAccessToken(data.accessToken);
      return data;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Sent as JSON. */
  body?: unknown;
  /** Sent as multipart/form-data (file uploads). */
  form?: FormData;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(path, options);

  // Expired access token: refresh once, then retry the same request.
  if (res.status === 401 && !path.startsWith('/auth/')) {
    const session = await refreshSession();
    if (!session) {
      onSessionExpired();
      throw await toApiError(res);
    }
    return parse<T>(await send(path, options));
  }
  return parse<T>(res);
}

/** Downloads a file from the API (e.g. the .ics calendar), with the same token refresh as api(). */
export async function apiDownload(path: string): Promise<{ blob: Blob; fileName: string | null }> {
  let res = await send(path, {});
  if (res.status === 401) {
    const session = await refreshSession();
    if (!session) {
      onSessionExpired();
      throw await toApiError(res);
    }
    res = await send(path, {});
  }
  if (!res.ok) throw await toApiError(res);
  const fileName = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? null;
  return { blob: await res.blob(), fileName };
}

function send(path: string, { method = 'GET', body, form }: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  return fetch(`/api${path}`, {
    method,
    headers,
    credentials: 'include',
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function toApiError(res: Response): Promise<ApiError> {
  // NestJS errors look like { statusCode, message: string | string[], error }.
  try {
    const data = (await res.clone().json()) as { message?: string | string[] };
    const messages = Array.isArray(data.message) ? data.message : [data.message ?? res.statusText];
    return new ApiError(res.status, messages);
  } catch {
    const fallback = res.status === 413 ? 'File is too large' : `Request failed (${res.status})`;
    return new ApiError(res.status, [fallback]);
  }
}
