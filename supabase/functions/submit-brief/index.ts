// supabase/functions/submit-brief/index.ts
//
// The website brief form (/brief) posts here.
//
// 1. The brief is saved to brief_requests first, so it is never lost.
// 2. It is handed to the R4 app's enquiry-intake, the same route R4's own
//    website enquiries take. That gives the deal its URN from the shared R4
//    counter ("02040 - Company - Media Buying London Brief"), opens it in the
//    Media Buying London pipeline at Expressed Interest, matches or creates
//    the contact and company, and retries delivery to HubSpot every 5 minutes
//    with a failure alert if it still cannot get through.
// 3. The team and the client are emailed, as before.
//
// Secrets: R4_ENQUIRY_URL (defaults to the R4 Staff App project),
// R4_ENQUIRY_WEBHOOK_SECRET (= MBL_ENQUIRY_WEBHOOK_SECRET in the R4 project),
// INTERNAL_EMAILS (optional).
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } })

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const R4_ENQUIRY_URL = Deno.env.get('R4_ENQUIRY_URL') || 'https://zoehrjsshgkglmquvwzu.supabase.co/functions/v1/enquiry-intake'
const R4_ENQUIRY_WEBHOOK_SECRET = Deno.env.get('R4_ENQUIRY_WEBHOOK_SECRET')
const PHONE_DISPLAY = '020 4524 3019'

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

type Attribution = Record<string, string | null | undefined>

interface BriefPayload {
  submission_id?: string
  firstname: string
  lastname?: string
  email: string
  phone: string
  company: string
  jobtitle?: string
  website?: string
  budget_band: string
  budget_amount?: number | null
  objective?: string
  target_areas?: string[]
  formats?: string[]
  format_preference?: string
  go_live_window?: 'asap' | '1_3_months' | '3_6_months' | 'date' | null
  start_month?: string | null
  end_date?: string | null
  creative_status?: string
  notes?: string
  source_path?: string
  attribution?: Attribution
  first_touch?: Attribution | null
  // Older form fields, still accepted.
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_term?: string
  utm_content?: string
  hp?: string
}

const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : [])
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isoDay = (v: unknown) => {
  const s = clean(v)
  if (!s) return null
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
}
const GO_LIVE_LABEL: Record<string, string> = {
  asap: 'As soon as possible', '1_3_months': 'In 1–3 months', '3_6_months': 'In 3–6 months', date: 'Specific date',
}
// The same offsets R4 uses for its own go-live dropdown.
const GO_LIVE_DAYS: Record<string, number> = { asap: 14, '1_3_months': 45, '3_6_months': 120 }
const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
}

/** The brief as plain lines: the deal description in HubSpot and the team email. */
function briefLines(b: BriefPayload, startDate: string | null, endDate: string | null): [string, string][] {
  const goLive = b.go_live_window === 'date' || !b.go_live_window
    ? (startDate ?? 'Not given')
    : `${GO_LIVE_LABEL[b.go_live_window] ?? b.go_live_window}`
  return [
    ['Where', list(b.target_areas).join(', ') || '-'],
    ['Environments', list(b.formats).join(', ') || '-'],
    ['Static / digital', clean(b.format_preference) ?? '-'],
    ['Go live', goLive],
    ['End', endDate ?? '-'],
    ['Budget', b.budget_band],
    ['Objective', clean(b.objective) ?? '-'],
    ['Artwork', clean(b.creative_status) ?? '-'],
    ['Notes', clean(b.notes) ?? '-'],
  ]
}

function briefHtml(b: BriefPayload, lines: [string, string][], crm: { status: string; urn: string | null; dealId: string | null; error: string | null }) {
  const contact: [string, string][] = [
    ['Name', `${b.firstname} ${b.lastname ?? ''}`.trim()],
    ['Company', b.company],
    ['Email', b.email],
    ['Phone', b.phone],
    ['Job title', clean(b.jobtitle) ?? '-'],
  ]
  const a = b.attribution ?? {}
  const source: [string, string][] = [
    ['Page', clean(b.source_path) ?? '-'],
    ['Landing page', clean(a.landing_page) ?? '-'],
    ['UTM', ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
      .map((k) => clean(a[k]) && `${k}=${a[k]}`).filter(Boolean).join('&') || '-'],
    ['Referrer', clean(a.referrer) ?? '-'],
  ]
  const crmLine = crm.status === 'delivered'
    ? `In HubSpot as <strong>${escapeHtml(crm.urn ?? '')}</strong>${crm.dealId ? ` (<a href="https://app.hubspot.com/contacts/139805116/record/0-3/${crm.dealId}">open deal</a>)` : ''}`
    : crm.status === 'account_owner'
      ? `<strong>No new deal</strong>: HubSpot already has this person or their company as a client, so R4 sent it to the account owner as a HubSpot task.`
    : crm.status === 'pending'
      ? `Received by the R4 intake${crm.urn ? ` as <strong>${escapeHtml(crm.urn)}</strong>` : ''}; HubSpot delivery is retrying automatically.`
      : `<strong style="color:#b00020">NOT in HubSpot</strong>: the R4 intake could not be reached (${escapeHtml(crm.error ?? 'unknown error')}). Raise this deal by hand.`
  const rows = (r: [string, string][]) => r.map(([k, v]) => `
    <tr><td style="border:1px solid #eee;padding:8px;font-weight:600;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td>
    <td style="border:1px solid #eee;padding:8px;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`).join('')
  return `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
      <h2 style="margin:0 0 8px;font-size:18px">New brief: ${escapeHtml(b.company)} (${escapeHtml(b.budget_band)})</h2>
      <p style="margin:0 0 16px">${crmLine}</p>
      <table style="border-collapse:collapse;width:100%">${rows(contact)}${rows(lines)}${rows(source)}</table>
    </div>`
}

