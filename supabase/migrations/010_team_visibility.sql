create policy profiles_farm_member_read on public.profiles for select using (
  exists (
    select 1 from public.memberships m
    where m.user_id = profiles.id
      and public.is_farm_member(m.farm_id)
      and m.status = 'active'
  )
);
