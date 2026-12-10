import { getDatabase } from '@netlify/database';

let db: ReturnType<typeof getDatabase> | null = null;

/** The Netlify Database client. Netlify picks the right branch (production, preview or local) for us. */
export function database() {
  if (!db) db = getDatabase();
  return db;
}

export function sql() {
  return database().sql;
}
