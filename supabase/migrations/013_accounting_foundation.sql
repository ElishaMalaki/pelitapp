-- Financial records are scoped to a farm and are never seeded with example amounts.
-- Run after 001-012. Monetary postings use one farm currency per journal.
create table public.finance_permissions (
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  can_record boolean not null default false,
  can_approve boolean not null default false,
  can_post boolean not null default false,
  can_manage boolean not null default false,
  can_export boolean not null default false,
  primary key (farm_id, user_id)
);

create function public.has_finance_permission(p_farm uuid, p_action text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_farm_owner(p_farm) or exists (
    select 1 from public.finance_permissions p
    join public.memberships m on m.farm_id = p.farm_id and m.user_id = p.user_id
    where p.farm_id = p_farm and p.user_id = auth.uid() and m.status = 'active'
      and case p_action
        when 'record' then p.can_record
        when 'approve' then p.can_approve
        when 'post' then p.can_post
        when 'manage' then p.can_manage
        when 'export' then p.can_export
        when 'view' then p.can_record or p.can_approve or p.can_post or p.can_manage or p.can_export
        else false end
  );
$$;
revoke all on function public.has_finance_permission(uuid, text) from public;
grant execute on function public.has_finance_permission(uuid, text) to authenticated;

create table public.finance_settings (
  farm_id uuid primary key references public.farms(id) on delete cascade,
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  separate_approval_from_creator boolean not null default false,
  approval_threshold numeric(16,2) check (approval_threshold >= 0),
  valuation_policy text,
  updated_at timestamptz not null default now()
);
create table public.accounting_periods (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'open' check (status in ('open','closed')),
  closed_by uuid references auth.users(id),
  closed_at timestamptz,
  unique (farm_id, starts_on, ends_on),
  check (starts_on <= ends_on)
);
create table public.accounting_accounts (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  code text not null check (char_length(trim(code)) between 1 and 24),
  name text not null check (char_length(trim(name)) between 2 and 120),
  category text not null check (category in ('asset','liability','equity','income','expense')),
  subtype text,
  parent_id uuid,
  description text,
  active boolean not null default true,
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (farm_id, code), unique (id, farm_id),
  foreign key (parent_id, farm_id) references public.accounting_accounts(id, farm_id),
  check (subtype not in ('cash','bank','mobile_money','receivable','livestock','inventory','fixed_asset') or category='asset'),
  check (subtype <> 'payable' or category='liability')
);
alter table public.livestock_animals add constraint livestock_animals_id_farm_unique unique (id, farm_id);
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  journal_number bigint generated always as identity,
  entry_date date not null,
  entry_type text not null default 'manual' check (entry_type in ('manual','opening','adjustment','accrual','depreciation','reclassification','reversal','invoice','bill','receipt','payment','transfer','loan','valuation')),
  description text not null check (char_length(trim(description)) >= 3),
  reference text,
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','submitted','approved','posted','rejected','reversed')),
  source_type text,
  source_id uuid,
  reversal_of uuid references public.journal_entries(id),
  attachment_path text,
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  posted_by uuid references auth.users(id),
  posted_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  unique (id, farm_id)
);
create unique index journal_document_source_unique on public.journal_entries(farm_id, source_type, source_id)
  where source_type in ('invoice','bill');
create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null,
  journal_id uuid not null,
  account_id uuid not null,
  animal_id uuid,
  description text,
  debit numeric(16,2) not null default 0 check (debit >= 0),
  credit numeric(16,2) not null default 0 check (credit >= 0),
  created_at timestamptz not null default now(),
  foreign key (journal_id, farm_id) references public.journal_entries(id, farm_id) on delete cascade,
  foreign key (account_id, farm_id) references public.accounting_accounts(id, farm_id),
  foreign key (animal_id, farm_id) references public.livestock_animals(id, farm_id),
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);
create index on public.journal_entries(farm_id, entry_date desc);
create index on public.journal_lines(farm_id, account_id);

