-- Species-neutral livestock operations. The workbook is a design reference only;
-- this migration imports no animals, people, medicines, treatments or schedules.
alter table public.livestock_animals
  add column breed_name text,
  add column born_on date,
  add column location text,
  add column previous_identifier text,
  add column mother_id uuid,
  add column father_id uuid,
  add column supplier_id uuid,
  add column customer_id uuid,
  add column sold_on date,
  add column deceased_on date;

alter table public.livestock_animals
  add constraint livestock_mother_same_farm foreign key (mother_id, farm_id) references public.livestock_animals(id, farm_id),
  add constraint livestock_father_same_farm foreign key (father_id, farm_id) references public.livestock_animals(id, farm_id),
  add constraint livestock_supplier_same_farm foreign key (supplier_id, farm_id) references public.finance_parties(id, farm_id),
  add constraint livestock_customer_same_farm foreign key (customer_id, farm_id) references public.finance_parties(id, farm_id),
  add constraint livestock_sale_date check (sold_on is null or status = 'sold'),
  add constraint livestock_death_date check (deceased_on is null or status = 'deceased');
create unique index livestock_farm_identifier_unique on public.livestock_animals(farm_id, lower(identifier)) where identifier is not null;
alter table public.livestock_events add constraint livestock_events_animal_same_farm
  foreign key (animal_id, farm_id) references public.livestock_animals(id, farm_id) on delete cascade;

-- Livestock managers need the shared contact directory without receiving posting rights.
create policy finance_parties_livestock_manager_read on public.finance_parties for select to authenticated
  using (exists(select 1 from public.memberships m where m.farm_id=finance_parties.farm_id and m.user_id=auth.uid() and m.role in ('owner','manager') and m.status='active'));
create policy finance_parties_livestock_manager_create on public.finance_parties for insert to authenticated
  with check (created_by=auth.uid() and exists(select 1 from public.memberships m where m.farm_id=finance_parties.farm_id and m.user_id=auth.uid() and m.role in ('owner','manager') and m.status='active'));

create table public.livestock_reference_terms (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  kind text not null check (kind in ('species','breed','condition','production')),
  name text not null check (char_length(trim(name)) between 2 and 120),
  species_name text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index livestock_reference_term_unique on public.livestock_reference_terms(farm_id,kind,lower(name),coalesce(lower(species_name),''));

create table public.livestock_identifier_rules (
  farm_id uuid primary key references public.farms(id) on delete cascade,
  prefix text not null check (prefix ~ '^[A-Za-z0-9-]{1,16}$'),
  next_number bigint not null default 1 check (next_number > 0),
  number_width integer not null default 5 check (number_width between 1 and 12),
  updated_at timestamptz not null default now()
);

create table public.livestock_health_products (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  category text not null check (category in ('medicine','vaccine','vitamin','supplement','other')),
  name text not null check (char_length(trim(name)) between 2 and 160),
  species_name text,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id, farm_id)
);
create table public.livestock_care_providers (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 160),
  phone text, email text, notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id, farm_id)
);
create table public.livestock_health_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid not null,
  record_date date not null,
  condition_name text,
  product_id uuid,
  provider_id uuid,
  dosage_note text,
  next_due_on date,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (animal_id,farm_id) references public.livestock_animals(id,farm_id),
  foreign key (product_id,farm_id) references public.livestock_health_products(id,farm_id),
  foreign key (provider_id,farm_id) references public.livestock_care_providers(id,farm_id),
  check (next_due_on is null or next_due_on >= record_date)
);
create index on public.livestock_health_records(farm_id,record_date desc);

create table public.livestock_breeding_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid not null,
  mate_id uuid,
  bred_on date not null,
  confirmed_on date,
  expected_on date,
  birth_on date,
  born_alive integer check (born_alive is null or born_alive >= 0),
  born_still integer check (born_still is null or born_still >= 0),
  weaned integer check (weaned is null or weaned >= 0),
  weaned_on date,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (animal_id,farm_id) references public.livestock_animals(id,farm_id),
  foreign key (mate_id,farm_id) references public.livestock_animals(id,farm_id),
  check (mate_id is null or mate_id <> animal_id),
  check (confirmed_on is null or confirmed_on >= bred_on),
  check (expected_on is null or expected_on >= bred_on),
  check (birth_on is null or birth_on >= bred_on),
  check ((born_alive is null and born_still is null) or birth_on is not null),
  check (weaned is null or (born_alive is not null and birth_on is not null)),
  check (weaned_on is null or (birth_on is not null and weaned_on >= birth_on)),
  check (weaned is null or born_alive is null or weaned <= born_alive)
);
create index on public.livestock_breeding_records(farm_id,bred_on desc);

