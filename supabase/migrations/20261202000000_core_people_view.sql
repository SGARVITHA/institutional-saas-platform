-- Step 2b / Platform core: private emails, public names
--
-- Before: any logged-in user could read every profile (name AND email)
--         and every membership in their institution.
-- After:  - Everyone reads names through the public.people view.
--         - Emails (public.profiles) are readable only by the person
--           themselves and by staff roles.
--         - Memberships (role, status) follow the same rule.
--
-- RULE FOR ALL MODULES: display names come from public.people,
-- never from public.profiles.

-- ---------------------------------------------------------------
-- 1. Tighten profiles and memberships
-- ---------------------------------------------------------------
drop policy if exists profiles_select_tenant on public.profiles;
create policy profiles_select_self_or_staff on public.profiles
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      id = (select auth.uid())
      or (select app.user_role()) in
         ('institution_admin', 'hod', 'faculty', 'placement_officer')
    )
  );

drop policy if exists memberships_select_tenant on public.memberships;
create policy memberships_select_self_or_staff on public.memberships
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      user_id = (select auth.uid())
      or (select app.user_role()) in
         ('institution_admin', 'hod', 'faculty', 'placement_officer')
    )
  );

-- ---------------------------------------------------------------
-- 2. public.people: the safe directory
--
-- A view runs with its owner's rights, so it bypasses row-level
-- security on the tables underneath. That is why it filters on the
-- caller's tenant itself and exposes only: id, tenant_id, full_name,
-- role. It never exposes email. Suspended and deleted people are hidden.
-- security_barrier stops a caller's own functions from seeing rows
-- before the tenant filter is applied.
-- ---------------------------------------------------------------
create or replace view public.people
  with (security_barrier = true) as
select
  p.id,
  p.tenant_id,
  p.full_name,
  m.role
from public.profiles p
join public.memberships m
  on m.user_id = p.id
 and m.tenant_id = p.tenant_id
where p.tenant_id = app.tenant_id()
  and p.deleted_at is null
  and m.deleted_at is null
  and m.status = 'active';

revoke all on public.people from anon, public;
grant select on public.people to authenticated;
