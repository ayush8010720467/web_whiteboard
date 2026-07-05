import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from './client';
import { applyMigrations, type Migration } from './migrate';
import { canConnect, resetDatabase, TEST_DATABASE_URL } from './testing';

const reachable = await canConnect(TEST_DATABASE_URL);

describe.skipIf(!reachable)('applyMigrations', () => {
  const sql = createDb(TEST_DATABASE_URL, { max: 2 });

  beforeEach(async () => {
    await resetDatabase(sql);
  });

  afterAll(async () => {
    await sql.end({ timeout: 2 });
  });

  const m = (name: string, body: string): Migration => ({ name, sql: body });

  it('applies migrations in name order and records them', async () => {
    const applied = await applyMigrations(sql, [
      m('0002_add_column.sql', 'alter table demo add column label text;'),
      m('0001_create.sql', 'create table demo (id serial primary key);'),
    ]);
    expect(applied).toEqual(['0001_create.sql', '0002_add_column.sql']);

    const rows = await sql`select name from schema_migrations order by name`;
    expect(rows.map((r) => r.name)).toEqual(['0001_create.sql', '0002_add_column.sql']);
    await sql`insert into demo (label) values ('works')`;
  });

  it('is idempotent — a second run applies nothing', async () => {
    const migrations = [m('0001_create.sql', 'create table demo (id serial primary key);')];
    await applyMigrations(sql, migrations);
    const second = await applyMigrations(sql, migrations);
    expect(second).toEqual([]);
  });

  it('applies only pending migrations when the list grows', async () => {
    await applyMigrations(sql, [m('0001_create.sql', 'create table demo (id int);')]);
    const applied = await applyMigrations(sql, [
      m('0001_create.sql', 'create table demo (id int);'),
      m('0002_more.sql', 'create table demo2 (id int);'),
    ]);
    expect(applied).toEqual(['0002_more.sql']);
  });

  it('rolls back a failing migration atomically and does not record it', async () => {
    await expect(
      applyMigrations(sql, [
        m('0001_bad.sql', 'create table demo (id int); select broken syntax here;'),
      ]),
    ).rejects.toThrow();

    const tables = await sql`
      select table_name from information_schema.tables
      where table_schema = 'public' and table_name = 'demo'
    `;
    expect(tables).toHaveLength(0);
    const recorded = await sql`select name from schema_migrations`;
    expect(recorded).toHaveLength(0);
  });

  it('keeps earlier successful migrations committed when a later one fails', async () => {
    await expect(
      applyMigrations(sql, [
        m('0001_ok.sql', 'create table demo (id int);'),
        m('0002_bad.sql', 'select broken;'),
      ]),
    ).rejects.toThrow();

    const recorded = await sql`select name from schema_migrations`;
    expect(recorded.map((r) => r.name)).toEqual(['0001_ok.sql']);
    await sql`insert into demo values (1)`;
  });
});
