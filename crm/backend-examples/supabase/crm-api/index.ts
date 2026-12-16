// crm-api: the Inner Sparc CRM backend as one Supabase Edge Function.
// The browser never touches your tables. It calls this function with a short-lived session token,
// and the function reads and writes with the service-role key (which stays on the server).
// Routes match js/config.js > endpoints, so the front end only needs mode:'rest' and the base URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { listTables, queryData } from './data.ts';
import { listConvos, metaWebhook, saveConvo, sendReply } from './meta.ts';
import { previewArchive, storageStats, transferChunk } from './storage.ts';
import { AS_STEPS, RECRUIT_STAGES, day, fixStage, fromCase, fromLead, fromRecruit, fromTask, isTrue, norm, num, same, signToken, toActivity, toAdmin, toAgentDir, toCampaign, toCase, toLead, toRecruit, toReport, toTask, verifyToken } from './map.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(URL_, KEY, { auth: { persistSession: false } });

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' };
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const ok = (data: unknown = {}) => out({ ok: true, data });
const must = (r: { data: any; error: any }): any => { if (r.error) throw new HttpError(500, r.error.message); return r.data; };
const like = (s: string) => s.replace(/[\\%_]/g, c => '\\' + c);
const now = () => new Date().toISOString();
const rowId = () => Date.now();   // value for the mirror tables' required _sheet_row column

const BLOCKED = /^(inactive|disabled|suspended|deleted)$/i;
const LEAD_COLS = 'id,name,contact,email,temperature,source,stage,budget,property,agent,lastContact,notes,createdAt,followUpDate,full_name,phone_number,db_created_at';
const POOL_FILTER = 'agent.is.null,agent.eq.,agent.eq.Unassigned';

type User = { email: string; role: 'Agent' | 'Admin'; name: string };
const TABLE = { Agent: 'Agent_Accounts', Admin: 'Admin_Accounts' } as const;

// ---- login throttle (per function instance; a database-backed counter is better for production) ----
const fails = new Map<string, { n: number; until: number }>();
const locked = (k: string) => { const f = fails.get(k); return !!f && f.until > Date.now(); };
const fail = (k: string) => { const f = fails.get(k) || { n: 0, until: 0 }; f.n++; if (f.n >= 5) { f.until = Date.now() + 10 * 60_000; f.n = 0; } fails.set(k, f); };

async function findAccount(login: string) {
  const pat = like(login.trim());
  for (const role of ['Admin', 'Agent'] as const) {
    for (const col of ['username', 'email']) {
      const rows = must(await db.from(TABLE[role]).select('*').ilike(col, pat).limit(2));
      if (rows && rows.length === 1) return { role, row: rows[0] };
    }
  }
  return null;
}

// Names this person's leads are filed under (account name plus directory name).
async function aliases(u: User) {
  const set = new Set<string>([u.name, u.name.trim()]);
  if (u.role === 'Agent') { const g = must(await db.from('Agents').select('name').ilike('email', like(u.email)).limit(1)); (g || []).forEach((x: any) => x.name && set.add(x.name).add(x.name.trim())); }
  return [...set].filter(Boolean);
}
const owns = (u: User, al: string[], agent: string) => u.role === 'Admin' || al.some(a => norm(a) === norm(agent));

async function userFrom(req: Request): Promise<User> {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const p = await verifyToken(tok, KEY);
  if (!p) throw new HttpError(401, 'Your session has expired. Please sign in again.');
  return { email: p.email as string, role: p.role as User['role'], name: p.name as string };
}
const adminOnly = (u: User) => { if (u.role !== 'Admin') throw new HttpError(403, 'Admins only.'); };

async function me(u: User) {
  const acc = must(await db.from(TABLE[u.role]).select('name,username,email').ilike('email', like(u.email)).limit(1))?.[0] || {};
  const pr = must(await db.from('crm_profiles').select('avatar,cover').eq('email', u.email.toLowerCase()).limit(1))?.[0] || {};
  return { name: (acc.name || u.name || '').trim(), email: u.email, role: u.role, username: acc.username || '', avatar: pr.avatar || '', cover: pr.cover || '' };
}

