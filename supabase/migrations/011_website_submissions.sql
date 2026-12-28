-- Only real visitor submissions. No sample records.
create table public.website_submissions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('early_access', 'contact')),
  full_name text not null check (char_length(trim(full_name)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  farm_type text check (farm_type is null or farm_type in ('crop', 'livestock', 'mixed', 'organisation', 'other')),
  message text check (message is null or char_length(message) <= 4000),
  consent boolean not null check (consent = true),
  source text not null default 'pelit_website' check (source = 'pelit_website'),
  created_at timestamptz not null default now(),
  check (kind <> 'contact' or char_length(trim(message)) >= 10 and message is not null)
);
alter table public.website_submissions enable row level security;
revoke all on public.website_submissions from anon, authenticated;
grant insert on public.website_submissions to anon, authenticated;
create policy website_visitor_submit on public.website_submissions for insert to anon, authenticated with check (consent = true and source = 'pelit_website');
-- Visitors cannot list or read submissions. Review through the project dashboard.
