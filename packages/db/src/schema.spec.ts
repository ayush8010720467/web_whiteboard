import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './client';
import { loadMigrations } from './loadMigrations';
import { applyMigrations } from './migrate';
import { canConnect, resetDatabase, TEST_DATABASE_URL } from './testing';

const reachable = await canConnect(TEST_DATABASE_URL);

describe.skipIf(!reachable)('core schema (Phase 3 tables)', () => {
  const sql = createDb(TEST_DATABASE_URL, { max: 2 });

  beforeAll(async () => {
    await resetDatabase(sql);
    await applyMigrations(sql, await loadMigrations());
  });

  afterAll(async () => {
    await sql.end({ timeout: 2 });
  });

  async function seedUser(email = 'ada@example.com') {
    const [user] = await sql`
      insert into users (email, name, auth_provider)
      values (${email}, 'Ada', 'github') returning *
    `;
    return user;
  }

  async function seedWorkspace(ownerId: string, slug = 'acme') {
    const [ws] = await sql`
      insert into workspaces (name, slug, owner_id)
      values ('Acme', ${slug}, ${ownerId}) returning *
    `;
    return ws;
  }

  it('creates the full hierarchy: user → workspace → member → project → board', async () => {
    const user = await seedUser();
    expect(user?.id).toBeTruthy();
    expect(user?.created_at).toBeInstanceOf(Date);

    const ws = await seedWorkspace(user?.id);
    expect(ws?.plan).toBe('free');

    await sql`insert into workspace_members (workspace_id, user_id, role)
              values (${ws?.id}, ${user?.id}, 'owner')`;

    const [project] = await sql`
      insert into projects (workspace_id, name) values (${ws?.id}, 'Diagrams') returning *
    `;
    const [board] = await sql`
      insert into boards (project_id, name, created_by)
      values (${project?.id}, 'Auth flow', ${user?.id}) returning *
    `;
    expect(board?.share_token).toBeTruthy();
    expect(board?.is_public).toBe(false);
  });

  it('rejects duplicate user emails and workspace slugs', async () => {
    const user = await seedUser('dup@example.com');
    await expect(seedUser('dup@example.com')).rejects.toThrow(/duplicate key/);
    await seedWorkspace(user?.id, 'dup-slug');
    await expect(seedWorkspace(user?.id, 'dup-slug')).rejects.toThrow(/duplicate key/);
  });

  it('gives boards unique share tokens by default', async () => {
    const user = await seedUser('tokens@example.com');
    const ws = await seedWorkspace(user?.id, 'tokens');
    const [project] = await sql`
      insert into projects (workspace_id, name) values (${ws?.id}, 'P') returning *
    `;
    const [a] = await sql`
      insert into boards (project_id, name, created_by)
      values (${project?.id}, 'A', ${user?.id}) returning share_token
    `;
    const [b] = await sql`
      insert into boards (project_id, name, created_by)
      values (${project?.id}, 'B', ${user?.id}) returning share_token
    `;
    expect(a?.share_token).not.toBe(b?.share_token);
  });

  it('cascades workspace deletion through projects, boards and members', async () => {
    const user = await seedUser('cascade@example.com');
    const ws = await seedWorkspace(user?.id, 'cascade');
    await sql`insert into workspace_members (workspace_id, user_id, role)
              values (${ws?.id}, ${user?.id}, 'owner')`;
    const [project] = await sql`
      insert into projects (workspace_id, name) values (${ws?.id}, 'P') returning *
    `;
    const [board] = await sql`
      insert into boards (project_id, name, created_by)
      values (${project?.id}, 'B', ${user?.id}) returning *
    `;
    await sql`insert into board_versions (board_id, label, created_by)
              values (${board?.id}, 'v1', ${user?.id})`;

    await sql`delete from workspaces where id = ${ws?.id}`;

    expect(await sql`select 1 from projects where id = ${project?.id}`).toHaveLength(0);
    expect(await sql`select 1 from boards where id = ${board?.id}`).toHaveLength(0);
    expect(await sql`select 1 from workspace_members where workspace_id = ${ws?.id}`).toHaveLength(
      0,
    );
    // The user account itself survives.
    expect(await sql`select 1 from users where id = ${user?.id}`).toHaveLength(1);
  });

  it('soft-deletes boards via deleted_at (trash), keeping the row', async () => {
    const user = await seedUser('trash@example.com');
    const ws = await seedWorkspace(user?.id, 'trash');
    const [project] = await sql`
      insert into projects (workspace_id, name) values (${ws?.id}, 'P') returning *
    `;
    const [board] = await sql`
      insert into boards (project_id, name, created_by)
      values (${project?.id}, 'B', ${user?.id}) returning *
    `;
    await sql`update boards set deleted_at = now() where id = ${board?.id}`;
    const [row] = await sql`select deleted_at from boards where id = ${board?.id}`;
    expect(row?.deleted_at).toBeInstanceOf(Date);
  });

  it('stores api keys per user with unique hashes (MCP auth)', async () => {
    const user = await seedUser('keys@example.com');
    const ws = await seedWorkspace(user?.id, 'keys');
    await sql`insert into api_keys (user_id, workspace_id, hashed_key, name, scopes)
              values (${user?.id}, ${ws?.id}, 'hash-1', 'CLI', ${['boards:read', 'boards:write']})`;
    await expect(
      sql`insert into api_keys (user_id, workspace_id, hashed_key, name, scopes)
          values (${user?.id}, ${ws?.id}, 'hash-1', 'Other', ${['boards:read']})`,
    ).rejects.toThrow(/duplicate key/);
  });
});
