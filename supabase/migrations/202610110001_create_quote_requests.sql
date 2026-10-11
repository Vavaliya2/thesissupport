-- Quote requests are written only by the server-side function using the Supabase secret key.
-- The public/anon/authenticated roles receive no table permissions.
create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  university text check (char_length(university) <= 160),
  study_level text check (char_length(study_level) <= 80),
  service text not null check (char_length(service) between 1 and 120),
  deadline date,
  document_length text check (char_length(document_length) <= 120),
  project_details text not null check (char_length(project_details) between 1 and 4000),
  contact_consent boolean not null check (contact_consent = true)
);

create index if not exists quote_requests_created_at_idx
  on public.quote_requests (created_at desc);

alter table public.quote_requests enable row level security;
revoke all on table public.quote_requests from public, anon, authenticated;
grant insert, delete on table public.quote_requests to service_role;