create table public.livestock_production_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  animal_id uuid not null,
  produced_on date not null,
  product_name text not null check (char_length(trim(product_name)) between 2 and 120),
  quantity numeric(14,3) not null check (quantity > 0),
  unit text not null check (char_length(trim(unit)) between 1 and 24),
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (animal_id,farm_id) references public.livestock_animals(id,farm_id)
);
create index on public.livestock_production_records(farm_id,produced_on desc);

-- A new, farm-defined care-planning module replaces any fixed species calendar.
-- Dates and clinical decisions are entered by farm staff; no species regimen is seeded.
create table public.livestock_care_plans (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  species_name text,
  description text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (id,farm_id)
);
create table public.livestock_care_tasks (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  plan_id uuid not null,
  animal_id uuid not null,
  title text not null check (char_length(trim(title)) between 2 and 160),
  due_on date not null,
  completed_on date,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (plan_id,farm_id) references public.livestock_care_plans(id,farm_id),
  foreign key (animal_id,farm_id) references public.livestock_animals(id,farm_id)
);
create index on public.livestock_care_tasks(farm_id,due_on) where completed_on is null;

do $$ declare t text; begin
  foreach t in array array['livestock_reference_terms','livestock_identifier_rules','livestock_health_products','livestock_care_providers','livestock_health_records','livestock_breeding_records','livestock_production_records','livestock_care_plans','livestock_care_tasks'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_farm_member(farm_id))',t || '_read',t);
  end loop;
end $$;
create policy livestock_identifier_owner_insert on public.livestock_identifier_rules for insert to authenticated with check (public.is_farm_owner(farm_id));
create policy livestock_identifier_owner_update on public.livestock_identifier_rules for update to authenticated using (public.is_farm_owner(farm_id)) with check (public.is_farm_owner(farm_id));
do $$ declare t text; begin
  foreach t in array array['livestock_reference_terms','livestock_health_products','livestock_care_providers','livestock_health_records','livestock_breeding_records','livestock_production_records','livestock_care_plans','livestock_care_tasks'] loop
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_farm_member(farm_id) and created_by=auth.uid())',t || '_create',t);
  end loop;
end $$;
create policy livestock_care_tasks_manager_update on public.livestock_care_tasks for update to authenticated
  using (public.is_farm_owner(farm_id) or exists(select 1 from public.memberships m where m.farm_id=livestock_care_tasks.farm_id and m.user_id=auth.uid() and m.role='manager' and m.status='active'))
  with check (public.is_farm_member(farm_id));

create function public.register_livestock_animal(p_farm uuid,p_record_type text,p_species text,p_breed text,p_identifier text,p_sex text,p_quantity integer,p_born date,p_acquired date,p_location text,p_mother uuid,p_father uuid,p_supplier uuid,p_notes text)
returns uuid language plpgsql security definer set search_path=public as $$
declare r public.livestock_identifier_rules%rowtype; v_identifier text; v_id uuid;
begin
  if not public.is_farm_member(p_farm) then raise exception 'Farm access required'; end if;
  if p_record_type not in ('individual','group') or p_sex not in ('female','male','unknown') or p_quantity<=0 or char_length(trim(p_species))<2 then raise exception 'Invalid animal details'; end if;
  v_identifier:=nullif(trim(p_identifier),'');
  if v_identifier is null then
    select * into r from public.livestock_identifier_rules where farm_id=p_farm for update;
    if found then
      v_identifier:=r.prefix || lpad(r.next_number::text,r.number_width,'0');
      update public.livestock_identifier_rules set next_number=next_number+1,updated_at=now() where farm_id=p_farm;
    end if;
  end if;
  if p_mother is not null and not exists(select 1 from public.livestock_animals where id=p_mother and farm_id=p_farm and sex='female') then raise exception 'Choose a female parent from this farm'; end if;
  if p_father is not null and not exists(select 1 from public.livestock_animals where id=p_father and farm_id=p_farm and sex='male') then raise exception 'Choose a male parent from this farm'; end if;
  if p_supplier is not null and not exists(select 1 from public.finance_parties where id=p_supplier and farm_id=p_farm and kind='supplier') then raise exception 'Choose a supplier from this farm'; end if;
  insert into public.livestock_animals(farm_id,record_type,species_name,breed_name,identifier,sex,quantity,born_on,acquired_on,location,mother_id,father_id,supplier_id,notes,created_by)
  values(p_farm,p_record_type,trim(p_species),nullif(trim(p_breed),''),v_identifier,p_sex,p_quantity,p_born,p_acquired,nullif(trim(p_location),''),p_mother,p_father,p_supplier,nullif(trim(p_notes),''),auth.uid()) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.register_livestock_animal(uuid,text,text,text,text,text,integer,date,date,text,uuid,uuid,uuid,text) from public;