create table public.finance_parties (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  party_number bigint generated always as identity,
  kind text not null check (kind in ('customer','supplier')),
  name text not null check (char_length(trim(name)) between 2 and 160),
  phone text, email text, address text, party_type text,
  credit_limit numeric(16,2) check (credit_limit >= 0),
  payment_terms_days integer not null default 0 check (payment_terms_days between 0 and 3650),
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id, farm_id)
);
create table public.finance_documents (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  document_number bigint generated always as identity,
  kind text not null check (kind in ('invoice','bill')),
  party_id uuid not null,
  external_number text,
  document_date date not null,
  due_date date not null,
  description text,
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft','submitted','approved','issued','rejected','cancelled','written_off')),
  attachment_path text,
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  issued_journal_id uuid references public.journal_entries(id),
  rejection_reason text,
  created_at timestamptz not null default now(),
  foreign key (party_id, farm_id) references public.finance_parties(id, farm_id),
  unique (id, farm_id),
  check (due_date >= document_date)
);
create unique index finance_supplier_invoice_unique on public.finance_documents(farm_id, party_id, lower(external_number)) where kind = 'bill' and external_number is not null and status <> 'cancelled';
create table public.finance_document_lines (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null,
  document_id uuid not null,
  account_id uuid not null,
  animal_id uuid,
  description text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(16,2) not null check (unit_price >= 0),
  discount numeric(16,2) not null default 0 check (discount >= 0),
  tax numeric(16,2) not null default 0 check (tax >= 0),
  foreign key (document_id, farm_id) references public.finance_documents(id, farm_id) on delete cascade,
  foreign key (account_id, farm_id) references public.accounting_accounts(id, farm_id),
  foreign key (animal_id, farm_id) references public.livestock_animals(id, farm_id),
  check (discount <= round(quantity * unit_price, 2))
);
create table public.finance_payments (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null,
  document_id uuid not null,
  journal_id uuid not null references public.journal_entries(id),
  payment_date date not null,
  amount numeric(16,2) not null check (amount > 0),
  reference text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (document_id, farm_id) references public.finance_documents(id, farm_id)
);
create view public.finance_document_balances with (security_invoker = true) as
select d.id, d.farm_id, d.kind, d.party_id, d.document_number, d.document_date, d.due_date, d.currency, d.status,
  coalesce(l.total,0) as total,
  coalesce(p.paid,0) as paid,
  coalesce(l.total,0)-coalesce(p.paid,0) as outstanding,
  case when d.status<>'issued' then d.status
    when coalesce(p.paid,0)>=coalesce(l.total,0) then 'paid'
    when coalesce(p.paid,0)>0 then 'partially paid'
    when d.due_date<current_date then 'overdue'
    else 'issued' end as payment_status
from public.finance_documents d
left join (select document_id, sum(round(quantity*unit_price,2)-discount+tax) total from public.finance_document_lines group by document_id) l on l.document_id=d.id
left join (select p.document_id, sum(p.amount) paid from public.finance_payments p
  join public.journal_entries j on j.id=p.journal_id and j.status='posted' group by p.document_id) p on p.document_id=d.id;

