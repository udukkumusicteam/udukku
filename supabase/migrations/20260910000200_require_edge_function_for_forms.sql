-- Run only after submit-public-form is deployed and the website has been
-- switched to submit public forms through that Edge Function.
-- Public visitors must not be able to bypass CAPTCHA by writing to PostgREST.
-- Existing authenticated SELECT/UPDATE/DELETE rules are preserved. INSERT is
-- removed for anon and authenticated; the Edge Function uses service_role.

do $$
declare
  policy_row record;
  keep_authenticated boolean;
  using_expression text;
  check_expression text;
  generated_name text;
begin
  for policy_row in
    select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'session_bookings',
        'corporate_bookings',
        'contact_messages',
        'city_requests'
      )
      and (
        cmd in ('INSERT', 'ALL')
        or roles::text[] && array['anon', 'public']::text[]
      )
  loop
    keep_authenticated :=
      policy_row.roles::text[] && array['authenticated', 'public']::text[];
    using_expression := coalesce(policy_row.qual, 'true');
    check_expression := coalesce(policy_row.with_check, policy_row.qual, 'true');

    execute format(
      'drop policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );

    -- INSERT policies are removed for every API role. The Edge Function is
    -- the only supported insert path for public form data.
    if policy_row.cmd = 'INSERT' then
      continue;
    end if;

    if not keep_authenticated then
      continue;
    end if;

    if policy_row.cmd = 'ALL' then
      -- An ALL policy also grants INSERT, so replace it with only the three
      -- operations used by the Admin dashboard.
      generated_name := left(policy_row.policyname, 38)
        || '_auth_' || substr(md5(policy_row.schemaname || '.' || policy_row.tablename || '.' || policy_row.policyname), 1, 8);

      execute format(
        'create policy %I on %I.%I as %s for select to authenticated using (%s)',
        generated_name || '_select',
        policy_row.schemaname,
        policy_row.tablename,
        policy_row.permissive,
        using_expression
      );
      execute format(
        'create policy %I on %I.%I as %s for update to authenticated using (%s) with check (%s)',
        generated_name || '_update',
        policy_row.schemaname,
        policy_row.tablename,
        policy_row.permissive,
        using_expression,
        check_expression
      );
      execute format(
        'create policy %I on %I.%I as %s for delete to authenticated using (%s)',
        generated_name || '_delete',
        policy_row.schemaname,
        policy_row.tablename,
        policy_row.permissive,
        using_expression
      );
      continue;
    end if;

    -- Narrow a policy shared by anon/public and authenticated to authenticated
    -- only. Anon-only policies are simply removed.
    if keep_authenticated then
      if policy_row.cmd = 'SELECT' then
        execute format(
          'create policy %I on %I.%I as %s for select to authenticated using (%s)',
          policy_row.policyname,
          policy_row.schemaname,
          policy_row.tablename,
          policy_row.permissive,
          using_expression
        );
      elsif policy_row.cmd = 'UPDATE' then
        execute format(
          'create policy %I on %I.%I as %s for update to authenticated using (%s) with check (%s)',
          policy_row.policyname,
          policy_row.schemaname,
          policy_row.tablename,
          policy_row.permissive,
          using_expression,
          check_expression
        );
      elsif policy_row.cmd = 'DELETE' then
        execute format(
          'create policy %I on %I.%I as %s for delete to authenticated using (%s)',
          policy_row.policyname,
          policy_row.schemaname,
          policy_row.tablename,
          policy_row.permissive,
          using_expression
        );
      end if;
    end if;
  end loop;
end;
$$;

alter table public.session_bookings enable row level security;
alter table public.corporate_bookings enable row level security;
alter table public.contact_messages enable row level security;
alter table public.city_requests enable row level security;

-- Do not grant the browser roles direct table access. Authenticated Admin
-- access remains limited by the existing RLS policies.
revoke all on table
  public.session_bookings,
  public.corporate_bookings,
  public.contact_messages,
  public.city_requests
from public, anon, authenticated;

grant select, update, delete on table
  public.session_bookings,
  public.corporate_bookings,
  public.contact_messages,
  public.city_requests
 to authenticated;

grant select, insert, update, delete on table
  public.session_bookings,
  public.corporate_bookings,
  public.contact_messages,
  public.city_requests
 to service_role;
