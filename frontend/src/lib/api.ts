import type { AuthResponse } from './types';

// small fetch wrapper: token in memory, refresh cookie, one retry on 401

let accessToken: string | null = null;

/** sets or clears the access token sent with every request */
export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** an error response from the api, with the server's message(s) */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? `Request failed (${status})`);
    this.status = status;
    this.messages = messages;
  }
}

// called when the session is really over, so the app can show the login page
let onSessionExpired: () => void = () => {};

/** registers what to do when the session expires */
export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

// one shared refresh in flight: refresh tokens are single-use
let refreshInFlight: Promise<AuthResponse | null> | null = null;

/** swaps the refresh cookie for a new access token; null when logged out */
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
  // sent as json
  body?: unknown;
  // sent as multipart/form-data (file uploads)
  form?: FormData;
}

/** calls the api and returns the parsed json; throws ApiError on failure */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return parse<T>(await sendWithRefresh(path, options));
}

/** downloads a file from the api (e.g. the .ics calendar) with its file name */
export async function apiDownload(path: string): Promise<{ blob: Blob; fileName: string | null }> {
  const res = await sendWithRefresh(path, {});
  if (!res.ok) throw await toApiError(res);
  const fileName = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? null;
  return { blob: await res.blob(), fileName };
}

// sends once; on 401 refreshes the session and retries once
async function sendWithRefresh(path: string, options: RequestOptions): Promise<Response> {
  const res = await send(path, options);
  if (res.status !== 401 || path.startsWith('/auth/')) return res;
  const session = await refreshSession();
  if (!session) {
    onSessionExpired();
    throw await toApiError(res);
  }
  return send(path, options);
}

// one fetch with the token and json headers; a network failure becomes a readable error
async function send(path: string, { method = 'GET', body, form }: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'include',
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, ["Can't reach the server. Check your connection and try again."]);
  }
}

// json for a success, ApiError otherwise; 204 has no body
async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// nest errors look like { statusCode, message: string | string[], error }
async function toApiError(res: Response): Promise<ApiError> {
  try {
    const data = (await res.clone().json()) as { message?: string | string[] };
    const messages = Array.isArray(data.message) ? data.message : [data.message ?? res.statusText];
    return new ApiError(res.status, messages);
  } catch {
    const fallback = res.status === 413 ? 'File is too large' : `Request failed (${res.status})`;
    return new ApiError(res.status, [fallback]);
  }
}
