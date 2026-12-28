create table if not exists public.fields (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  area numeric(12, 2) check (area is null or area > 0),
  area_unit text not null default 'ha' check (area_unit in ('ha', 'acre', 'sqm')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crop_cycles (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  field_id uuid not null references public.fields(id) on delete cascade,
  crop_name text not null check (char_length(trim(crop_name)) between 2 and 120),
  season_name text,
  planted_on date,
  status text not null default 'planned' check (status in ('planned', 'active', 'harvested', 'closed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists fields_farm_idx on public.fields(farm_id);
create index if not exists crop_cycles_farm_idx on public.crop_cycles(farm_id, status);

alter table public.fields enable row level security;
alter table public.crop_cycles enable row level security;

create policy fields_member_read on public.fields for select using (public.is_farm_member(farm_id));
create policy fields_member_create on public.fields for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy fields_manager_update on public.fields for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = fields.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
create policy fields_owner_delete on public.fields for delete using (public.is_farm_owner(farm_id));

create policy crop_cycles_member_read on public.crop_cycles for select using (public.is_farm_member(farm_id));
create policy crop_cycles_member_create on public.crop_cycles for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy crop_cycles_manager_update on public.crop_cycles for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = crop_cycles.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
