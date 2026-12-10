import { env } from './env';
import { sql } from './db';

export type SpendKind = 'x_read' | 'x_write' | 'apify' | 'ai';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function spentToday(): Promise<number> {
  const rows = await sql()<{ total: string | null }>`select sum(usd) as total from spend where day = ${today()}`;
  return Number(rows[0]?.total ?? 0);
}

/** True when this call still fits inside today's budget. Checked before every paid call. */
export async function canSpend(estimateUsd: number): Promise<boolean> {
  return (await spentToday()) + estimateUsd <= env.dailyBudgetUsd;
}

export async function record(kind: SpendKind, usd: number): Promise<void> {
  if (!(usd > 0)) return;
  await sql()`insert into spend (day, kind, usd) values (${today()}, ${kind}, ${usd})
    on conflict (day, kind) do update set usd = spend.usd + excluded.usd`;
}

export class BudgetError extends Error {
  constructor() {
    super('daily budget reached');
  }
}

/** Throw BudgetError when the call does not fit. */
export async function guard(estimateUsd: number): Promise<void> {
  if (!(await canSpend(estimateUsd))) throw new BudgetError();
}