grant execute on function public.register_livestock_animal(uuid,text,text,text,text,text,integer,date,date,text,uuid,uuid,uuid,text) to authenticated;

create function public.record_livestock_exit(p_animal uuid,p_status text,p_date date,p_party uuid,p_notes text)
returns void language plpgsql security definer set search_path=public as $$
declare a public.livestock_animals%rowtype;
begin
  select * into a from public.livestock_animals where id=p_animal for update;
  if not found or a.status<>'active' or not exists(select 1 from public.memberships m where m.farm_id=a.farm_id and m.user_id=auth.uid() and m.role in ('owner','manager') and m.status='active') then raise exception 'Active animal and manager access required'; end if;
  if p_status not in ('sold','deceased','transferred') or p_date is null then raise exception 'Choose an exit type and date'; end if;
  if p_status='sold' and p_party is not null and not exists(select 1 from public.finance_parties where id=p_party and farm_id=a.farm_id and kind='customer') then raise exception 'Choose a customer from this farm'; end if;
  update public.livestock_animals set status=p_status,sold_on=case when p_status='sold' then p_date else null end,deceased_on=case when p_status='deceased' then p_date else null end,customer_id=case when p_status='sold' then p_party else null end where id=a.id;
  insert into public.livestock_events(farm_id,animal_id,event_type,event_date,notes,created_by)
  values(a.farm_id,a.id,'lifecycle',p_date,coalesce(nullif(trim(p_notes),''),p_status),auth.uid());
end $$;
revoke all on function public.record_livestock_exit(uuid,text,date,uuid,text) from public;
grant execute on function public.record_livestock_exit(uuid,text,date,uuid,text) to authenticated;

create function public.record_breeding_outcome(p_record uuid,p_birth date,p_alive integer,p_still integer,p_weaned integer,p_weaned_on date,p_notes text)
returns void language plpgsql security definer set search_path=public as $$
declare b public.livestock_breeding_records%rowtype;
begin
  select * into b from public.livestock_breeding_records where id=p_record for update;
  if not found or not exists(select 1 from public.memberships m where m.farm_id=b.farm_id and m.user_id=auth.uid() and m.role in ('owner','manager') and m.status='active') then raise exception 'Breeding record and manager access required'; end if;
  if p_birth is null or p_birth<b.bred_on or p_alive<0 or p_still<0 or p_weaned<0 or (p_weaned is not null and (p_alive is null or p_weaned>p_alive)) or (p_weaned_on is not null and p_weaned_on<p_birth) then raise exception 'Invalid birth or weaning outcome'; end if;
  update public.livestock_breeding_records set birth_on=p_birth,born_alive=p_alive,born_still=p_still,weaned=p_weaned,weaned_on=p_weaned_on,notes=coalesce(nullif(trim(p_notes),''),notes) where id=b.id;
end $$;
revoke all on function public.record_breeding_outcome(uuid,date,integer,integer,integer,date,text) from public;
grant execute on function public.record_breeding_outcome(uuid,date,integer,integer,integer,date,text) to authenticated;
