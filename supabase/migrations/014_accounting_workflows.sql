-- Atomic creation and posting workflows. Client input never supplies an actor ID.
create function public.finance_create_journal(p_farm uuid,p_date date,p_type text,p_description text,p_reference text,p_currency text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare j uuid; l jsonb; a uuid; debit numeric; credit numeric; total_debit numeric:=0; total_credit numeric:=0; count_lines int:=0;
begin
  if not public.has_finance_permission(p_farm,'record') then raise exception 'Finance recording permission required'; end if;
  if p_type not in ('manual','opening','adjustment','accrual','reclassification') or char_length(trim(p_description))<3 then raise exception 'Invalid journal details'; end if;
  if p_currency !~ '^[A-Z]{3}$' then raise exception 'Invalid currency'; end if;
  if jsonb_typeof(p_lines)<>'array' then raise exception 'Journal lines required'; end if;
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,reference,currency,created_by)
  values(p_farm,p_date,p_type,trim(p_description),nullif(trim(p_reference),''),p_currency,auth.uid()) returning id into j;
  for l in select value from jsonb_array_elements(p_lines) loop
    a:=(l->>'account_id')::uuid; debit:=coalesce((l->>'debit')::numeric,0); credit:=coalesce((l->>'credit')::numeric,0);
    if not exists(select 1 from public.accounting_accounts where id=a and farm_id=p_farm and currency=p_currency and active) then raise exception 'Invalid account on journal line'; end if;
    insert into public.journal_lines(farm_id,journal_id,account_id,animal_id,description,debit,credit)
    values(p_farm,j,a,nullif(l->>'animal_id','')::uuid,l->>'description',debit,credit);
    total_debit:=total_debit+debit; total_credit:=total_credit+credit; count_lines:=count_lines+1;
  end loop;
  if count_lines<2 or total_debit<>total_credit or total_debit<=0 then raise exception 'Debits and credits must balance'; end if;
  return j;
end $$;
revoke all on function public.finance_create_journal(uuid,date,text,text,text,text,jsonb) from public;
grant execute on function public.finance_create_journal(uuid,date,text,text,text,text,jsonb) to authenticated;

