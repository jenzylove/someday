import { fail, messages } from './http';
import { userIdFrom } from './session';

/** The signed in user id, or a 401 response to return as is. */
export function requireUser(req: Request): string | Response {
  const id = userIdFrom(req);
  return id ?? fail(messages.signIn, 401);
}
