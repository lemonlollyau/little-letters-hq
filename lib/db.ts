// Database access. Production uses Postgres on Neon (DATABASE_URL). Local development
// with no DATABASE_URL uses PGlite, a real Postgres engine stored in ./.data/pglite.
// Every query in the app goes through `q()` (many rows) or `one()` (first row or null),
// with $1, $2 … placeholders. Schema changes go in lib/schema.ts as a new migration.
import { MIGRATIONS } from './schema';

type Row = Record<string, any>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

const g = globalThis as unknown as { __llcDb?: Promise<Runner>; __llcMigrated?: Promise<void> };

async function makeRunner(): Promise<Runner> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  if (url && !url.startsWith('pglite:')) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    return async (text, params = []) => (await sql.query(text, params as any[])) as Row[];
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = url.startsWith('pglite:') ? url.slice(7) : './.data/pglite';
  if (dir !== 'memory') (await import('node:fs')).mkdirSync(dir, { recursive: true });
  const db = dir === 'memory' ? new PGlite() : new PGlite(dir);
  await db.waitReady;
  return async (text, params = []) => (await db.query(text, params as any[])).rows as Row[];
}

async function runner(): Promise<Runner> {
  if (!g.__llcDb) g.__llcDb = makeRunner().catch((e) => { g.__llcDb = undefined; throw e; });
  const run = await g.__llcDb;
  if (!g.__llcMigrated) g.__llcMigrated = migrate(run).catch((e) => { g.__llcMigrated = undefined; throw e; });
  await g.__llcMigrated;
  return run;
}

async function migrate(run: Runner) {
  await run(`create table if not exists schema_migrations (id int primary key, name text not null, applied_at timestamptz not null default now())`);
  const done = new Set((await run(`select id from schema_migrations`)).map((r) => Number(r.id)));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    if (m.sql) for (const stmt of m.sql.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await run(stmt);
    if (m.run) await m.run(run);
    await run(`insert into schema_migrations (id, name) values ($1, $2) on conflict do nothing`, [m.id, m.name]);
  }
}

export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const run = await runner();
  return (await run(text, params)) as T[];
}

export async function one<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export function dbKind() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  return url && !url.startsWith('pglite:') ? 'Postgres (Neon)' : 'Local PGlite (development only)';
}
