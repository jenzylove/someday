// Small fetch helpers. The server always answers errors with one plain sentence in { error }.

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const FALLBACK = 'Something went wrong on our side. Try again in a minute.';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { credentials: 'same-origin', ...init });
  } catch {
    throw new ApiError('You look offline. Check your connection and try again.', 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // no body
  }
  if (!res.ok) {
    const msg = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : FALLBACK;
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

export const get = <T>(path: string) => call<T>(path);

export const post = <T>(path: string, data?: unknown) =>
  call<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });

export function plain(err: unknown): string {
  return err instanceof ApiError ? err.message : FALLBACK;
}