const handlers: Record<string, (c: { u: User; p: RegExpMatchArray; body: any; q: URLSearchParams }) => Promise<unknown>> = {
  // ---------- workspace ----------
  async 'GET /workspace'({ u }) {
    const al = await aliases(u), isAdmin = u.role === 'Admin';
    let leadQ = db.from('GMerged_Leads').select(LEAD_COLS).order('createdAt', { ascending: false }).limit(5000);
    leadQ = isAdmin ? leadQ.not('agent', 'is', null).neq('agent', '').neq('agent', 'Unassigned') : leadQ.in('agent', al);
    const [leads, pool, poolN, tasks, cases, accounts, camps, threads, recruits] = await Promise.all([
      leadQ,
      db.from('GMerged_Leads').select(LEAD_COLS).or(POOL_FILTER).order('createdAt', { ascending: false }).limit(100),
      db.from('GMerged_Leads').select('id', { count: 'exact', head: true }).or(POOL_FILTER),
      db.from('crm_tasks').select('*').ilike('agent_email', like(u.email)),
      isAdmin ? db.from('Aftersales_Tracker').select('*').limit(500) : db.from('Aftersales_Tracker').select('*').in('agent', al),
      db.from('Agent_Accounts').select('name,email,status').order('name'),
      isAdmin ? db.from('Email Campaigns').select('*').order('Created At', { ascending: false }).limit(200) : db.from('Email Campaigns').select('*').ilike('Created By', like(u.email)).order('Created At', { ascending: false }).limit(200),
      isAdmin ? db.from('Client Email Threads').select('*').order('Last Client Reply At', { ascending: false }).limit(200) : db.from('Client Email Threads').select('*').ilike('Agent Email', like(u.email)).order('Last Client Reply At', { ascending: false }).limit(200),
      (isAdmin ? db.from('crm_recruits').select('*') : db.from('crm_recruits').select('*').eq('recruiter_email', norm(u.email))).order('last_activity_at', { ascending: false }).limit(1000),
    ]);
    const campRows = must(camps) || [], ids = campRows.map((c: any) => c['Campaign ID']);
    const sends = ids.length ? must(await db.from('Email Send Log').select('"Campaign ID","Opened At"').in('Campaign ID', ids)) : [];
    const opened: Record<string, number> = {}; (sends || []).forEach((s: any) => { if (String(s['Opened At'] || '').trim()) opened[s['Campaign ID']] = (opened[s['Campaign ID']] || 0) + 1; });
    const thr = (must(threads) || []).filter((t: any) => String(t['Last Client Reply At'] || '').trim());
    const msgs = thr.length ? must(await db.from('Client Email Messages').select('*').in('Thread ID', thr.map((t: any) => t['Thread ID']))) : [];
    const text = (h: string) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    return {
      me: await me(u),
      leads: (must(leads) || []).map(toLead),
      unassigned: (must(pool) || []).map(toLead), unassignedCount: poolN.count || 0,
      tasks: (must(tasks) || []).map(toTask), cases: (must(cases) || []).map(toCase), recruits: (must(recruits) || []).map(toRecruit),
      agents: (must(accounts) || []).filter((a: any) => !BLOCKED.test(a.status || '')).map((a: any) => ({ name: (a.name || '').trim(), email: a.email })),
      emails: campRows.map((r: any) => ({ ...toCampaign(r), opened: opened[r['Campaign ID']] || 0 })),
      replies: thr.map((t: any) => {
        const m = (msgs || []).filter((x: any) => x['Thread ID'] === t['Thread ID']).sort((a: any, b: any) => String(a.Timestamp).localeCompare(String(b.Timestamp)));
        const thread = m.map((x: any) => ({ from: /out|sent|agent/i.test(x.Direction || '') ? 'me' : 'them', text: text(x.Body), at: x.Timestamp }));
        const last = [...thread].reverse().find(x => x.from === 'them');
        return { id: t['Thread ID'], client: t['Lead Name'] || t['Client Email'], email: t['Client Email'], leadId: t['Lead ID'] || '', repliedTo: t['Subject'] || '', lastMessage: last ? last.text : '', lastReply: t['Last Client Reply At'], thread };
      }),
      posts: [], ...await listConvos(db, 60).catch(() => ({ convos: [], pages: [] })),   // Facebook posting is not connected yet
    };
  },

  // ---------- leads ----------
  async 'PUT /leads/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]), al = await aliases(u);
    const cur = must(await db.from('GMerged_Leads').select('id,agent,stage,name').eq('id', id).limit(1))?.[0];
    if (!cur) throw new HttpError(404, 'Lead not found.');
    if (!owns(u, al, cur.agent)) throw new HttpError(403, 'This lead belongs to another agent.');
    const patch: Record<string, unknown> = fromLead(body);
    if (body.stage && fixStage(body.stage) !== fixStage(cur.stage)) patch.stageEnteredAt = now();
    if (u.role === 'Admin' && body.agent !== undefined && body.agent !== cur.agent) {
      patch.agent = body.agent;
      must(await db.from('Lead_Assignment_History').insert({ _sheet_row: rowId(), timestamp: now(), leadId: id, leadName: cur.name, action: cur.agent ? 'Reassigned' : 'Assigned', previousAgent: cur.agent || 'Unassigned', newAgent: body.agent, performedBy: u.name, performedByEmail: u.email }));
    }
    const row = must(await db.from('GMerged_Leads').update(patch).eq('id', id).select(LEAD_COLS).limit(1))?.[0];
    if (body.activity && body.activity.text) await addActivity(id, body.activity.type, body.activity.text, u);
    return toLead(row);
  },
  async 'POST /leads'({ u, body }) {
    const id = 'L' + Date.now(), agent = u.role === 'Admin' ? (body.agent || '') : u.name.trim();
    must(await db.from('GMerged_Leads').insert({ id, ...fromLead({ ...body, lastActivityAt: now() }), agent, originalAgent: agent, createdAt: now(), stageEnteredAt: now() }));
    await addActivity(id, 'System', 'Lead created', u);
    return { id };
  },
  async 'GET /leads/:id/activities'({ u, p }) {
    const id = decodeURIComponent(p[1]), al = await aliases(u);
    const cur = must(await db.from('GMerged_Leads').select('agent').eq('id', id).limit(1))?.[0];
    if (!cur) throw new HttpError(404, 'Lead not found.');
    if (!owns(u, al, cur.agent)) throw new HttpError(403, 'This lead belongs to another agent.');
    return (must(await db.from('Lead_Activities').select('*').eq('leadId', id).order('createdAt', { ascending: false }).limit(100)) || []).map(toActivity);
  },
  async 'POST /leads/:id/claim'({ u, p }) {
    const id = decodeURIComponent(p[1]);
    const row = must(await db.from('GMerged_Leads').update({ agent: u.name.trim(), originalAgent: u.name.trim(), stageEnteredAt: now() }).eq('id', id).or(POOL_FILTER).select(LEAD_COLS).limit(1))?.[0];
    if (!row) throw new HttpError(409, 'Lead was already claimed by someone else.');
    await addActivity(id, 'System', 'Claimed by ' + u.name.trim(), u);
    must(await db.from('Lead_Assignment_History').insert({ _sheet_row: rowId(), timestamp: now(), leadId: id, leadName: row.name, action: 'Claimed', previousAgent: 'Unassigned', newAgent: u.name.trim(), performedBy: u.name.trim(), performedByEmail: u.email }));
    return toLead(row);
  },
  async 'POST /leads/:id/transfer'({ u, p, body }) {
    const id = decodeURIComponent(p[1]), al = await aliases(u);
    const lead = must(await db.from('GMerged_Leads').select('id,name,agent,property').eq('id', id).limit(1))?.[0];
    if (!lead) throw new HttpError(404, 'Lead not found.');
    if (!owns(u, al, lead.agent)) throw new HttpError(403, 'You can only transfer your own leads.');
    const dest = must(await db.from('Agent_Accounts').select('email,name').ilike('name', like(String(body.to || '').trim())).limit(1))?.[0];
    if (!dest) throw new HttpError(400, 'That agent was not found.');
    must(await db.from('Lead_Transfer_Requests').insert({ _sheet_row: rowId(), requestId: 'TR-' + crypto.randomUUID().slice(0, 8), token: crypto.randomUUID(), leadId: id, leadName: lead.name, fromAgent: lead.agent, toAgent: dest.name, requesterEmail: u.email, destinationEmail: dest.email, requestedAt: now(), expiresAt: new Date(Date.now() + 48 * 3600_000).toISOString(), status: 'PENDING', requesterName: u.name, project: lead.property || '', decisionReason: String(body.reason || '').slice(0, 300) }));
    return { status: 'PENDING' };
  },

  // ---------- recruitment (people applying to become agents) ----------
  async 'PUT /recruits/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]), isAdmin = u.role === 'Admin';
    const cur = must(await db.from('crm_recruits').select('recruiter,recruiter_email,activities').eq('id', id).limit(1))?.[0];
    if (cur && !isAdmin && cur.recruiter_email !== norm(u.email)) throw new HttpError(403, 'This recruit belongs to another agent.');
    const row: Record<string, unknown> = fromRecruit(body);
    if ((!cur || 'name' in row) && !row.name) throw new HttpError(400, 'Name is required.');
    if (row.stage !== undefined && !RECRUIT_STAGES.includes(row.stage as string)) throw new HttpError(400, 'Unknown recruitment stage.');
    // New recruits belong to whoever adds them. Only admins can pick someone else.
    if (!cur) Object.assign(row, { id, recruiter: u.name.trim(), recruiter_email: norm(u.email) });
    const to = String(body.recruiter || '').trim();
    if (isAdmin && to && norm(to) !== norm(cur ? cur.recruiter : u.name)) {
      const acc = norm(to) === norm(u.name) ? u : must(await db.from('Agent_Accounts').select('name,email').ilike('name', like(to) + '%').limit(20))?.find((a: any) => norm(a.name) === norm(to));
      if (!acc) throw new HttpError(400, 'That agent was not found.');
      Object.assign(row, { recruiter: acc.name.trim(), recruiter_email: norm(acc.email) });
    }
    if (body.activity && body.activity.text) {
      row.last_activity_at = now();
      row.activities = [{ id: crypto.randomUUID(), type: String(body.activity.type || 'Other').slice(0, 30), text: String(body.activity.text).slice(0, 300), at: now(), by: u.name.trim() }, ...(cur?.activities || [])].slice(0, 200);
    }
    if (!Object.keys(row).length) return { id };
    must(cur ? await db.from('crm_recruits').update(row).eq('id', id) : await db.from('crm_recruits').insert(row));
    return { id };
  },

  // ---------- calendar tasks ----------
  async 'PUT /tasks/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]);
    if (!String(body.title || '').trim()) throw new HttpError(400, 'Title is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ''))) throw new HttpError(400, 'Invalid date.');
    const ex = must(await db.from('crm_tasks').select('agent_email').eq('id', id).limit(1))?.[0];
    if (ex && norm(ex.agent_email) !== norm(u.email)) throw new HttpError(403, 'Not your task.');
    must(await db.from('crm_tasks').upsert(fromTask({ ...body, id: body.id || id }, u.email.toLowerCase())));
    return { id: body.id || id };
  },
  async 'DELETE /tasks/:id'({ u, p }) { must(await db.from('crm_tasks').delete().eq('id', decodeURIComponent(p[1])).ilike('agent_email', like(u.email))); return { id: p[1] }; },

  // ---------- aftersales ----------
  async 'PUT /aftersales/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]), al = await aliases(u);
    const ex = must(await db.from('Aftersales_Tracker').select('id,agent').eq('id', id).limit(1))?.[0];
    if (ex && !owns(u, al, ex.agent)) throw new HttpError(403, 'This case belongs to another agent.');
    const cols = fromCase(body);
    if (ex) must(await db.from('Aftersales_Tracker').update(cols).eq('id', id));
    else must(await db.from('Aftersales_Tracker').insert({ id, ...cols, agent: u.role === 'Admin' ? (body.agent || '') : u.name.trim(), createdAt: now() }));
    return { id };
  },

  // ---------- emails ----------
  async 'PUT /emails/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]);
    const ex = must(await db.from('Email Campaigns').select('"Campaign ID","Created By",Status').eq('Campaign ID', id).limit(1))?.[0];
    if (ex && u.role !== 'Admin' && norm(ex['Created By']) !== norm(u.email)) throw new HttpError(403, 'Not your email.');
    // Sending itself is done by your existing mail job: it picks up "Scheduled" campaigns.
    const status = body.status === 'Sent' ? 'Scheduled' : (body.status || 'Draft');
    const row = { 'Subject': String(body.subject || '').slice(0, 200), 'Recipient Mode': (body.spec && body.spec.type) || 'specific', 'Recipient Value': body.to || '', 'Body HTML': body.body || '', 'Status': status, 'Scheduled For': status === 'Scheduled' ? now() : '', 'Recipient Count': String(body.recipients ?? 1) };
    if (ex) must(await db.from('Email Campaigns').update(row).eq('Campaign ID', id));
    else must(await db.from('Email Campaigns').insert({ 'Campaign ID': id, 'Created At': now(), 'Created By': u.email, ...row }));
    return { id, notice: status === 'Scheduled' ? 'Saved and scheduled. It goes out when your mail job runs.' : 'Draft saved' };
  },
  async 'DELETE /emails/:id'({ u, p }) {
    let q = db.from('Email Campaigns').delete().eq('Campaign ID', decodeURIComponent(p[1])); if (u.role !== 'Admin') q = q.ilike('Created By', like(u.email));
    must(await q); return { id: p[1] };
  },
  async 'GET /emails/replies'(c) { return (await handlers['GET /workspace'](c) as any).replies; },

  // ---------- Sparky help chat (answers come from the "Sparky Knowledge" table) ----------
  async 'GET /sparky'({ u }) {
    const rows = must(await db.from('Sparky Knowledge').select('Category,Question,Response,Role').in('Role', ['All', u.role]).limit(500)) || [];
    return rows.filter((r: any) => r.Question && r.Response).map((r: any) => ({ q: r.Question, a: r.Response, cat: String(r.Category || '').replace(/^[^A-Za-z]+/, '') }));
  },

  // ---------- Messenger (direct to Meta; see meta.ts) ----------
  async 'GET /conversations'() { return await listConvos(db); },
  async 'PUT /conversations/:id'({ p, body }) {
    try { return await saveConvo(db, decodeURIComponent(p[1]), body); } catch (e) { throw new HttpError(400, (e as Error).message); }
  },
  async 'POST /conversations/:id/messages'({ u, p, body }) {
    try { return await sendReply(db, decodeURIComponent(p[1]), body.text, u.name, body.attachments); } catch (e) { throw new HttpError(400, (e as Error).message); }
  },
  // ---------- posts: not connected yet ----------
  async 'PUT /posts/:id'() { throw new HttpError(501, 'Facebook posting is not connected to this backend yet.'); },
  async 'DELETE /posts/:id'() { throw new HttpError(501, 'Facebook posting is not connected to this backend yet.'); },

  // ---------- profile ----------
  async 'PUT /profile'({ u, body }) {
    const cur = await me(u), acc = TABLE[u.role];
    if (body.email !== undefined && norm(body.email) !== norm(cur.email)) throw new HttpError(400, 'Ask an administrator to change your email address.');
    if (body.username !== undefined) {
      const un = String(body.username).trim();
      if (un && !/^[A-Za-z0-9._&-]{3,40}$/.test(un)) throw new HttpError(400, 'Use 3-40 letters, numbers, dots, underscores or hyphens.');
      if (un) for (const t of Object.values(TABLE)) { const dup = must(await db.from(t).select('email').ilike('username', like(un)).neq('email', cur.email).limit(1)); if (dup && dup.length) throw new HttpError(400, 'That username is already taken.'); }
      must(await db.from(acc).update({ username: un }).ilike('email', like(u.email)));
    }
    const pr: Record<string, unknown> = {};
    if (body.avatar !== undefined) pr.avatar = String(body.avatar).slice(0, 400_000);
    if (body.cover !== undefined) pr.cover = String(body.cover).slice(0, 900_000);
    if (Object.keys(pr).length) must(await db.from('crm_profiles').upsert({ email: u.email.toLowerCase(), ...pr, updated_at: now() }));
    return await me(u);
  },
  async 'POST /profile/password'({ u, body }) {
    const t = TABLE[u.role], row = must(await db.from(t).select('pin').ilike('email', like(u.email)).limit(1))?.[0];
    if (!row || !same(row.pin, String(body.current || ''))) throw new HttpError(400, 'Your current password is not correct.');
    if (!/^\d{4}$/.test(String(body.next || ''))) throw new HttpError(400, 'Your PIN must be exactly 4 digits.');
    must(await db.from(t).update({ pin: String(body.next) }).ilike('email', like(u.email)));
    return { ok: true };
  },

  // ---------- support reports ----------
  async 'PUT /support-reports/:id'({ u, p, body }) {
    const id = decodeURIComponent(p[1]);
    const ex = must(await db.from('Support Reports').select('"Report ID"').eq('Report ID', id).limit(1))?.[0];
    if (ex) { adminOnly(u); must(await db.from('Support Reports').update({ 'Status': body.status, 'Admin Notes': body.note || '', 'Priority': body.priority }).eq('Report ID', id)); }
    else must(await db.from('Support Reports').insert({ _sheet_row: rowId(), 'Report ID': id, 'Timestamp': now(), 'Agent / User': u.name, 'Email': u.email, 'Category / Module': body.workspace || '', 'Specific Issue': body.issue || '', 'Priority': body.priority || 'Medium', 'Description': String(body.details || '').slice(0, 2000), 'Status': 'New', 'Reporter Account': u.email }));
    return { id };
  },

  // ---------- admin ----------
  async 'GET /admin/overview'({ u }) {
    adminOnly(u);
    const [ag, ad, rp] = await Promise.all([db.from('Agents').select('*').order('name'), db.from('Admin_Accounts').select('email,id,name,username,phone,status'), db.from('Support Reports').select('*').order('Timestamp', { ascending: false }).limit(300)]);
    return { agentsDir: (must(ag) || []).map(toAgentDir), admins: (must(ad) || []).map(toAdmin), reports: (must(rp) || []).map(toReport) };
  },
  async 'GET /admin/data/tables'({ u, q }) {
    adminOnly(u);
    const d = Number(q.get('days')); return await listTables(db, d > 0 ? Math.min(d, 3650) : null);
  },
  async 'GET /admin/data'({ u, q }) {
    adminOnly(u);
    const d = Number(q.get('days'));
    const r: any = await queryData(db, { table: q.get('table') || '', page: Math.max(0, Number(q.get('page')) || 0), q: (q.get('q') || '').slice(0, 100), col: q.get('col') || '', days: d > 0 ? Math.min(d, 3650) : null });
    if (r.notFound) throw new HttpError(404, 'Unknown table.');
    return r;
  },
  async 'GET /admin/storage'({ u }) { adminOnly(u); return await storageStats(db); },
  async 'GET /admin/storage/preview'({ u, q }) {
    adminOnly(u);
    return await previewArchive(db, Math.min(60, Math.max(1, Number(q.get('months')) || 6)));
  },
  async 'POST /admin/storage/transfer'({ u, body }) {
    adminOnly(u);
    if (body.confirm !== 'TRANSFER') throw new HttpError(400, 'Confirmation is required.');
    try { return await transferChunk(db, { table: String(body.table || ''), months: Math.min(60, Math.max(1, Number(body.months) || 6)), by: u.email }); }
    catch (e) { throw new HttpError(400, (e as Error).message); }
  },
  async 'PUT /admin/agents/:id'({ u, body }) {
    adminOnly(u);
    const email = String(body.email || '').trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'A valid email is required.');
    const row = { name: String(body.name || '').trim(), role: body.role || 'Sales Agent', team: body.team || '', contact: body.phone || '', status: body.status === 'Inactive' ? 'Inactive' : 'Active' };
    const ex = must(await db.from('Agents').select('email').ilike('email', like(email)).limit(1));
    if (ex && ex.length) must(await db.from('Agents').update(row).ilike('email', like(email))); else must(await db.from('Agents').insert({ email, ...row }));
    must(await db.from('Agent_Accounts').update({ status: row.status === 'Inactive' ? 'inactive' : 'active' }).ilike('email', like(email)));
    return { id: email };
  },
  async 'PUT /admin/admins/:id'({ u, body }) {
    adminOnly(u);
    const email = String(body.email || '').trim();
    const ex = must(await db.from('Admin_Accounts').select('email').ilike('email', like(email)).limit(1));
    if (!ex || !ex.length) throw new HttpError(400, 'New admin accounts are created in the Admin_Accounts table (they need a PIN).');
    must(await db.from('Admin_Accounts').update({ name: body.name, username: body.username, phone: body.phone || '', status: body.status === 'inactive' ? 'inactive' : 'active' }).ilike('email', like(email)));
    return { id: email };
  },
  async 'DELETE /admin/admins/:id'({ u, p }) {
    adminOnly(u);
    const email = decodeURIComponent(p[1]); if (norm(email) === norm(u.email)) throw new HttpError(400, 'You cannot remove your own account.');
    must(await db.from('Admin_Accounts').update({ status: 'inactive' }).ilike('email', like(email)));   // deactivated, not erased
    return { id: email };
  },
};

