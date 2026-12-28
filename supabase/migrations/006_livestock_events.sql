create table if not exists public.livestock_events (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid not null references public.livestock_animals(id) on delete cascade,
  event_type text not null check (event_type in ('health', 'weight', 'breeding', 'lifecycle', 'other')),
  event_date date not null default current_date,
  weight numeric(12, 3) check (weight is null or weight > 0),
  weight_unit text check (weight_unit is null or weight_unit in ('kg', 'lb')),
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists livestock_events_farm_idx on public.livestock_events(farm_id, event_date desc);
create index if not exists livestock_events_animal_idx on public.livestock_events(animal_id, event_date desc);

alter table public.livestock_events enable row level security;

create policy livestock_events_member_read on public.livestock_events for select using (public.is_farm_member(farm_id));
create policy livestock_events_member_create on public.livestock_events for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy livestock_events_manager_update on public.livestock_events for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = livestock_events.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