create table public.finance_budgets (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null, starts_on date not null, ends_on date not null,
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected')),
  created_by uuid not null references auth.users(id), approved_by uuid references auth.users(id),
  check (starts_on <= ends_on), unique (id, farm_id)
);
create table public.finance_budget_lines (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null,
  budget_id uuid not null, account_id uuid not null, amount numeric(16,2) not null check (amount >= 0),
  foreign key (budget_id, farm_id) references public.finance_budgets(id, farm_id) on delete cascade,
  foreign key (account_id, farm_id) references public.accounting_accounts(id, farm_id),
  unique (budget_id, account_id)
);
create table public.finance_assets (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms(id) on delete cascade,
  code text not null, name text not null, category text not null,
  purchased_on date not null, purchase_price numeric(16,2) not null check (purchase_price >= 0),
  salvage_value numeric(16,2) not null default 0 check (salvage_value >= 0),
  useful_life_months integer not null check (useful_life_months > 0),
  depreciation_method text not null default 'straight_line' check (depreciation_method = 'straight_line'),
  supplier_id uuid, location text, condition text, status text not null default 'active' check (status in ('active','disposed')),
  asset_account_id uuid not null, depreciation_expense_account_id uuid not null, accumulated_depreciation_account_id uuid not null,
  created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
  unique (farm_id, code), unique (id, farm_id),
  foreign key (supplier_id, farm_id) references public.finance_parties(id, farm_id),
  foreign key (asset_account_id, farm_id) references public.accounting_accounts(id, farm_id),
  foreign key (depreciation_expense_account_id, farm_id) references public.accounting_accounts(id, farm_id),
  foreign key (accumulated_depreciation_account_id, farm_id) references public.accounting_accounts(id, farm_id),
  check (salvage_value <= purchase_price)
);
create table public.finance_loans (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms(id) on delete cascade,
  reference text not null, lender text not null, principal numeric(16,2) not null check (principal > 0),
  annual_interest_rate numeric(8,4) not null check (annual_interest_rate >= 0),
  interest_method text not null default 'simple' check (interest_method in ('simple','reducing')),
  starts_on date not null, matures_on date not null,
  repayment_frequency text not null check (repayment_frequency in ('monthly','quarterly','annual','custom')),
  collateral text, status text not null default 'active' check (status in ('active','closed')),
  liability_account_id uuid not null, interest_account_id uuid not null,
  created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
  unique (farm_id, reference), unique (id, farm_id),
  foreign key (liability_account_id, farm_id) references public.accounting_accounts(id, farm_id),
  foreign key (interest_account_id, farm_id) references public.accounting_accounts(id, farm_id),
  check (matures_on >= starts_on)
);
create table public.finance_loan_repayments (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null,
  loan_id uuid not null, due_on date, paid_on date not null,
  principal numeric(16,2) not null check (principal >= 0), interest numeric(16,2) not null check (interest >= 0),
  journal_id uuid not null references public.journal_entries(id),
  foreign key (loan_id, farm_id) references public.finance_loans(id, farm_id),
  check (principal + interest > 0)
);
create table public.finance_livestock_valuations (
  id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid not null references public.livestock_animals(id),
  valued_on date not null, amount numeric(16,2) not null check (amount >= 0),
  currency text not null default 'TZS' check (currency ~ '^[A-Z]{3}$'),
  method text not null, policy_note text not null,
  status text not null default 'draft' check (status in ('draft','approved')),
  created_by uuid not null references auth.users(id), approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(), unique (animal_id, valued_on)
);
create table public.finance_audit (
  id bigint generated always as identity primary key,
  farm_id uuid not null references public.farms(id) on delete cascade,
  entity text not null, entity_id uuid not null, action text not null,
  actor_id uuid, changed_at timestamptz not null default now(),
  before_state jsonb, after_state jsonb
);

-- One policy pattern for every financial table. No client can directly edit posted data.
do $$ declare t text; begin
  foreach t in array array[
    'finance_permissions','finance_settings','accounting_periods','accounting_accounts',
    'journal_entries','journal_lines','finance_parties','finance_documents',
    'finance_document_lines','finance_payments','finance_budgets','finance_budget_lines',
    'finance_assets','finance_loans','finance_loan_repayments','finance_livestock_valuations','finance_audit'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.has_finance_permission(farm_id, ''view''))', t || '_read', t);
  end loop;
end $$;
create policy finance_permissions_owner_write on public.finance_permissions for all to authenticated
  using (public.is_farm_owner(farm_id)) with check (public.is_farm_owner(farm_id));
create policy finance_settings_owner_write on public.finance_settings for all to authenticated
  using (public.is_farm_owner(farm_id)) with check (public.is_farm_owner(farm_id));
