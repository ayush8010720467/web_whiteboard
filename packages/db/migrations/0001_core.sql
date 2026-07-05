-- Phase 3 core tables (PRODUCT_PLAN.md §6.2).
-- Hierarchy: User ──< WorkspaceMember >── Workspace ──< Project ──< Board ──< BoardVersion

create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null,
  avatar_url    text,
  auth_provider text not null check (auth_provider in ('google', 'github', 'magic-link', 'password')),
  created_at    timestamptz not null default now()
);

create table workspaces (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  slug               text not null unique,
  owner_id           uuid not null references users (id) on delete restrict,
  plan               text not null default 'free' check (plan in ('free', 'pro', 'team')),
  stripe_customer_id text,
  created_at         timestamptz not null default now()
);

create table workspace_members (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  user_id      uuid not null references users (id) on delete cascade,
  role         text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table projects (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name         text not null,
  emoji        text,
  color        text,
  sort_order   integer not null default 0,
  archived_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index projects_workspace_idx on projects (workspace_id);

create table boards (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects (id) on delete cascade,
  name          text not null,
  thumbnail_url text,
  -- Yjs document snapshot; the live doc syncs over the websocket relay.
  doc_state     bytea,
  is_public     boolean not null default false,
  share_token   text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_by    uuid references users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index boards_project_idx on boards (project_id);

create table board_versions (
  id         uuid primary key default gen_random_uuid(),
  board_id   uuid not null references boards (id) on delete cascade,
  snapshot   bytea,
  label      text,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index board_versions_board_idx on board_versions (board_id);

create table comments (
  id          uuid primary key default gen_random_uuid(),
  board_id    uuid not null references boards (id) on delete cascade,
  element_id  text,
  x           double precision,
  y           double precision,
  body        text not null,
  author_id   uuid references users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index comments_board_idx on comments (board_id);

create table assets (
  id          uuid primary key default gen_random_uuid(),
  board_id    uuid not null references boards (id) on delete cascade,
  kind        text not null,
  storage_key text not null,
  mime        text not null,
  size        bigint not null,
  created_at  timestamptz not null default now()
);
create index assets_board_idx on assets (board_id);

create table api_keys (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  hashed_key   text not null unique,
  name         text not null,
  scopes       text[] not null default '{}',
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);
create index api_keys_user_idx on api_keys (user_id);

create table audit_log (
  id           bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  actor        uuid references users (id) on delete set null,
  action       text not null,
  target       text,
  at           timestamptz not null default now()
);
create index audit_log_workspace_idx on audit_log (workspace_id, at desc);
