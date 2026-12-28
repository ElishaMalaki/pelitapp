create table if not exists public.livestock_animals (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  record_type text not null default 'individual' check (record_type in ('individual', 'group')),
  species_name text not null check (char_length(trim(species_name)) between 2 and 120),
  identifier text,
  sex text check (sex in ('female', 'male', 'unknown')),
  status text not null default 'active' check (status in ('active', 'sold', 'deceased', 'transferred')),
  quantity integer not null default 1 check (quantity > 0),
  acquired_on date,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists livestock_animals_farm_idx on public.livestock_animals(farm_id, status);

alter table public.livestock_animals enable row level security;

create policy livestock_member_read on public.livestock_animals for select using (public.is_farm_member(farm_id));
create policy livestock_member_create on public.livestock_animals for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy livestock_manager_update on public.livestock_animals for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = livestock_animals.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
