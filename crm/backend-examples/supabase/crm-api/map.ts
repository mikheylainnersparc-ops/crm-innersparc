// Pure helpers for crm-api: no imports, no network. Row <-> app shape mapping and session tokens.

export const STAGES = ['Inquiry Stage', 'Qualifying Stage', 'Presentation Stage', 'Site Tour', 'Closed Sales', 'Closed Lost'];
export const AS_STEPS = 6;

export const num = (v: unknown) => Number(String(v ?? '').replace(/[^0-9.]/g, '')) || 0;
export const day = (v: unknown) => { const s = String(v ?? ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
export const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export const fixStage = (s: unknown) => STAGES.find(x => x.toLowerCase() === norm(s)) || String(s ?? '').trim();
export const isTrue = (v: unknown) => v === true || /^(true|yes|1|y)$/i.test(String(v ?? ''));

// A lead row from the "GMerged_Leads" mirror -> the shape the screens use.
export function toLead(r: any) {
  return {
    id: r.id, name: r.name || r.full_name || '', email: r.email || '', phone: r.contact || r.phone_number || '',
    temperature: r.temperature || '', stage: fixStage(r.stage), budget: num(r.budget), source: r.source || '', project: r.property || '',
    agent: r.agent || '', createdAt: r.createdAt || r.db_created_at || '', lastActivityAt: r.lastContact || r.createdAt || r.db_created_at || '',
    followUpDate: day(r.followUpDate), notes: r.notes || '', awaitingReply: false, activities: [],
  };
}

// App lead -> columns to update. Only fields the screens edit; never id, agent or createdAt.
export function fromLead(l: any) {
  const o: Record<string, unknown> = {};
  const put = (col: string, v: unknown) => { if (v !== undefined) o[col] = v === null ? '' : v; };
  put('name', l.name); put('contact', l.phone); put('email', l.email); put('temperature', l.temperature); put('source', l.source);
  put('stage', l.stage); if (l.budget !== undefined) o.budget = String(l.budget ?? ''); put('property', l.project); put('notes', l.notes);
  put('followUpDate', l.followUpDate); put('lastContact', l.lastActivityAt);
  return o;
}

export const toActivity = (a: any) => ({ id: a.id, type: a.type || 'Other', text: a.description || '', at: a.createdAt || a.db_created_at || '' });

// ---- recruitment: people applying to become agents (table crm_recruits) ----
export const RECRUIT_STAGES = ['New Applicant', 'Contacted', 'Interview', 'Training', 'Onboarded', 'Not Proceeding'];
export const toRecruit = (r: any) => ({
  id: r.id, name: r.name, phone: r.phone, email: r.email, area: r.area, experience: r.experience, source: r.source, stage: r.stage, recruiter: r.recruiter,
  followUpDate: r.follow_up_date || '', notes: r.notes, createdAt: r.created_at, lastActivityAt: r.last_activity_at, activities: r.activities || [],
});
// Only the fields that were sent; never id, recruiter or timestamps.
export function fromRecruit(b: any) {
  const o: Record<string, unknown> = {}, max: Record<string, number> = { name: 80, phone: 30, email: 120, area: 80, experience: 60, source: 60, stage: 40, notes: 2000 };
  for (const k of Object.keys(max)) if (b[k] !== undefined) o[k] = String(b[k] ?? '').trim().slice(0, max[k]);
  if (b.followUpDate !== undefined) o.follow_up_date = day(b.followUpDate) || null;
  return o;
}

export function toCase(r: any) {
  const steps: any[] = [];
  for (let i = 1; i <= AS_STEPS; i++) {
    let files: unknown[] = []; try { const f = JSON.parse(r['step' + i + 'Files'] || '[]'); if (Array.isArray(f)) files = f; } catch { /* not JSON */ }
    steps.push({ status: r['step' + i + 'Status'] || 'Pending', notes: r['step' + i + 'Notes'] || '', files, doneAt: r['step' + i + 'Status'] === 'Done' ? (r['step' + i + 'Date'] || '') : '' });
  }
  return { id: r.id, leadId: r.leadId || '', buyer: r.buyerName || '', phone: '', project: r.project || '', unit: r.houseModel || '', tcp: 0, agent: r.agent || '', startedAt: r.createdAt || '', updatedAt: r.db_updated_at || r.createdAt || '', steps };
}

export function fromCase(c: any) {
  const o: Record<string, unknown> = { buyerName: c.buyer, project: c.project, houseModel: c.unit, leadId: c.leadId || null };
  const cur = (c.steps || []).findIndex((s: any) => s.status !== 'Done');
  o.currentStep = String(cur < 0 ? AS_STEPS : cur + 1);
  o.overallStatus = cur < 0 ? 'Completed' : (c.steps.some((s: any) => s.status === 'Blocked') ? 'Blocked' : 'In Progress');
  (c.steps || []).forEach((s: any, i: number) => { const n = i + 1; o['step' + n + 'Status'] = s.status; o['step' + n + 'Notes'] = s.notes || ''; o['step' + n + 'Date'] = s.doneAt || ''; o['step' + n + 'Files'] = JSON.stringify(s.files || []); });
  return o;
}

export const toTask = (r: any) => ({ id: r.id, type: r.type || 'Task', leadId: r.lead_id || '', title: r.title, date: r.date, time: r.time || '', priority: r.priority || 'Normal', done: !!r.done });
export const fromTask = (t: any, email: string) => ({ id: t.id, agent_email: email, type: t.type || 'Task', lead_id: t.leadId || null, title: String(t.title || '').slice(0, 140), date: t.date, time: t.time || '', priority: t.priority || 'Normal', done: !!t.done, updated_at: new Date().toISOString() });

export function toCampaign(r: any) {
  const mode = r['Recipient Mode'] || '', val = r['Recipient Value'] || '', n = num(r['Recipient Count']);
  const audience = mode === 'specific' ? (n === 1 ? '1 specific recipient' : n + ' recipients') : mode === 'all' ? 'Everyone' : mode || 'Recipients';
  const status = ['Sent', 'Draft', 'Scheduled', 'Failed'].find(s => s === r['Status']) || r['Status'] || 'Draft';
  return { id: r['Campaign ID'], subject: r['Subject'] || '', body: r['Body HTML'] || '', audience, to: mode === 'specific' ? String(val).split('|')[0] : '', recipients: n, opened: 0, status, at: r['Sent At'] || r['Created At'] || r.db_created_at || '' };
}

export const toAgentDir = (r: any) => ({ id: r.email, name: r.name || '', role: r.role || '', team: r.team || '', email: r.email, phone: r.contact || '', status: /inactive/i.test(r.status || '') ? 'Inactive' : 'Active', cohort: 'Old' });
export const toAdmin = (r: any) => ({ id: r.email, name: r.name || '', username: r.username || '', email: r.email, phone: r.phone || '', role: 'Admin', status: /inactive|disabled/i.test(r.status || '') ? 'inactive' : 'active' });
export const toReport = (r: any) => ({ id: r['Report ID'], reporter: r['Agent / User'] || '', workspace: r['Category / Module'] || '', issue: r['Specific Issue'] || '', priority: r['Priority'] || 'Medium', status: r['Status'] || 'New', at: r['Timestamp'] || r.db_created_at || '', details: r['Description'] || '', note: r['Admin Notes'] || '' });

// ---- session tokens: HMAC-SHA256, no external library ----
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function hmacKey(secret: string) { return crypto.subtle.importKey('raw', enc.encode('crm-session:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }

export async function signToken(payload: Record<string, unknown>, secret: string, ttlSec = 12 * 3600) {
  const body = b64(enc.encode(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })));
  return body + '.' + b64(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)));
}
export async function verifyToken(token: string, secret: string) {
  const [body, sig] = String(token || '').split('.'); if (!body || !sig) return null;
  try {
    if (!await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64(sig), enc.encode(body))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64(body)));
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}

// Constant-time-ish string compare for PINs.
export const same = (a: string, b: string) => { a = String(a ?? ''); b = String(b ?? ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };
