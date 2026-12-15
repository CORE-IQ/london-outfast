// supabase/functions/sync-hubspot-contact/index.ts
//
// Every form on the site except /brief ends up here: the contact page, the
// deals page, the quote and plan forms (directly, or through submit-quote).
// Despite the name it no longer talks to HubSpot itself.
//
// 1. The submission is saved to site_enquiries, so it is never lost.
// 2. It is handed to the R4 app's enquiry-intake, as the brief form is: the
//    deal gets its URN from the shared R4 counter, opens in the Media Buying
//    London pipeline, and lands on the R4 MQL board; delivery to HubSpot is
//    retried with an alert if it cannot get through.
// 3. The team is emailed, flagged [NOT IN HUBSPOT] if the intake was not reached.
//
// Secrets: R4_ENQUIRY_WEBHOOK_SECRET (shared with submit-brief), R4_ENQUIRY_URL
// (optional), INTERNAL_EMAILS (optional).
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders } })

const R4_ENQUIRY_URL = Deno.env.get('R4_ENQUIRY_URL') || 'https://zoehrjsshgkglmquvwzu.supabase.co/functions/v1/enquiry-intake'
const R4_ENQUIRY_WEBHOOK_SECRET = Deno.env.get('R4_ENQUIRY_WEBHOOK_SECRET')
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null)
const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : [])
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

type Kind = 'mbl_contact' | 'mbl_quote' | 'mbl_deal' | 'mbl_brief'
const KIND_LABEL: Record<Kind, string> = {
  mbl_contact: 'Contact form', mbl_quote: 'Quote / plan', mbl_deal: 'Deals page', mbl_brief: 'Brief',
}

/** The callers' payloads, as one enquiry. */
function normalise(b: any) {
  const q = b.quoteDetails ?? {}
  const kind: Kind = b.source === 'deal_contact_form' ? 'mbl_deal'
    : b.submissionType === 'brief_quote' ? 'mbl_brief'
    : b.submissionType ? 'mbl_quote'
    : 'mbl_contact'
  const lines: [string, string | null][] = kind === 'mbl_deal' ? [
    ['Deal', clean(b.dealTitle)],
    ['Periods', clean(b.dealPeriods)],
    ['Value', num(b.dealValue) ? `£${num(b.dealValue)!.toLocaleString('en-GB')}` : null],
    ['Message', clean(b.message)],
  ] : kind === 'mbl_contact' ? [
    ['Urgency', clean(b.urgency)],
    ['Website', clean(b.website)],
    ['Message', clean(b.message)],
  ] : [
    ['Form', clean(b.submissionType)],
    ['Formats', list(q.selectedFormats).join(', ') || clean(q.formatName)],
    ['Locations', list(q.selectedLocations).join(', ') || null],
    ['Budget', clean(q.budgetRange)],
    ['Plan total', num(q.totalCost) ? `£${num(q.totalCost)!.toLocaleString('en-GB')}` : null],
    ['Items', q.itemCount ? String(q.itemCount) : null],
    ['Objective', clean(q.campaignObjective)],
    ['Audience', clean(q.targetAudience)],
    ['Timeline', clean(q.timeline)],
    ['Details', clean(q.additionalDetails)],
    ['Website', clean(b.website)],
  ]
  return {
    kind,
    email: String(b.email ?? '').trim().toLowerCase(),
    firstName: clean(b.firstName) ?? clean(b.firstname),
    lastName: clean(b.lastName) ?? clean(b.lastname),
    company: clean(b.company),
    phone: clean(b.phone) === 'N/A' ? null : clean(b.phone),
    amount: kind === 'mbl_deal' ? num(b.dealValue) : num(q.totalCost),
    lines: lines.filter(([, v]) => v) as [string, string][],
    page: clean(b.source_path) ?? (kind === 'mbl_contact' ? '/contact' : kind === 'mbl_deal' ? '/london-ooh-deals' : null),
    attribution: (b.attribution && typeof b.attribution === 'object') ? b.attribution : {},
  }
}
type Enquiry = ReturnType<typeof normalise>

