-- Every enquiry from the site's other forms (contact page, deals page, quote
-- and plan forms), saved before it is handed to the R4 app's enquiry-intake,
-- with what happened to it. Briefs from /brief are in brief_requests.
create table if not exists public.site_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  form_type text not null,              -- mbl_contact | mbl_quote | mbl_deal | mbl_brief
  source text,                          -- what the caller said it was
  email text not null,
  name text,
  company text,
  phone text,
  amount numeric,
  payload jsonb not null,
  crm_status text not null default 'pending',  -- delivered | pending | not_sent
  crm_error text,
  hubspot_contact_id text,
  hubspot_deal_id text,
  deal_urn text
);
alter table public.site_enquiries enable row level security;
-- No policies: only the service role (edge functions) reads or writes it.
create index if not exists site_enquiries_created_at_idx on public.site_enquiries (created_at desc);