create policy accounting_periods_manage on public.accounting_periods for insert to authenticated
  with check (public.has_finance_permission(farm_id,'manage'));
create policy accounting_accounts_manage on public.accounting_accounts for insert to authenticated
  with check (public.has_finance_permission(farm_id,'manage') and created_by=auth.uid());
create policy finance_parties_record on public.finance_parties for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid());
create policy finance_documents_record on public.finance_documents for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid());
create policy finance_document_lines_record on public.finance_document_lines for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and exists
    (select 1 from public.finance_documents d where d.id=document_id and d.farm_id=finance_document_lines.farm_id and d.status='draft' and d.created_by=auth.uid()));
create policy journal_entries_record on public.journal_entries for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid() and status='draft');
create policy journal_lines_record on public.journal_lines for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and exists
    (select 1 from public.journal_entries j where j.id=journal_id and j.farm_id=journal_lines.farm_id and j.status='draft' and j.created_by=auth.uid()));
create policy finance_budgets_record on public.finance_budgets for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid());
create policy finance_budget_lines_record on public.finance_budget_lines for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and exists
    (select 1 from public.finance_budgets b where b.id=budget_id and b.farm_id=finance_budget_lines.farm_id and b.status='draft' and b.created_by=auth.uid()));
create policy finance_assets_manage on public.finance_assets for insert to authenticated
  with check (public.has_finance_permission(farm_id,'manage') and created_by=auth.uid());
create policy finance_loans_manage on public.finance_loans for insert to authenticated
  with check (public.has_finance_permission(farm_id,'manage') and created_by=auth.uid());
create policy finance_valuations_record on public.finance_livestock_valuations for insert to authenticated
  with check (public.has_finance_permission(farm_id,'record') and created_by=auth.uid()
    and exists (select 1 from public.livestock_animals a where a.id=animal_id and a.farm_id=finance_livestock_valuations.farm_id));

create function public.finance_audit_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if TG_OP='DELETE' then
    insert into public.finance_audit(farm_id,entity,entity_id,action,actor_id,before_state)
    values (old.farm_id,TG_TABLE_NAME,old.id,TG_OP,auth.uid(),to_jsonb(old));
    return old;
  end if;
  insert into public.finance_audit(farm_id,entity,entity_id,action,actor_id,before_state,after_state)
  values (new.farm_id,TG_TABLE_NAME,new.id,TG_OP,auth.uid(),case when TG_OP='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['accounting_accounts','journal_entries','journal_lines','finance_parties','finance_documents','finance_document_lines','finance_payments','finance_budgets','finance_budget_lines','finance_assets','finance_loans','finance_loan_repayments','finance_livestock_valuations'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.finance_audit_change()',t || '_audit',t);
  end loop;
end $$;

create function public.finance_assert_open(p_farm uuid,p_date date) returns void
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.accounting_periods where farm_id=p_farm and status='closed' and p_date between starts_on and ends_on) then
    raise exception 'Accounting period is closed';
  end if;
end $$;
revoke all on function public.finance_assert_open(uuid,date) from public;

create function public.finance_post(p_journal uuid) returns void
language plpgsql security definer set search_path=public as $$
declare j public.journal_entries%rowtype; d numeric; c numeric; n integer;
begin
  select * into j from public.journal_entries where id=p_journal for update;
  if not found or not public.has_finance_permission(j.farm_id,'post') then raise exception 'Not allowed to post this journal'; end if;
  if j.status <> 'approved' then raise exception 'Journal must be approved first'; end if;
  perform public.finance_assert_open(j.farm_id,j.entry_date);
  select coalesce(sum(debit),0),coalesce(sum(credit),0),count(*) into d,c,n from public.journal_lines where journal_id=p_journal;
  if n<2 or d<=0 or d<>c then raise exception 'Journal debits and credits must balance'; end if;
  if exists(select 1 from public.journal_lines l join public.accounting_accounts a on a.id=l.account_id where l.journal_id=p_journal and (not a.active or a.currency<>j.currency)) then
    raise exception 'Journal contains an inactive or different-currency account';
  end if;
  update public.journal_entries set status='posted',posted_by=auth.uid(),posted_at=now() where id=p_journal;
