-- =====================================================================
-- Plataforma LMS de Desenvolvimento — schema inicial
-- Supabase Postgres + RLS multiempresa
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('admin', 'manager', 'employee');
exception when duplicate_object then null; end $$;

do $$ begin
  create type publish_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type audience as enum ('employee', 'manager', 'all');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_type as enum ('video', 'audio', 'text', 'image', 'pdf', 'external');
exception when duplicate_object then null; end $$;

do $$ begin
  create type progress_status as enum ('not_started', 'in_progress', 'completed');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------
create table if not exists organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text unique not null,
  logo_initials text,
  accent      text default '#6658d5',
  created_at  timestamptz not null default now()
);

create table if not exists profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  organization_id  uuid references organizations(id) on delete set null,
  full_name        text,
  email            text,
  job_title        text,
  avatar_color     text default '#7467df',
  role             user_role not null default 'employee',
  -- consultoria dona da plataforma: enxerga todas as organizações
  is_platform_admin boolean not null default false,
  manager_id       uuid references profiles(id) on delete set null,
  created_at       timestamptz not null default now()
);

create table if not exists tracks (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  title           text not null,
  description     text,
  audience        audience not null default 'all',
  status          publish_status not null default 'draft',
  tone            text default 'purple',
  created_by      uuid references profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists modules (
  id          uuid primary key default gen_random_uuid(),
  track_id    uuid not null references tracks(id) on delete cascade,
  title       text not null,
  description text,
  order_index int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists contents (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  module_id       uuid references modules(id) on delete cascade,
  title           text not null,
  description     text,
  type            content_type not null default 'video',
  body_text       text,
  storage_path    text,
  external_url    text,
  cover_color     text default 'coral',
  tag             text,
  duration_seconds int default 0,
  order_index     int not null default 0,
  status          publish_status not null default 'draft',
  created_by      uuid references profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists user_progress (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references profiles(id) on delete cascade,
  content_id            uuid not null references contents(id) on delete cascade,
  status                progress_status not null default 'not_started',
  progress_percent      int not null default 0 check (progress_percent between 0 and 100),
  last_position_seconds int not null default 0,
  completed_at          timestamptz,
  updated_at            timestamptz not null default now(),
  unique (user_id, content_id)
);

create table if not exists favorites (
  user_id    uuid not null references profiles(id) on delete cascade,
  content_id uuid not null references contents(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, content_id)
);

create table if not exists certificates (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  track_id   uuid not null references tracks(id) on delete cascade,
  issued_at  timestamptz not null default now(),
  unique (user_id, track_id)
);

create index if not exists idx_profiles_org      on profiles(organization_id);
create index if not exists idx_tracks_org        on tracks(organization_id);
create index if not exists idx_modules_track     on modules(track_id, order_index);
create index if not exists idx_contents_module   on contents(module_id, order_index);
create index if not exists idx_contents_org      on contents(organization_id);
create index if not exists idx_progress_user     on user_progress(user_id);

-- ---------------------------------------------------------------------
-- Helpers SECURITY DEFINER
-- Evitam recursão de RLS ao ler o perfil do usuário autenticado.
-- ---------------------------------------------------------------------
create or replace function auth_org_id() returns uuid
language sql stable security definer set search_path = public as $$
  select organization_id from profiles where id = auth.uid()
$$;

create or replace function auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function auth_is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_platform_admin from profiles where id = auth.uid()), false)
$$;

-- Vê a organização? (platform admin vê todas)
create or replace function can_see_org(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth_is_platform_admin() or org = auth_org_id()
$$;

-- Administra a organização?
create or replace function can_manage_org(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth_is_platform_admin() or (org = auth_org_id() and auth_role() = 'admin')
$$;

-- ---------------------------------------------------------------------
-- Cria perfil automaticamente no signup
-- ---------------------------------------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, organization_id, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'organization_id', '')::uuid,
    coalesce((new.raw_user_meta_data ->> 'role')::user_role, 'employee')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table organizations  enable row level security;
alter table profiles       enable row level security;
alter table tracks         enable row level security;
alter table modules        enable row level security;
alter table contents       enable row level security;
alter table user_progress  enable row level security;
alter table favorites      enable row level security;
alter table certificates   enable row level security;

-- organizations
drop policy if exists org_select on organizations;
create policy org_select on organizations for select to authenticated
  using (can_see_org(id));

drop policy if exists org_write on organizations;
create policy org_write on organizations for all to authenticated
  using (auth_is_platform_admin()) with check (auth_is_platform_admin());

-- profiles
drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or can_see_org(organization_id));

drop policy if exists profiles_update_self on profiles;
create policy profiles_update_self on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_admin_write on profiles;
create policy profiles_admin_write on profiles for all to authenticated
  using (can_manage_org(organization_id)) with check (can_manage_org(organization_id));

-- tracks: todos da org leem as publicadas; admin lê/escreve tudo
drop policy if exists tracks_select on tracks;
create policy tracks_select on tracks for select to authenticated
  using (can_see_org(organization_id) and (status = 'published' or can_manage_org(organization_id)));

drop policy if exists tracks_write on tracks;
create policy tracks_write on tracks for all to authenticated
  using (can_manage_org(organization_id)) with check (can_manage_org(organization_id));

-- modules: herdam da trilha
drop policy if exists modules_select on modules;
create policy modules_select on modules for select to authenticated
  using (exists (select 1 from tracks t where t.id = track_id
                 and can_see_org(t.organization_id)
                 and (t.status = 'published' or can_manage_org(t.organization_id))));

drop policy if exists modules_write on modules;
create policy modules_write on modules for all to authenticated
  using (exists (select 1 from tracks t where t.id = track_id and can_manage_org(t.organization_id)))
  with check (exists (select 1 from tracks t where t.id = track_id and can_manage_org(t.organization_id)));

-- contents
drop policy if exists contents_select on contents;
create policy contents_select on contents for select to authenticated
  using (can_see_org(organization_id) and (status = 'published' or can_manage_org(organization_id)));

drop policy if exists contents_write on contents;
create policy contents_write on contents for all to authenticated
  using (can_manage_org(organization_id)) with check (can_manage_org(organization_id));

-- user_progress: dono escreve; gestor e admin leem quem está sob sua alçada
drop policy if exists progress_own on user_progress;
create policy progress_own on user_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists progress_oversight on user_progress;
create policy progress_oversight on user_progress for select to authenticated
  using (exists (select 1 from profiles p where p.id = user_id
                 and (can_manage_org(p.organization_id)
                      or (auth_role() = 'manager' and p.manager_id = auth.uid()))));

-- favorites
drop policy if exists favorites_own on favorites;
create policy favorites_own on favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- certificates
drop policy if exists certificates_own on certificates;
create policy certificates_own on certificates for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists certificates_oversight on certificates;
create policy certificates_oversight on certificates for select to authenticated
  using (exists (select 1 from profiles p where p.id = user_id
                 and (can_manage_org(p.organization_id)
                      or (auth_role() = 'manager' and p.manager_id = auth.uid()))));

-- ---------------------------------------------------------------------
-- Storage: bucket privado, acesso por signed URL
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('lms-content', 'lms-content', false, 2147483648)
on conflict (id) do nothing;

-- Caminho dos arquivos: {organization_id}/{content_id}/{arquivo}
drop policy if exists lms_content_read on storage.objects;
create policy lms_content_read on storage.objects for select to authenticated
  using (bucket_id = 'lms-content' and can_see_org((storage.foldername(name))[1]::uuid));

drop policy if exists lms_content_write on storage.objects;
create policy lms_content_write on storage.objects for insert to authenticated
  with check (bucket_id = 'lms-content' and can_manage_org((storage.foldername(name))[1]::uuid));

drop policy if exists lms_content_update on storage.objects;
create policy lms_content_update on storage.objects for update to authenticated
  using (bucket_id = 'lms-content' and can_manage_org((storage.foldername(name))[1]::uuid));

drop policy if exists lms_content_delete on storage.objects;
create policy lms_content_delete on storage.objects for delete to authenticated
  using (bucket_id = 'lms-content' and can_manage_org((storage.foldername(name))[1]::uuid));
