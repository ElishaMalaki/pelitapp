create table if not exists public.crop_harvests (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  crop_cycle_id uuid not null references public.crop_cycles(id) on delete cascade,
  harvest_date date not null default current_date,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit text not null check (unit in ('kg', 'tonne', 'bag', 'crate', 'litre', 'other')),
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists crop_harvests_farm_idx on public.crop_harvests(farm_id, harvest_date desc);
create index if not exists crop_harvests_cycle_idx on public.crop_harvests(crop_cycle_id, harvest_date desc);

alter table public.crop_harvests enable row level security;

create policy crop_harvests_member_read on public.crop_harvests for select using (public.is_farm_member(farm_id));
create policy crop_harvests_member_create on public.crop_harvests for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy crop_harvests_manager_update on public.crop_harvests for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = crop_harvests.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
