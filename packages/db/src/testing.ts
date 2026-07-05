import postgres from 'postgres';

/** Test database URL — dedicated DB, wiped by specs. Never point this at dev data. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://localhost:5432/whiteboard_test';

/** Probe connectivity so suites can skip (not fail) on machines without Postgres. */
export async function canConnect(url: string): Promise<boolean> {
  const sql = postgres(url, { max: 1, connect_timeout: 2, onnotice: () => {} });
  try {
    await sql`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** Drop every table in the public schema — each suite starts from a blank slate. */
export async function resetDatabase(sql: postgres.Sql): Promise<void> {
  await sql.unsafe('drop schema public cascade; create schema public;');
}