async function addActivity(leadId: string, type: string, text: string, u: User) {
  must(await db.from('Lead_Activities').insert({ _sheet_row: rowId(), id: 'ACT-' + Date.now(), leadId, type: type || 'Other', description: String(text).slice(0, 1000), author: u.name.trim(), createdAt: now(), agent: u.name.trim() }));
}

// Routes that do not need a session.
async function publicRoute(method: string, path: string, body: any): Promise<Response | null> {
  if (method === 'POST' && path === '/auth/login') {
    const login = String(body.username || '').trim(), pw = String(body.password || '');
    if (!login || !pw) throw new HttpError(400, 'Enter your username and password.');
    const k = norm(login); if (locked(k)) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
    const acc = await findAccount(login);
    if (!acc || !same(acc.row.pin, pw) || BLOCKED.test(acc.row.status || '')) { fail(k); throw new HttpError(401, 'Invalid username or password.'); }
    fails.delete(k);
    const user = { email: acc.row.email, role: acc.role, name: (acc.row.name || '').trim() };
    return ok({ token: await signToken(user, KEY), user: { ...user, username: acc.row.username || '' } });
  }
  if (method === 'POST' && path === '/auth/logout') return ok();
  if (method === 'POST' && path === '/auth/forgot-password') {
    const email = String(body.email || '').trim(), found = email ? await findAccount(email) : null;
    if (found) must(await db.from('Support Reports').insert({ _sheet_row: rowId(), 'Report ID': 'PW' + Date.now(), 'Timestamp': now(), 'Agent / User': found.row.name, 'Email': found.row.email, 'Category / Module': 'Login', 'Specific Issue': 'Password reset request', 'Priority': 'Medium', 'Description': 'Reset requested from the login page.', 'Status': 'New' }));
    return ok();   // same answer whether or not the account exists
  }
  if (method === 'POST' && path === '/support/messages') {
    const msg = String(body.message || '').trim().slice(0, 1000); if (!msg) throw new HttpError(400, 'Write a message first.');
    must(await db.from('Support Reports').insert({ _sheet_row: rowId(), 'Report ID': 'R' + Date.now(), 'Timestamp': now(), 'Agent / User': 'Login page', 'Category / Module': body.kind === 'report' ? 'Login problem' : 'Login help', 'Specific Issue': body.kind === 'report' ? 'Problem report' : 'Help request', 'Priority': 'Medium', 'Description': msg, 'Status': 'New' }));
    return ok();
  }
  return null;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const url = new URL(req.url), path = url.pathname.replace(/^.*\/crm-api/, '') || '/';
    if (path === '/webhook/meta') return await metaWebhook(req, db);   // Meta calls this directly; it is checked by signature, not by login
    const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await req.json().catch(() => ({}));
    const pub = await publicRoute(req.method, path, body); if (pub) return pub;
    const u = await userFrom(req);
    for (const key of Object.keys(handlers)) {
      const [m, pat] = key.split(' '); if (m !== req.method) continue;
      const hit = path.match(new RegExp('^' + pat.replace(/:id/g, '([^/]+)') + '/?$'));
      if (hit) return ok(await handlers[key]({ u, p: hit, body, q: url.searchParams }));
    }
    throw new HttpError(404, 'Unknown route: ' + req.method + ' ' + path);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    return out({ ok: false, error: status === 500 ? 'Something went wrong on the server.' : (e as Error).message }, status);
  }
});