end $$;
revoke all on function public.finance_post(uuid) from public;
grant execute on function public.finance_post(uuid) to authenticated;

create function public.finance_transition(p_entity text,p_id uuid,p_action text,p_reason text default null)
returns void language plpgsql security definer set search_path=public as $$
declare f uuid; s text; creator uuid; total numeric; threshold numeric; separate boolean;
begin
  if p_entity='journal' then
    select farm_id,status,created_by into f,s,creator from public.journal_entries where id=p_id for update;
    select coalesce(sum(debit),0) into total from public.journal_lines where journal_id=p_id;
  elsif p_entity='document' then
    select farm_id,status,created_by into f,s,creator from public.finance_documents where id=p_id for update;
    select coalesce(sum(round(quantity*unit_price,2)-discount+tax),0) into total from public.finance_document_lines where document_id=p_id;
  elsif p_entity='budget' then
    select farm_id,status,created_by into f,s,creator from public.finance_budgets where id=p_id for update;
    select coalesce(sum(amount),0) into total from public.finance_budget_lines where budget_id=p_id;
  elsif p_entity='valuation' then
    select farm_id,status,created_by into f,s,creator from public.finance_livestock_valuations where id=p_id for update;
    select amount into total from public.finance_livestock_valuations where id=p_id;
  else raise exception 'Unsupported finance entity'; end if;
  if f is null then raise exception 'Record not found'; end if;
  if p_action='submit' then
    if s<>'draft' or not public.has_finance_permission(f,'record') or creator<>auth.uid() or total<=0 then raise exception 'Cannot submit this record'; end if;
    s:='submitted';
  elsif p_action in ('approve','reject') then
    if s<>'submitted' or not public.has_finance_permission(f,'approve') then raise exception 'Not allowed to review this record'; end if;
    select separate_approval_from_creator,approval_threshold into separate,threshold from public.finance_settings where farm_id=f;
    if p_action='approve' and creator=auth.uid() and (coalesce(separate,false) or (threshold is not null and total>threshold)) then
      raise exception 'A different approver is required';
    end if;
    if p_action='reject' and nullif(trim(p_reason),'') is null then raise exception 'Rejection reason required'; end if;
    s:=case when p_action='approve' then 'approved' else 'rejected' end;
  else raise exception 'Unsupported action'; end if;
  if p_entity='journal' then update public.journal_entries set status=s,approved_by=case when s='approved' then auth.uid() else approved_by end,rejection_reason=case when s='rejected' then p_reason else null end where id=p_id;
  elsif p_entity='document' then update public.finance_documents set status=s,approved_by=case when s='approved' then auth.uid() else approved_by end,rejection_reason=case when s='rejected' then p_reason else null end where id=p_id;
  elsif p_entity='budget' then update public.finance_budgets set status=s,approved_by=case when s='approved' then auth.uid() else approved_by end where id=p_id;
  else update public.finance_livestock_valuations set status=s,approved_by=case when s='approved' then auth.uid() else approved_by end where id=p_id; end if;
end $$;
revoke all on function public.finance_transition(text,uuid,text,text) from public;
grant execute on function public.finance_transition(text,uuid,text,text) to authenticated;

