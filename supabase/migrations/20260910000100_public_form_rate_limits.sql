-- Atomic, database-backed rate limiting for the public form Edge Function.
-- Apply this additive migration before deploying submit-public-form.
-- The table stores keyed hashes only, never raw IP addresses or form contents.

create table if not exists public.public_form_rate_limits (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  form_type text not null check (
    form_type in (
      'contact',
      'main_booking',
      'umr',
      'mm_individual',
      'corporate',
      'city_request'
    )
  ),
  window_started_at timestamptz not null,
  submission_count integer not null default 0 check (submission_count >= 0),
  last_fingerprint text check (
    last_fingerprint is null or last_fingerprint ~ '^[0-9a-f]{64}$'
  ),
  last_submitted_at timestamptz,
  primary key (ip_hash, form_type)
);

create index if not exists idx_public_form_rate_limits_window
  on public.public_form_rate_limits (window_started_at);

alter table public.public_form_rate_limits enable row level security;
revoke all on table public.public_form_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.public_form_rate_limits to service_role;

create or replace function public.check_public_form_rate_limit(
  p_ip_hash text,
  p_form_type text,
  p_fingerprint text,
  p_max_submissions integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  is_duplicate boolean,
  remaining integer
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_state public.public_form_rate_limits%rowtype;
  v_new_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate-limit key';
  end if;
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid submission fingerprint';
  end if;
  if p_form_type is null or p_form_type not in (
    'contact', 'main_booking', 'umr', 'mm_individual', 'corporate', 'city_request'
  ) then
    raise exception 'Invalid form type';
  end if;
  if p_max_submissions is null or p_max_submissions < 1 or p_max_submissions > 20 then
    raise exception 'Invalid rate limit';
  end if;
  if p_window_seconds is null or p_window_seconds < 60 or p_window_seconds > 3600 then
    raise exception 'Invalid rate window';
  end if;

  -- Remove identities that have not submitted for seven days.
  delete from public.public_form_rate_limits
  where window_started_at < v_now - interval '7 days';

  insert into public.public_form_rate_limits (
    ip_hash,
    form_type,
    window_started_at,
    submission_count,
    last_fingerprint,
    last_submitted_at
  ) values (
    p_ip_hash,
    p_form_type,
    v_now,
    0,
    null,
    null
  )
  on conflict (ip_hash, form_type) do nothing;

  select *
  into v_state
  from public.public_form_rate_limits
  where ip_hash = p_ip_hash and form_type = p_form_type
  for update;

  if v_state.window_started_at <= v_now - make_interval(secs => p_window_seconds) then
    update public.public_form_rate_limits
    set window_started_at = v_now,
        submission_count = 1,
        last_fingerprint = p_fingerprint,
        last_submitted_at = v_now
    where ip_hash = p_ip_hash and form_type = p_form_type;

    return query select true, false, p_max_submissions - 1;
    return;
  end if;

  if v_state.last_fingerprint = p_fingerprint
     and v_state.last_submitted_at > v_now - interval '60 seconds' then
    return query select false, true, greatest(0, p_max_submissions - v_state.submission_count);
    return;
  end if;

  if v_state.submission_count >= p_max_submissions then
    return query select false, false, 0;
    return;
  end if;

  v_new_count := v_state.submission_count + 1;
  update public.public_form_rate_limits
  set submission_count = v_new_count,
      last_fingerprint = p_fingerprint,
      last_submitted_at = v_now
  where ip_hash = p_ip_hash and form_type = p_form_type;

  return query select true, false, greatest(0, p_max_submissions - v_new_count);
end;
$$;

revoke all on function public.check_public_form_rate_limit(text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_public_form_rate_limit(text, text, text, integer, integer)
  to service_role;
