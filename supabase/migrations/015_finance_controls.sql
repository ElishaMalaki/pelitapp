-- Close the previous finance table's broad member policies. Historical rows stay intact.
drop policy if exists finance_transactions_member_read on public.finance_transactions;
drop policy if exists finance_transactions_member_create on public.finance_transactions;
create policy finance_transactions_finance_read on public.finance_transactions for select to authenticated
  using (public.has_finance_permission(farm_id,'view'));
create policy finance_transactions_finance_create on public.finance_transactions for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid());

drop policy if exists finance_permissions_read on public.finance_permissions;
create policy finance_permissions_read on public.finance_permissions for select to authenticated
  using (public.is_farm_owner(farm_id) or user_id=auth.uid());

create table public.finance_bank_statement_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  account_id uuid not null,
  statement_date date not null,
  amount numeric(16,2) not null check (amount <> 0),
  reference text,
  description text,
  matched_journal_line_id uuid unique references public.journal_lines(id),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (account_id,farm_id) references public.accounting_accounts(id,farm_id)
);
create index on public.finance_bank_statement_lines(farm_id,account_id,statement_date);
alter table public.finance_bank_statement_lines enable row level security;
create policy finance_bank_statement_read on public.finance_bank_statement_lines for select to authenticated
  using (public.has_finance_permission(farm_id,'view'));
create policy finance_bank_statement_create on public.finance_bank_statement_lines for insert to authenticated
  with check (public.has_finance_permission(farm_id,'manage') and created_by=auth.uid() and matched_journal_line_id is null
    and exists(select 1 from public.accounting_accounts a where a.id=account_id and a.farm_id=finance_bank_statement_lines.farm_id and a.subtype in ('bank','mobile_money')));
create trigger finance_bank_statement_audit after insert or update or delete on public.finance_bank_statement_lines
for each row execute function public.finance_audit_change();

create function public.finance_match_bank_line(p_statement uuid,p_journal_line uuid) returns void
language plpgsql security definer set search_path=public as $$
declare s public.finance_bank_statement_lines%rowtype; l public.journal_lines%rowtype;
begin
  select * into s from public.finance_bank_statement_lines where id=p_statement for update;
  if not found or not public.has_finance_permission(s.farm_id,'manage') then raise exception 'Reconciliation permission required'; end if;
  if s.matched_journal_line_id is not null then raise exception 'Statement line already matched'; end if;
  select * into l from public.journal_lines where id=p_journal_line;
  if not found or l.farm_id<>s.farm_id or l.account_id<>s.account_id or l.debit-l.credit<>s.amount or
    not exists(select 1 from public.journal_entries j where j.id=l.journal_id and j.status='posted') then
    raise exception 'Choose a posted movement for this account and amount';
  end if;
  update public.finance_bank_statement_lines set matched_journal_line_id=l.id where id=s.id;
end $$;
revoke all on function public.finance_match_bank_line(uuid,uuid) from public;
grant execute on function public.finance_match_bank_line(uuid,uuid) to authenticated;

create function public.finance_unmatch_bank_line(p_statement uuid) returns void
language plpgsql security definer set search_path=public as $$
declare s public.finance_bank_statement_lines%rowtype;
begin
  select * into s from public.finance_bank_statement_lines where id=p_statement for update;
  if not found or not public.has_finance_permission(s.farm_id,'manage') then raise exception 'Reconciliation permission required'; end if;
  if s.matched_journal_line_id is null then raise exception 'Statement line is not matched'; end if;
  update public.finance_bank_statement_lines set matched_journal_line_id=null where id=s.id;
end $$;
revoke all on function public.finance_unmatch_bank_line(uuid) from public;
grant execute on function public.finance_unmatch_bank_line(uuid) to authenticated;

create function public.finance_prevent_reconciled_reversal() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if old.status='posted' and new.status='reversed' and exists (
    select 1 from public.finance_bank_statement_lines s
    join public.journal_lines l on l.id=s.matched_journal_line_id
    where l.journal_id=old.id
  ) then
    raise exception 'Unmatch reconciled statement lines before reversing this journal';
  end if;
  return new;
end $$;
create trigger journal_reconciliation_guard before update of status on public.journal_entries
for each row execute function public.finance_prevent_reconciled_reversal();
