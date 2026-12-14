import { AsyncLocalStorage } from 'node:async_hooks';
import { env } from './env';
import { sql } from './db';

export type SpendKind = 'x_read' | 'x_write' | 'apify' | 'ai';

// Who the current paid calls are for. Set once at the entry point with forUser, read by guard and record.
const who = new AsyncLocalStorage<string>();

/** Run fn with its paid calls counted against this person as well as the daily budget. */
export function forUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return who.run(userId, fn);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function spentToday(): Promise<number> {
  const rows = await sql()<{ total: string | null }>`select sum(usd) as total from spend where day = ${today()}`;
  return Number(rows[0]?.total ?? 0);
}

/** What this person cost today. If the ledger cannot be read, only the app budget applies, so nobody is locked out. */
export async function userSpentToday(userId: string): Promise<number> {
  try {
    const rows = await sql()<{ usd: string | null }>`select usd from user_spend where day = ${today()} and user_id = ${userId}`;
    return Number(rows[0]?.usd ?? 0);
  } catch (err) {
    console.error('user spend read', err);
    return 0;
  }
}

/** True when this call still fits inside today's budget, and inside this person's share of it. */
export async function canSpend(estimateUsd: number): Promise<boolean> {
  if ((await spentToday()) + estimateUsd > env.dailyBudgetUsd) return false;
  const id = who.getStore();
  if (id && (await userSpentToday(id)) + estimateUsd > env.userDailyBudgetUsd && !(await isAppOwner(id))) throw new UserCapError();
  return true;
}

/** The app owner reads far more of their own posts (X charges the owner less), so their share is not capped. */
async function isAppOwner(userId: string): Promise<boolean> {
  const owner = (process.env.APP_OWNER_HANDLE || 'Dollar782').toLowerCase();
  const rows = await sql()<{ handle: string }>`select handle from users where id = ${userId}`;
  return (rows[0]?.handle ?? '').toLowerCase() === owner;
}

export async function record(kind: SpendKind, usd: number): Promise<void> {
  if (!(usd > 0)) return;
  await sql()`insert into spend (day, kind, usd) values (${today()}, ${kind}, ${usd})
    on conflict (day, kind) do update set usd = spend.usd + excluded.usd`;
  const id = who.getStore();
  if (id) {
    try {
      await sql()`insert into user_spend (day, user_id, usd) values (${today()}, ${id}, ${usd})
        on conflict (day, user_id) do update set usd = user_spend.usd + excluded.usd`;
    } catch (err) {
      console.error('user spend write', err);
    }
  }
}

/** The whole app has used today's budget. */
export class BudgetError extends Error {
  constructor(message = 'daily budget reached') {
    super(message);
  }
}

/** This one person has used their share for today. A BudgetError, so every existing handler already catches it. */
export class UserCapError extends BudgetError {
  constructor() {
    super('user daily cap reached');
  }
}

/** Throw BudgetError (or UserCapError) when the call does not fit. */
export async function guard(estimateUsd: number): Promise<void> {
  if (!(await canSpend(estimateUsd))) throw new BudgetError();
}
