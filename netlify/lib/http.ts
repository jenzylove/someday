// Small response helpers. Errors shown to people are always one plain sentence.
export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export const messages = {
  signIn: 'Sign in with X to see this.',
  xDown: "X didn't answer. Try again in a minute.",
  full: 'Someday is full for today. Come back tomorrow.',
  userCap: "You've used today's share for your account. Everything is saved, so come back tomorrow.",
  notFound: "That page isn't here.",
  generic: 'Something went wrong on our side. Try again in a minute.',
  badRequest: "That request didn't make sense to us.",
  notReady: "Your story isn't ready yet.",
} as const;

export function fail(message: string, status: number): Response {
  return json({ error: message }, status);
}

export function redirect(to: string, headers: Record<string, string | string[]> = {}): Response {
  const h = new Headers({ location: to, 'cache-control': 'no-store' });
  for (const [k, v] of Object.entries(headers)) {
    for (const value of Array.isArray(v) ? v : [v]) h.append(k, value);
  }
  return new Response(null, { status: 302, headers: h });
}

/** Run a handler and turn any unexpected error into a plain sentence, logging the detail for us only. */
export async function safely(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    console.error(err);
    return fail(messages.generic, 500);
  }
}

export async function readBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
