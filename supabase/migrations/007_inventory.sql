create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  category text,
  unit text not null check (unit in ('kg', 'litre', 'bag', 'piece', 'crate', 'other')),
  reorder_level numeric(14, 3) check (reorder_level is null or reorder_level >= 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (farm_id, name)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  movement_type text not null check (movement_type in ('receipt', 'usage', 'adjustment', 'wastage', 'transfer_in', 'transfer_out')),
  quantity numeric(14, 3) not null check (quantity > 0),
  movement_date date not null default current_date,
  reference text,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists inventory_items_farm_idx on public.inventory_items(farm_id);
create index if not exists inventory_movements_item_idx on public.inventory_movements(item_id, movement_date desc);

alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;

create policy inventory_items_member_read on public.inventory_items for select using (public.is_farm_member(farm_id));
create policy inventory_items_member_create on public.inventory_items for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
create policy inventory_items_manager_update on public.inventory_items for update using (public.is_farm_owner(farm_id) or exists (select 1 from public.memberships where farm_id = inventory_items.farm_id and user_id = auth.uid() and role = 'manager' and status = 'active'));

create policy inventory_movements_member_read on public.inventory_movements for select using (public.is_farm_member(farm_id));
create policy inventory_movements_member_create on public.inventory_movements for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
