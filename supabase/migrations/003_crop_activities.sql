create table if not exists public.crop_activities (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  crop_cycle_id uuid not null references public.crop_cycles(id) on delete cascade,
  activity_type text not null check (activity_type in ('planting', 'weeding', 'fertilising', 'spraying', 'irrigation', 'scouting', 'other')),
  activity_date date not null default current_date,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists crop_activities_farm_idx on public.crop_activities(farm_id, activity_date desc);
create index if not exists crop_activities_cycle_idx on public.crop_activities(crop_cycle_id, activity_date desc);

alter table public.crop_activities enable row level security;

create policy crop_activities_member_read on public.crop_activities for select using (public.is_farm_member(farm_id));
create policy crop_activities_member_create on public.crop_activities for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy crop_activities_manager_update on public.crop_activities for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = crop_activities.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));