/** Hand the brief to the R4 enquiry-intake. Never throws. */
async function sendToR4(b: BriefPayload, submissionId: string, lines: [string, string][], startDate: string | null, endDate: string | null) {
  if (!R4_ENQUIRY_WEBHOOK_SECRET) {
    return { status: 'not_sent', urn: null, contactId: null, dealId: null, error: 'R4_ENQUIRY_WEBHOOK_SECRET not set' }
  }
  const message = lines.map(([k, v]) => `${k}: ${v}`).join('\n')
  const body = {
    route: 'contact',
    form_type: 'mbl_brief',
    submission_id: submissionId,
    submitted_at: new Date().toISOString(),
    contact: {
      email: b.email.trim(),
      firstName: b.firstname.trim(),
      lastName: clean(b.lastname),
      company: b.company.trim(),
      phone: b.phone.trim(),
      jobTitle: clean(b.jobtitle),
    },
    message,
    // Keys are R4 brief-row columns: the deal opens on the Trade board with these filled in.
    brief: Object.fromEntries(Object.entries({
      objective: clean(b.objective),
      geographies: list(b.target_areas).join(', ') || null,
      how_channels: [list(b.formats).join(', '), clean(b.format_preference)].filter(Boolean).join(' · ') || null,
      media_budget: typeof b.budget_amount === 'number' && b.budget_amount > 0 ? b.budget_amount : null,
      start_date: startDate,
      end_date: endDate,
    }).filter(([, v]) => v != null && v !== '')),
    attribution: {
      utm_source: clean(b.attribution?.utm_source) ?? clean(b.utm_source),
      utm_medium: clean(b.attribution?.utm_medium) ?? clean(b.utm_medium),
      utm_campaign: clean(b.attribution?.utm_campaign) ?? clean(b.utm_campaign),
      utm_term: clean(b.attribution?.utm_term) ?? clean(b.utm_term),
      utm_content: clean(b.attribution?.utm_content) ?? clean(b.utm_content),
      ...Object.fromEntries(['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'li_fat_id', 'ttclid', 'referrer', 'captured_at']
        .map((k) => [k, clean(b.attribution?.[k])])),
      landing_page: clean(b.attribution?.landing_page),
    },
    first_touch: b.first_touch ?? null,
    submission_page: clean(b.source_path) ?? '/brief',
  }
  try {
    const res = await fetch(R4_ENQUIRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-webhook-secret': R4_ENQUIRY_WEBHOOK_SECRET },
      body: JSON.stringify(body),
      // The intake stores the brief before it talks to HubSpot and retries
      // on its own, so giving up waiting here loses nothing.
      signal: AbortSignal.timeout(25_000),
    })
    const out: any = await res.json().catch(() => ({}))
    if (!res.ok || out?.ok === false) {
      return { status: 'not_sent', urn: null, contactId: null, dealId: null, error: `intake ${res.status}: ${out?.error ?? 'no detail'}` }
    }
    return {
      // Delivered with no deal: R4 matched an existing client and gave the
      // account owner a HubSpot task instead of raising a new deal.
      status: out.crm_status === 'delivered' ? (out.hubspot_deal_id ? 'delivered' : 'account_owner') : 'pending',
      urn: clean(out.deal_urn),
      contactId: clean(out.hubspot_contact_id),
      dealId: clean(out.hubspot_deal_id),
      error: null,
    }
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
    // A timeout means the intake had it and is still working; anything else is unknown.
    return { status: timedOut ? 'pending' : 'not_sent', urn: null, contactId: null, dealId: null, error: String(e instanceof Error ? e.message : e) }
  }
}

