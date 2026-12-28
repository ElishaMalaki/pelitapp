create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  category text not null check (char_length(trim(category)) between 2 and 80),
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  transaction_date date not null default current_date,
  description text,
  reference text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists finance_transactions_farm_date_idx on public.finance_transactions(farm_id, transaction_date desc);
alter table public.finance_transactions enable row level security;
create policy finance_transactions_member_read on public.finance_transactions for select using (public.is_farm_member(farm_id));
create policy finance_transactions_member_create on public.finance_transactions for insert with check (public.is_farm_member(farm_id) and created_by = auth.uid());
