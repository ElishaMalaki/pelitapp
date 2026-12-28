-- Create a new organisation, farm and owner membership as one authenticated action.
-- This avoids requiring a newly-created organisation to be readable before its
-- first membership exists.
create or replace function public.create_farm_for_user(p_name text, p_type text)
returns table (id uuid, name text, type text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organisation_id uuid;
  v_farm_id uuid;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_type not in ('crop', 'livestock', 'mixed') then
    raise exception 'Invalid farm type';
  end if;

  insert into public.organisations (name, created_by)
  values (trim(p_name), current_user_id)
  returning organisations.id into v_organisation_id;

  insert into public.farms (organisation_id, name, type, country_code, created_by)
  values (v_organisation_id, trim(p_name), p_type, 'TZ', current_user_id)
  returning farms.id into v_farm_id;

  insert into public.memberships (organisation_id, farm_id, user_id, role, status)
  values (v_organisation_id, v_farm_id, current_user_id, 'owner', 'active');

  return query
  select farms.id, farms.name, farms.type
  from public.farms
  where farms.id = v_farm_id;
end;
$$;

revoke all on function public.create_farm_for_user(text, text) from public;
grant execute on function public.create_farm_for_user(text, text) to authenticated;
