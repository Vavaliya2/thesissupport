-- Idempotent setup for Thesis Support Riga thesis audit.
-- The live project has already run this migration; keep this file for reproducibility.

-- Private document bucket: never expose theses through a public bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thesis-audits',
  'thesis-audits',
  false,
  10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

-- Hashed rate-limit identifiers only; raw IP addresses are not stored here.
create table if not exists public.thesis_audit_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null,
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.thesis_audit_rate_limits enable row level security;
revoke all on table public.thesis_audit_rate_limits from public, anon, authenticated;

create or replace function public.claim_audit_slot(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer default 86400
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  if p_key_hash is null or length(p_key_hash) < 32 then
    raise exception 'Invalid rate-limit key';
  end if;
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate-limit configuration';
  end if;

  insert into public.thesis_audit_rate_limits (key_hash, window_started_at, request_count, updated_at)
  values (p_key_hash, now(), 1, now())
  on conflict (key_hash) do update
    set window_started_at = case
          when public.thesis_audit_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
          then now() else public.thesis_audit_rate_limits.window_started_at end,
        request_count = case
          when public.thesis_audit_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
          then 1 else public.thesis_audit_rate_limits.request_count + 1 end,
        updated_at = now()
  returning request_count into new_count;

  return new_count <= p_limit;
end;
$$;

revoke all on function public.claim_audit_slot(text, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_audit_slot(text, integer, integer) to service_role;