async function sendEmail(to: string | string[], subject: string, html: string) {
  await supabase.functions.invoke('send-email', {
    body: { to, subject, html, brand_name: 'Media Buying London', brand_from: 'Media Buying London <quotes@mediabuyinglondon.co.uk>' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405)

  let b: BriefPayload
  try { b = await req.json() } catch { return json({ ok: false, error: 'Invalid JSON' }, 400) }

  // Honeypot: look successful, do nothing.
  if (clean(b.hp)) return json({ ok: true })

  // Older clients sent one-word names with lastname = firstname, and 'N/A' for no phone.
  if (b.phone === 'N/A') b.phone = ''
  const missing: string[] = []
  if (!clean(b.firstname)) missing.push('name')
  if (!clean(b.email) || !isEmail(b.email.trim())) missing.push('email')
  if (!clean(b.phone) || b.phone.replace(/\D/g, '').length < 7) missing.push('phone')
  if (!clean(b.company)) missing.push('company')
  if (!clean(b.budget_band)) missing.push('budget')
  if (missing.length) return json({ ok: false, error: `Please check: ${missing.join(', ')}` }, 400)

  const submissionId = clean(b.submission_id) && UUID.test(b.submission_id!) ? b.submission_id!.toLowerCase() : crypto.randomUUID()
  const endDate = isoDay(b.end_date)
  const startDate = isoDay(b.start_month)
    ?? (b.go_live_window && GO_LIVE_DAYS[b.go_live_window] ? plusDays(GO_LIVE_DAYS[b.go_live_window]) : null)

  // 1. Save it. A repeat of the same submission (double click, retry) is answered from what we have.
  const { data: existing } = await supabase.from('brief_requests')
    .select('crm_status, deal_urn').eq('submission_id', submissionId).maybeSingle()
  if (existing) return json({ ok: true, replay: true, submission_id: submissionId, urn: existing.deal_urn ?? null })

  const a = b.attribution ?? {}
  const { error: insertError } = await supabase.from('brief_requests').insert({
    submission_id: submissionId,
    firstname: b.firstname.trim(),
    lastname: clean(b.lastname) ?? '',
    email: b.email.trim().toLowerCase(),
    phone: b.phone.trim(),
    company: b.company.trim(),
    website: clean(b.website),
    jobtitle: clean(b.jobtitle),
    budget_band: b.budget_band.trim(),
    budget_amount: typeof b.budget_amount === 'number' ? b.budget_amount : null,
    objective: clean(b.objective) ?? 'Not specified',
    target_areas: list(b.target_areas),
    formats: list(b.formats),
    format_preference: clean(b.format_preference),
    go_live_window: clean(b.go_live_window),
    start_month: startDate,
    end_date: endDate,
    creative_status: clean(b.creative_status) ?? 'Not specified',
    notes: clean(b.notes),
    source_path: clean(b.source_path),
    utm_source: clean(a.utm_source) ?? clean(b.utm_source),
    utm_medium: clean(a.utm_medium) ?? clean(b.utm_medium),
    utm_campaign: clean(a.utm_campaign) ?? clean(b.utm_campaign),
    utm_term: clean(a.utm_term) ?? clean(b.utm_term),
    utm_content: clean(a.utm_content) ?? clean(b.utm_content),
    attribution: b.attribution ?? null,
    first_touch: b.first_touch ?? null,
    mbl: true,
    crm_status: 'pending',
  })
  if (insertError) {
    console.error('brief_requests insert failed', insertError)
    return json({ ok: false, error: `We could not save your brief. Please call us on ${PHONE_DISPLAY}.` }, 500)
  }

  // 2. Into HubSpot via the R4 intake (URN, pipeline, retries).
  const lines = briefLines(b, startDate, endDate)
  const crm = await sendToR4(b, submissionId, lines, startDate, endDate)
  if (crm.status === 'not_sent') console.error('R4 intake not reached', crm.error)
  await supabase.from('brief_requests').update({
    crm_status: crm.status,
    crm_error: crm.error,
    hubspot_contact_id: crm.contactId,
    hubspot_deal_id: crm.dealId,
    deal_urn: crm.urn,
  }).eq('submission_id', submissionId)

  // 3. Emails, after responding.
  EdgeRuntime.waitUntil((async () => {
    const internal = (Deno.env.get('INTERNAL_EMAILS') || 'matt@r4advertising.agency,shane@r4advertising.agency')
      .split(',').map((s) => s.trim()).filter(Boolean)
    const subject = `${crm.status === 'not_sent' ? '[NOT IN HUBSPOT] ' : ''}New brief (MBL)${crm.urn ? ` ${crm.urn}` : ''} — ${b.company} — ${b.budget_band}`
    try { await sendEmail(internal, subject, briefHtml(b, lines, crm)) } catch (e) { console.error('Internal email error', e) }

    const ref = crm.urn ? `<p>Your reference is <strong>${escapeHtml(crm.urn)}</strong>.</p>` : ''
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111">
        <h2 style="margin:0 0 12px">Thanks ${escapeHtml(b.firstname.trim())}, we've got your brief.</h2>
        <p>One of our London planners will call you on <strong>${escapeHtml(b.phone.trim())}</strong> within one working day with options for ${escapeHtml(b.company.trim())}.</p>
        ${ref}
        <p>If it's urgent, call us now on <a href="tel:+442045243019">${PHONE_DISPLAY}</a>.</p>
        <p style="margin-top:16px">— Media Buying London</p>
      </div>`
    try { await sendEmail(b.email.trim(), "We've received your brief", html) } catch (e) { console.error('Client email error', e) }
  })())

  return json({ ok: true, submission_id: submissionId, urn: crm.urn })
})