create function public.finance_create_document(p_farm uuid,p_kind text,p_party uuid,p_date date,p_due date,p_description text,p_external text,p_currency text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare d uuid; l jsonb; a uuid; total numeric:=0; q numeric; price numeric; discount numeric; tax numeric;
begin
  if not public.has_finance_permission(p_farm,'record') then raise exception 'Finance recording permission required'; end if;
  if p_kind not in ('invoice','bill') or p_due<p_date then raise exception 'Invalid document details'; end if;
  if not exists(select 1 from public.finance_parties where id=p_party and farm_id=p_farm and active and kind=case when p_kind='invoice' then 'customer' else 'supplier' end) then raise exception 'Choose a matching customer or supplier'; end if;
  if p_currency !~ '^[A-Z]{3}$' or jsonb_typeof(p_lines)<>'array' then raise exception 'Invalid currency or lines'; end if;
  insert into public.finance_documents(farm_id,kind,party_id,document_date,due_date,description,external_number,currency,created_by)
  values(p_farm,p_kind,p_party,p_date,p_due,nullif(trim(p_description),''),nullif(trim(p_external),''),p_currency,auth.uid()) returning id into d;
  for l in select value from jsonb_array_elements(p_lines) loop
    a:=(l->>'account_id')::uuid; q:=(l->>'quantity')::numeric; price:=(l->>'unit_price')::numeric;
    discount:=coalesce((l->>'discount')::numeric,0); tax:=coalesce((l->>'tax')::numeric,0);
    if not exists(select 1 from public.accounting_accounts where id=a and farm_id=p_farm and currency=p_currency and active and category=case when p_kind='invoice' then 'income' else 'expense' end) then raise exception 'Choose an active income or expense account'; end if;
    insert into public.finance_document_lines(farm_id,document_id,account_id,animal_id,description,quantity,unit_price,discount,tax)
    values(p_farm,d,a,nullif(l->>'animal_id','')::uuid,coalesce(nullif(trim(l->>'description'),''),'Item'),q,price,discount,tax);
    total:=total+round(q*price,2)-discount+tax;
  end loop;
  if total<=0 then raise exception 'Document total must be positive'; end if;
  return d;
end $$;
revoke all on function public.finance_create_document(uuid,text,uuid,date,date,text,text,text,jsonb) from public;
grant execute on function public.finance_create_document(uuid,text,uuid,date,date,text,text,text,jsonb) to authenticated;

create function public.finance_close_period(p_period uuid) returns void
language plpgsql security definer set search_path=public as $$
declare p public.accounting_periods%rowtype;
begin
  select * into p from public.accounting_periods where id=p_period for update;
  if not found or not public.has_finance_permission(p.farm_id,'manage') then raise exception 'Accounting manager permission required'; end if;
  if p.status<>'open' then raise exception 'Period already closed'; end if;
  if exists(select 1 from public.journal_entries where farm_id=p.farm_id and entry_date between p.starts_on and p.ends_on and status in ('draft','submitted','approved')) then
    raise exception 'Resolve unposted journals before closing period';
  end if;
  update public.accounting_periods set status='closed',closed_by=auth.uid(),closed_at=now() where id=p.id;
end $$;
revoke all on function public.finance_close_period(uuid) from public;
grant execute on function public.finance_close_period(uuid) to authenticated;

create function public.finance_create_budget(p_farm uuid,p_name text,p_start date,p_end date,p_account uuid,p_amount numeric)
returns uuid language plpgsql security definer set search_path=public as $$
declare b uuid;
begin
  if not public.has_finance_permission(p_farm,'record') then raise exception 'Finance recording permission required'; end if;
  if nullif(trim(p_name),'') is null or p_start>p_end or p_amount<=0 then raise exception 'Invalid budget details'; end if;
  if not exists(select 1 from public.accounting_accounts where id=p_account and farm_id=p_farm and category='expense' and active) then raise exception 'Choose an active expense account'; end if;
  insert into public.finance_budgets(farm_id,name,starts_on,ends_on,created_by)
  values(p_farm,trim(p_name),p_start,p_end,auth.uid()) returning id into b;
  insert into public.finance_budget_lines(farm_id,budget_id,account_id,amount)
  values(p_farm,b,p_account,p_amount);
  return b;
end $$;
revoke all on function public.finance_create_budget(uuid,text,date,date,uuid,numeric) from public;
grant execute on function public.finance_create_budget(uuid,text,date,date,uuid,numeric) to authenticated;

create function public.finance_transfer(p_farm uuid,p_from uuid,p_to uuid,p_amount numeric,p_date date,p_reference text)
returns uuid language plpgsql security definer set search_path=public as $$
declare c text; j uuid;
begin
  if not public.has_finance_permission(p_farm,'post') then raise exception 'Posting permission required'; end if;
  if p_from=p_to or p_amount<=0 then raise exception 'Choose two different accounts and positive amount'; end if;
  select currency into c from public.accounting_accounts where id=p_from and farm_id=p_farm and active and subtype in ('cash','bank','mobile_money');
  if c is null or not exists(select 1 from public.accounting_accounts where id=p_to and farm_id=p_farm and active and subtype in ('cash','bank','mobile_money') and currency=c) then raise exception 'Choose matching active money accounts'; end if;
  perform public.finance_assert_open(p_farm,p_date);
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,reference,currency,status,created_by,approved_by,posted_by,posted_at)
  values(p_farm,p_date,'transfer','Transfer between financial accounts',p_reference,c,'posted',auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values
    (p_farm,j,p_to,p_amount,0),(p_farm,j,p_from,0,p_amount);
  return j;
end $$;
revoke all on function public.finance_transfer(uuid,uuid,uuid,numeric,date,text) from public;
grant execute on function public.finance_transfer(uuid,uuid,uuid,numeric,date,text) to authenticated;

create function public.finance_disburse_loan(p_loan uuid,p_cash uuid,p_date date) returns uuid
language plpgsql security definer set search_path=public as $$
declare loan public.finance_loans%rowtype; c text; j uuid;
begin
  select * into loan from public.finance_loans where id=p_loan for update;
  if not found or not public.has_finance_permission(loan.farm_id,'post') then raise exception 'Loan and posting permission required'; end if;
  if exists(select 1 from public.journal_entries where source_type='loan_disbursement' and source_id=p_loan and status in ('posted','reversed')) then raise exception 'Loan already disbursed'; end if;
  select currency into c from public.accounting_accounts where id=loan.liability_account_id and farm_id=loan.farm_id and category='liability' and active;
  if c is null or not exists(select 1 from public.accounting_accounts where id=p_cash and farm_id=loan.farm_id and currency=c and subtype in ('cash','bank','mobile_money') and active) then raise exception 'Matching liability and cash accounts required'; end if;
  perform public.finance_assert_open(loan.farm_id,p_date);
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,source_type,source_id,created_by,approved_by,posted_by,posted_at)
  values(loan.farm_id,p_date,'loan','Loan disbursement '||loan.reference,c,'posted','loan_disbursement',loan.id,auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values
    (loan.farm_id,j,p_cash,loan.principal,0),(loan.farm_id,j,loan.liability_account_id,0,loan.principal);
  return j;
end $$;
revoke all on function public.finance_disburse_loan(uuid,uuid,date) from public;
grant execute on function public.finance_disburse_loan(uuid,uuid,date) to authenticated;

create function public.finance_repay_loan(p_loan uuid,p_cash uuid,p_principal numeric,p_interest numeric,p_date date)
returns uuid language plpgsql security definer set search_path=public as $$
declare loan public.finance_loans%rowtype; repaid numeric; c text; j uuid;
begin
  select * into loan from public.finance_loans where id=p_loan for update;
  if not found or loan.status<>'active' or not public.has_finance_permission(loan.farm_id,'post') then raise exception 'Active loan and posting permission required'; end if;
  if not exists(select 1 from public.journal_entries where source_type='loan_disbursement' and source_id=p_loan and status='posted') then raise exception 'Post the loan disbursement first'; end if;
  select coalesce(sum(r.principal),0) into repaid from public.finance_loan_repayments r
  join public.journal_entries j on j.id=r.journal_id and j.status='posted' where r.loan_id=p_loan;
  if p_principal<0 or p_interest<0 or p_principal+p_interest<=0 or p_principal>loan.principal-repaid then raise exception 'Invalid loan repayment'; end if;
  select currency into c from public.accounting_accounts where id=loan.liability_account_id;
  if not exists(select 1 from public.accounting_accounts where id=p_cash and farm_id=loan.farm_id and currency=c and subtype in ('cash','bank','mobile_money') and active) then raise exception 'Matching cash or bank account required'; end if;
  perform public.finance_assert_open(loan.farm_id,p_date);
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,created_by,approved_by,posted_by,posted_at)
  values(loan.farm_id,p_date,'loan','Loan repayment '||loan.reference,c,'posted',auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  if p_principal>0 then insert into public.journal_lines(farm_id,journal_id,account_id,debit) values(loan.farm_id,j,loan.liability_account_id,p_principal); end if;
  if p_interest>0 then insert into public.journal_lines(farm_id,journal_id,account_id,debit) values(loan.farm_id,j,loan.interest_account_id,p_interest); end if;
  insert into public.journal_lines(farm_id,journal_id,account_id,credit) values(loan.farm_id,j,p_cash,p_principal+p_interest);
  insert into public.finance_loan_repayments(farm_id,loan_id,paid_on,principal,interest,journal_id) values(loan.farm_id,loan.id,p_date,p_principal,p_interest,j);
  if repaid+p_principal=loan.principal then update public.finance_loans set status='closed' where id=loan.id; end if;
  return j;
end $$;
revoke all on function public.finance_repay_loan(uuid,uuid,numeric,numeric,date) from public;
grant execute on function public.finance_repay_loan(uuid,uuid,numeric,numeric,date) to authenticated;

create function public.finance_depreciate_asset(p_asset uuid,p_date date) returns uuid
language plpgsql security definer set search_path=public as $$
declare a public.finance_assets%rowtype; used numeric; charge numeric; c text; j uuid;
begin
  select * into a from public.finance_assets where id=p_asset for update;
  if not found or a.status<>'active' or not public.has_finance_permission(a.farm_id,'post') then raise exception 'Active asset and posting permission required'; end if;
  perform public.finance_assert_open(a.farm_id,p_date);
  if not exists(select 1 from public.journal_entries where source_type='asset_purchase' and source_id=a.id and status='posted') then raise exception 'Post the asset acquisition first'; end if;
  if p_date<a.purchased_on then raise exception 'Date precedes purchase'; end if;
  if exists(select 1 from public.journal_entries where source_type='depreciation' and source_id=a.id and status='posted' and date_trunc('month',entry_date)=date_trunc('month',p_date)) then raise exception 'Depreciation already recorded for this month'; end if;
  select coalesce(sum(l.credit),0) into used from public.journal_lines l join public.journal_entries j2 on j2.id=l.journal_id where j2.status='posted' and j2.source_type='depreciation' and j2.source_id=a.id and l.account_id=a.accumulated_depreciation_account_id;
  charge:=least(round((a.purchase_price-a.salvage_value)/a.useful_life_months,2),a.purchase_price-a.salvage_value-used);
  if charge<=0 then raise exception 'Asset is fully depreciated'; end if;
  select currency into c from public.accounting_accounts where id=a.asset_account_id;
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,source_type,source_id,created_by,approved_by,posted_by,posted_at)
  values(a.farm_id,p_date,'depreciation','Depreciation '||a.name,c,'posted','depreciation',a.id,auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values
    (a.farm_id,j,a.depreciation_expense_account_id,charge,0),(a.farm_id,j,a.accumulated_depreciation_account_id,0,charge);
  return j;
end $$;
revoke all on function public.finance_depreciate_asset(uuid,date) from public;
grant execute on function public.finance_depreciate_asset(uuid,date) to authenticated;

create function public.finance_record_asset_purchase(p_asset uuid,p_counter_account uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare a public.finance_assets%rowtype; c text; j uuid;
begin
  select * into a from public.finance_assets where id=p_asset for update;
  if not found or not public.has_finance_permission(a.farm_id,'post') then raise exception 'Asset and posting permission required'; end if;
  if exists(select 1 from public.journal_entries where source_type='asset_purchase' and source_id=a.id) then raise exception 'Asset acquisition already recorded'; end if;
  if a.purchase_price<=0 then raise exception 'Zero-price asset needs a documented opening adjustment'; end if;
  select currency into c from public.accounting_accounts where id=a.asset_account_id and farm_id=a.farm_id and category='asset' and active;
  if c is null or not exists(select 1 from public.accounting_accounts where id=p_counter_account and farm_id=a.farm_id and currency=c and active and category in ('asset','liability','equity')) or p_counter_account=a.asset_account_id then raise exception 'Choose a matching cash, payable or equity account'; end if;
  perform public.finance_assert_open(a.farm_id,a.purchased_on);
  insert into public.journal_entries(farm_id,entry_date,entry_type,description,currency,status,source_type,source_id,created_by,approved_by,posted_by,posted_at)
  values(a.farm_id,a.purchased_on,'opening','Asset acquisition '||a.name,c,'posted','asset_purchase',a.id,auth.uid(),auth.uid(),auth.uid(),now()) returning id into j;
  insert into public.journal_lines(farm_id,journal_id,account_id,debit,credit) values
    (a.farm_id,j,a.asset_account_id,a.purchase_price,0),(a.farm_id,j,p_counter_account,0,a.purchase_price);
  return j;
end $$;
revoke all on function public.finance_record_asset_purchase(uuid,uuid) from public;
grant execute on function public.finance_record_asset_purchase(uuid,uuid) to authenticated;

create function public.finance_approve_valuation(p_valuation uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v public.finance_livestock_valuations%rowtype;
begin
  select * into v from public.finance_livestock_valuations where id=p_valuation for update;
  if not found or not public.has_finance_permission(v.farm_id,'approve') or v.status<>'draft' then raise exception 'Valuation approval unavailable'; end if;
  if not exists(select 1 from public.finance_settings where farm_id=v.farm_id and nullif(trim(valuation_policy),'') is not null) then raise exception 'Set a livestock valuation policy first'; end if;
  update public.finance_livestock_valuations set status='approved',approved_by=auth.uid() where id=v.id;
end $$;
revoke all on function public.finance_approve_valuation(uuid) from public;
grant execute on function public.finance_approve_valuation(uuid) to authenticated;
