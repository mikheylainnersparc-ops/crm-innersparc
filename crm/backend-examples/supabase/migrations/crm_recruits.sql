-- Recruitment agent leads (people applying to join as agents). Run this BEFORE deploying the matching crm-api.
create table if not exists public.crm_recruits (
  id               text primary key,
  name             text not null,
  phone            text not null default '',
  email            text not null default '',
  area             text not null default '',
  experience       text not null default '',
  source           text not null default '',
  stage            text not null default 'New Applicant'
                   check (stage in ('New Applicant', 'Contacted', 'Interview', 'Training', 'Onboarded', 'Not Proceeding')),
  recruiter        text not null default '',
  recruiter_email  text not null,
  follow_up_date   date,
  notes            text not null default '',
  activities       jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now()
);
create index if not exists crm_recruits_recruiter_idx on public.crm_recruits (recruiter_email);

-- Same lock-down as the other crm_ tables: only crm-api (service role) can read or write.
alter table public.crm_recruits enable row level security;
revoke all on public.crm_recruits from anon, authenticated;
-- The server role is not granted access to new tables automatically on this project.
grant select, insert, update, delete on public.crm_recruits to service_role;