create function public.finance_reverse(p_journal uuid,p_date date,p_reason text) returns uuid
language plpgsql security definer set search_path=public as $$
declare j public.journal_entries%rowtype; replacement uuid;
begin
  select * into j from public.journal_entries where id=p_journal for update;
  if not found or not public.has_finance_permission(j.farm_id,'post') then raise exception 'Not allowed to reverse'; end if;
  if j.status<>'posted' or nullif(trim(p_reason),'') is null then raise exception 'Posted journal and reason required'; end if;
  if j.source_type in ('invoice','bill') and exists(select 1 from public.finance_payments p join public.journal_entries x on x.id=p.journal_id and x.status='posted' where p.document_id=j.source_id) then
    raise exception 'Reverse document payments before reversing the document';
  end if;
  if j.source_type='asset_purchase' and exists(select 1 from public.journal_entries x where x.farm_id=j.farm_id and x.source_type='depreciation' and x.source_id=j.source_id and x.status='posted') then
    raise exception 'Reverse asset depreciation before acquisition';
  end if;
  if j.source_type='loan_disbursement' and exists(select 1 from public.finance_loan_repayments r join public.journal_entries x on x.id=r.journal_id and x.status='posted' where r.loan_id=j.source_id) then
    raise exception 'Reverse loan repayments before disbursement';
  end if;
  perform public.finance_assert_open(j.farm_id,p_date);
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,reversal_of,created_by,approved_by,posted_by,posted_at)
  values(j.farm_id,p_date,'reversal',p_reason,j.currency,'posted',j.id,auth.uid(),auth.uid(),auth.uid(),now()) returning id into replacement;
  insert into public.journal_lines(farm_id,journal_id,account_id,animal_id,description,debit,credit)
  select farm_id,replacement,account_id,animal_id,description,credit,debit from public.journal_lines where journal_id=j.id;
  update public.journal_entries set status='reversed' where id=j.id;
  if j.source_type in ('invoice','bill') then update public.finance_documents set status='cancelled' where id=j.source_id; end if;
  update public.finance_loans set status='active' where id in
    (select loan_id from public.finance_loan_repayments where journal_id=j.id);
  return replacement;
end $$;
revoke all on function public.finance_reverse(uuid,date,text) from public;
grant execute on function public.finance_reverse(uuid,date,text) to authenticated;

create function public.finance_issue_document(p_document uuid,p_control_account uuid,p_tax_account uuid default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare d public.finance_documents%rowtype; n numeric; t numeric; total numeric; j uuid; l record;
begin
  select * into d from public.finance_documents where id=p_document for update;
  if not found or not public.has_finance_permission(d.farm_id,'post') or d.status<>'approved' then raise exception 'Approved document and posting permission required'; end if;
  perform public.finance_assert_open(d.farm_id,d.document_date);
  if not exists(select 1 from public.accounting_accounts where id=p_control_account and farm_id=d.farm_id and subtype=case when d.kind='invoice' then 'receivable' else 'payable' end and currency=d.currency and active) then
    raise exception 'Choose a matching receivable or payable control account';
  end if;
  select coalesce(sum(round(quantity*unit_price,2)-discount),0),coalesce(sum(tax),0) into n,t from public.finance_document_lines where document_id=p_document;
  total:=n+t;
  if total<=0 then raise exception 'Document has no amount'; end if;
  if t>0 and not exists(select 1 from public.accounting_accounts where id=p_tax_account and farm_id=d.farm_id and currency=d.currency and active and category=case when d.kind='invoice' then 'liability' else 'asset' end) then
    raise exception 'Choose a matching tax account';
  end if;
  if exists(select 1 from public.finance_document_lines x join public.accounting_accounts a on a.id=x.account_id where x.document_id=d.id and (a.farm_id<>d.farm_id or a.currency<>d.currency or not a.active or a.category<>case when d.kind='invoice' then 'income' else 'expense' end)) then
    raise exception 'Document lines need matching active income or expense accounts';
  end if;
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,source_type,source_id,created_by,approved_by,posted_by,posted_at)
  values(d.farm_id,d.document_date,d.kind,coalesce(nullif(d.description,''),d.kind || ' ' || d.document_number),d.currency,'posted',d.kind,d.id,d.created_by,d.approved_by,auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit)
  values(d.farm_id,j,p_control_account,case when d.kind='invoice' then total else 0 end,case when d.kind='bill' then total else 0 end);
  for l in select account_id,animal_id,round(quantity*unit_price,2)-discount net from public.finance_document_lines where document_id=d.id loop
    if l.net>0 then insert into public.journal_lines(farm_id,journal_id,account_id,animal_id,debit,credit)
      values(d.farm_id,j,l.account_id,l.animal_id,case when d.kind='bill' then l.net else 0 end,case when d.kind='invoice' then l.net else 0 end); end if;
  end loop;
  if t>0 then insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit)
    values(d.farm_id,j,p_tax_account,case when d.kind='bill' then t else 0 end,case when d.kind='invoice' then t else 0 end); end if;
  update public.finance_documents set status='issued',issued_journal_id=j where id=d.id;
  return j;
