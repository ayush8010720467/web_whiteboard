import { createDb } from './client';
import { loadMigrations } from './loadMigrations';
import { applyMigrations } from './migrate';

const url = process.env.DATABASE_URL ?? 'postgres://localhost:5432/whiteboard_dev';
const sql = createDb(url, { max: 1 });

try {
  const applied = await applyMigrations(sql, await loadMigrations());
  const target = new URL(url);
  console.log(
    applied.length
      ? `applied ${applied.length} migration(s) to ${target.host}${target.pathname}: ${applied.join(', ')}`
      : `${target.host}${target.pathname} is up to date`,
  );
} finally {
  await sql.end({ timeout: 2 });
}
