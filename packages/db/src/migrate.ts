import type { Sql } from './client';

export interface Migration {
  /** File name — ordering key. Must be stable forever once applied. */
  name: string;
  sql: string;
}

/**
 * Apply pending migrations in name order. Each migration runs in its own
 * transaction together with its `schema_migrations` record, so a failure
 * leaves earlier migrations committed and the failing one fully rolled back.
 * Returns the names applied by this call.
 */
export async function applyMigrations(
  sql: Sql,
  migrations: readonly Migration[],
): Promise<string[]> {
  await sql`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `;

  const done = new Set(
    (await sql`select name from schema_migrations`).map((row) => row.name as string),
  );

  const pending = [...migrations]
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .filter((migration) => !done.has(migration.name));

  const applied: string[] = [];
  for (const migration of pending) {
    await sql.begin(async (tx) => {
      await tx.unsafe(migration.sql);
      await tx`insert into schema_migrations (name) values (${migration.name})`;
    });
    applied.push(migration.name);
  }
  return applied;
}