end $$;
revoke all on function public.finance_issue_document(uuid,uuid,uuid) from public;
grant execute on function public.finance_issue_document(uuid,uuid,uuid) to authenticated;

create function public.finance_record_payment(p_document uuid,p_cash_account uuid,p_control_account uuid,p_amount numeric,p_date date,p_reference text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare d public.finance_documents%rowtype; balance numeric; j uuid;
begin
  select * into d from public.finance_documents where id=p_document for update;
  if not found or d.status<>'issued' or not public.has_finance_permission(d.farm_id,'post') then raise exception 'Issued document and posting permission required'; end if;
  perform public.finance_assert_open(d.farm_id,p_date);
  select outstanding into balance from public.finance_document_balances where id=d.id;
  if p_amount<=0 or p_amount>balance then raise exception 'Payment exceeds the outstanding balance'; end if;
  if not exists(select 1 from public.accounting_accounts where id=p_cash_account and farm_id=d.farm_id and subtype in ('cash','bank','mobile_money') and currency=d.currency and active) then raise exception 'Choose an active cash or bank account'; end if;
  if not exists(select 1 from public.accounting_accounts where id=p_control_account and farm_id=d.farm_id and subtype=case when d.kind='invoice' then 'receivable' else 'payable' end and currency=d.currency and active) then raise exception 'Choose the matching control account'; end if;
  if not exists(select 1 from public.journal_lines where journal_id=d.issued_journal_id and account_id=p_control_account) then raise exception 'Choose the document control account'; end if;
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,reference,currency,status,source_type,source_id,created_by,approved_by,posted_by,posted_at)
  values(d.farm_id,p_date,case when d.kind='invoice' then 'receipt' else 'payment' end,'Payment for ' || d.kind || ' ' || d.document_number,p_reference,d.currency,'posted',null,null,auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values
    (d.farm_id,j,p_cash_account,case when d.kind='invoice' then p_amount else 0 end,case when d.kind='bill' then p_amount else 0 end),
    (d.farm_id,j,p_control_account,case when d.kind='bill' then p_amount else 0 end,case when d.kind='invoice' then p_amount else 0 end);
  insert into public.finance_payments(farm_id,document_id,journal_id,payment_date,amount,reference,created_by)
  values(d.farm_id,d.id,j,p_date,p_amount,p_reference,auth.uid());
  return j;
end $$;
revoke all on function public.finance_record_payment(uuid,uuid,uuid,numeric,date,text) from public;
grant execute on function public.finance_record_payment(uuid,uuid,uuid,numeric,date,text) to authenticated;

create view public.finance_account_balances with (security_invoker = true) as
select a.id,a.farm_id,a.code,a.name,a.category,a.subtype,a.currency,
  coalesce(sum(case when j.status in ('posted','reversed') then l.debit else 0 end),0) debits,
  coalesce(sum(case when j.status in ('posted','reversed') then l.credit else 0 end),0) credits
from public.accounting_accounts a left join public.journal_lines l on l.account_id=a.id
left join public.journal_entries j on j.id=l.journal_id group by a.id;

grant select on public.finance_document_balances,public.finance_account_balances to authenticated;
