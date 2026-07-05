import postgres from 'postgres';

export type Sql = postgres.Sql;

export interface DbOptions {
  /** Pool size. Keep at 1 for CLIs/migrations. */
  max?: number;
  /**
   * Disable for transaction-mode poolers (Neon pooled `-pooler` URLs, pgbouncer)
   * — prepared statements don't survive connection multiplexing there.
   */
  prepare?: boolean;
}

/**
 * One connection factory for every runtime: local Postgres in dev/test,
 * a Neon/Supabase connection string in production. TLS, host and auth all
 * come from the URL — nothing else in the codebase knows which one it is.
 */
export function createDb(url: string, { max = 10, prepare = true }: DbOptions = {}): Sql {
  return postgres(url, { max, prepare, onnotice: () => {} });
}
