create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  language text not null default 'en' check (language in ('en', 'sw')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  type text not null check (type in ('crop', 'livestock', 'mixed')),
  country_code text not null default 'TZ',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'worker', 'adviser')),
  status text not null default 'active' check (status in ('active', 'invited', 'suspended')),
  created_at timestamptz not null default now(),
  unique (farm_id, user_id)
);

create index if not exists memberships_user_idx on public.memberships(user_id, status);
create index if not exists memberships_farm_idx on public.memberships(farm_id, status);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_farm_member(target_farm_id uuid)
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.memberships where farm_id = target_farm_id and user_id = auth.uid() and status = 'active');
$$;

create or replace function public.is_farm_owner(target_farm_id uuid)
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.memberships where farm_id = target_farm_id and user_id = auth.uid() and role = 'owner' and status = 'active');
$$;

alter table public.profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.farms enable row level security;
alter table public.memberships enable row level security;

create policy profiles_self_select on public.profiles for select using (id = auth.uid());
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy organisations_create on public.organisations for insert with check (created_by = auth.uid());
create policy organisations_member_read on public.organisations for select using (
  exists (select 1 from public.memberships m where m.organisation_id = organisations.id and m.user_id = auth.uid() and m.status = 'active')
);

create policy farms_create on public.farms for insert with check (created_by = auth.uid());
create policy farms_member_read on public.farms for select using (public.is_farm_member(id));
create policy farms_owner_update on public.farms for update using (public.is_farm_owner(id)) with check (public.is_farm_owner(id));

create policy memberships_self_or_owner_read on public.memberships for select using (
  user_id = auth.uid() or public.is_farm_owner(farm_id)
);
create policy memberships_initial_owner_create on public.memberships for insert with check (
  (user_id = auth.uid() and role = 'owner' and exists (select 1 from public.farms f where f.id = farm_id and f.created_by = auth.uid()))
  or public.is_farm_owner(farm_id)
);
create policy memberships_owner_update on public.memberships for update using (public.is_farm_owner(farm_id)) with check (public.is_farm_owner(farm_id));
create policy memberships_owner_delete on public.memberships for delete using (public.is_farm_owner(farm_id));
