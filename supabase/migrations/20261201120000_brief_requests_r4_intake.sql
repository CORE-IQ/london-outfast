-- Briefs now go to HubSpot through the R4 app's enquiry-intake, which gives
-- every deal its URN from the shared R4 counter. Record what happened to each
-- brief here, so one that did not reach HubSpot is visible rather than lost.
alter table public.brief_requests
  add column if not exists submission_id uuid,
  add column if not exists budget_amount numeric,
  add column if not exists format_preference text,
  add column if not exists go_live_window text,
  add column if not exists end_date date,
  add column if not exists attribution jsonb,
  add column if not exists first_touch jsonb,
  add column if not exists crm_status text not null default 'pending',
  add column if not exists crm_error text,
  add column if not exists hubspot_contact_id text,
  add column if not exists hubspot_deal_id text,
  add column if not exists deal_urn text;

create unique index if not exists brief_requests_submission_id_key
  on public.brief_requests (submission_id) where submission_id is not null;

comment on column public.brief_requests.crm_status is
  'delivered | pending (R4 intake has it and will retry) | not_sent (R4 intake unreachable; see crm_error)';

-- The table's update trigger (update_updated_at_and_by) sets these, but they
-- were never added, so every update to a brief failed.
alter table public.brief_requests
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid;

-- Briefs from before this change went through the old HubSpot code.
update public.brief_requests set crm_status = 'legacy'
  where submission_id is null and crm_status = 'pending';