async function sendToR4(e: Enquiry, submissionId: string) {
  if (!R4_ENQUIRY_WEBHOOK_SECRET) return { status: 'not_sent', urn: null, contactId: null, dealId: null, error: 'R4_ENQUIRY_WEBHOOK_SECRET not set' }
  const a = e.attribution as Record<string, unknown>
  try {
    const res = await fetch(R4_ENQUIRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-webhook-secret': R4_ENQUIRY_WEBHOOK_SECRET },
      body: JSON.stringify({
        route: 'contact',
        form_type: e.kind,
        submission_id: submissionId,
        submitted_at: new Date().toISOString(),
        contact: { email: e.email, firstName: e.firstName, lastName: e.lastName, company: e.company, phone: e.phone },
        message: `${KIND_LABEL[e.kind]} (mediabuyinglondon.co.uk)\n${e.lines.map(([k, v]) => `${k}: ${v}`).join('\n')}`,
        brief: e.amount ? { media_budget: e.amount } : {},
        attribution: Object.fromEntries(Object.entries(a).map(([k, v]) => [k, clean(v)])),
        submission_page: e.page,
      }),
      signal: AbortSignal.timeout(25_000),
    })
    const out: any = await res.json().catch(() => ({}))
    if (!res.ok || out?.ok === false) return { status: 'not_sent', urn: null, contactId: null, dealId: null, error: `intake ${res.status}: ${out?.error ?? 'no detail'}` }
    // Delivered with no deal: R4 matched an existing client and gave the
    // account owner a HubSpot task instead of raising a new deal.
    return { status: out.crm_status === 'delivered' ? (out.hubspot_deal_id ? 'delivered' : 'account_owner') : 'pending', urn: clean(out.deal_urn), contactId: clean(out.hubspot_contact_id), dealId: clean(out.hubspot_deal_id), error: null }
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    return { status: timedOut ? 'pending' : 'not_sent', urn: null, contactId: null, dealId: null, error: String(err instanceof Error ? err.message : err) }
  }
}

function teamEmail(e: Enquiry, crm: Awaited<ReturnType<typeof sendToR4>>) {
  const name = [e.firstName, e.lastName].filter(Boolean).join(' ') || '-'
  const rows: [string, string][] = [['Name', name], ['Company', e.company ?? '-'], ['Email', e.email], ['Phone', e.phone ?? '-'], ...e.lines]
  const status = crm.status === 'delivered'
    ? `In HubSpot as <strong>${escapeHtml(crm.urn ?? '')}</strong>${crm.dealId ? ` (<a href="https://app.hubspot.com/contacts/139805116/record/0-3/${crm.dealId}">open deal</a>)` : ''}`
    : crm.status === 'account_owner'
      ? `<strong>No new deal</strong>: HubSpot already has this person or their company as a client, so R4 sent it to the account owner as a HubSpot task.`
    : crm.status === 'pending'
      ? `Received by the R4 intake${crm.urn ? ` as <strong>${escapeHtml(crm.urn)}</strong>` : ''}; HubSpot delivery is retrying automatically.`
      : `<strong style="color:#b00020">NOT in HubSpot</strong>: the R4 intake could not be reached (${escapeHtml(crm.error ?? 'unknown')}). Raise this deal by hand.`
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111">
    <h2 style="margin:0 0 8px;font-size:18px">New ${escapeHtml(KIND_LABEL[e.kind].toLowerCase())} enquiry: ${escapeHtml(e.company ?? name)}</h2>
    <p style="margin:0 0 16px">${status}</p>
    <table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) => `<tr><td style="border:1px solid #eee;padding:8px;font-weight:600;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td><td style="border:1px solid #eee;padding:8px;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`).join('')}</table>
  </div>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ success: false, error: 'POST only' }, 405)
  let body: any
  try { body = await req.json() } catch { return json({ success: false, error: 'Invalid JSON' }, 400) }

  const e = normalise(body)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)) return json({ success: false, error: 'A valid email is required' }, 400)

  const submissionId = crypto.randomUUID()
  const { error: insertError } = await supabase.from('site_enquiries').insert({
    id: submissionId, form_type: e.kind, source: clean(body.source) ?? clean(body.submissionType),
    email: e.email, name: [e.firstName, e.lastName].filter(Boolean).join(' ') || null,
    company: e.company, phone: e.phone, amount: e.amount, payload: body,
  })
  if (insertError) console.error('site_enquiries insert failed (carrying on)', insertError)

  const crm = await sendToR4(e, submissionId)
  if (crm.status === 'not_sent') console.error('R4 intake not reached', crm.error)
  if (!insertError) {
    await supabase.from('site_enquiries').update({
      crm_status: crm.status, crm_error: crm.error, hubspot_contact_id: crm.contactId, hubspot_deal_id: crm.dealId, deal_urn: crm.urn,
    }).eq('id', submissionId)
  }

  EdgeRuntime.waitUntil((async () => {
    const to = (Deno.env.get('INTERNAL_EMAILS') || 'matt@r4advertising.agency,shane@r4advertising.agency').split(',').map((s) => s.trim()).filter(Boolean)
    const subject = `${crm.status === 'not_sent' ? '[NOT IN HUBSPOT] ' : ''}New ${KIND_LABEL[e.kind].toLowerCase()} enquiry (MBL)${crm.urn ? ` ${crm.urn}` : ''} — ${e.company ?? e.email}`
    try {
      await supabase.functions.invoke('send-email', {
        body: { to, subject, html: teamEmail(e, crm), brand_name: 'Media Buying London', brand_from: 'Media Buying London <quotes@mediabuyinglondon.co.uk>' },
      })
    } catch (err) { console.error('Team email error', err) }
  })())

  // success stays true once the enquiry is saved: the callers treat false as "your message was not sent".
  return json({ success: !insertError || crm.status !== 'not_sent', submissionId, urn: crm.urn, contactId: crm.contactId, dealId: crm.dealId, crmStatus: crm.status })
})
