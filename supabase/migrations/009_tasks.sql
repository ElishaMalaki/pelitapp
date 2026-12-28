create table if not exists public.farm_tasks (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  category text,
  due_date date,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists farm_tasks_farm_due_idx on public.farm_tasks(farm_id, status, due_date);
alter table public.farm_tasks enable row level security;
create policy farm_tasks_member_read on public.farm_tasks for select using (public.is_farm_member(farm_id));
create policy farm_tasks_member_create on public.farm_tasks for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy farm_tasks_member_update on public.farm_tasks for update using (public.is_farm_member(farm_id));
