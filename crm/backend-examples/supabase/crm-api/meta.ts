// Facebook Messenger connection for crm-api (direct to Meta, no third-party bot platform).
//  - metaWebhook: receives messages from Meta (checks Meta's signature) and stores them
//  - listConvos / saveConvo: what the Messenger Inbox screen reads and updates
//  - sendReply: sends an agent's reply as the Page, using the right Meta rule for the time since the customer last wrote
// Secrets (Supabase > Edge Functions > Secrets): META_PAGE_TOKEN, META_APP_SECRET, META_VERIFY_TOKEN (optional META_GRAPH_VERSION).
import { same } from './map.ts';

const env = (k: string) => Deno.env.get(k) || '';
const GRAPH = () => `https://graph.facebook.com/${env('META_GRAPH_VERSION') || 'v23.0'}`;
const DAY = 864e5;
const BUCKET = 'crm-chat-files', MAX_FILES = 5, MAX_BYTES = 5 * 1024 * 1024, MAX_TOTAL = 10 * 1024 * 1024;
const enc = new TextEncoder();
export const metaConfigured = () => !!(env('META_PAGE_TOKEN') && env('META_APP_SECRET') && env('META_VERIFY_TOKEN'));
const must = (r: { data: any; error: any }): any => { if (r.error) throw new Error(r.error.message); return r.data; };
const auth = () => ({ Authorization: 'Bearer ' + env('META_PAGE_TOKEN') });

async function sign(raw: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env('META_APP_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(raw));
  return 'sha256=' + [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const pageNames = new Map<string, string>();
async function pageName(id: string) {
  if (pageNames.has(id)) return pageNames.get(id)!;
  let n = '';
  try { const r = await fetch(`${GRAPH()}/${id}?fields=name`, { headers: auth() }); if (r.ok) n = (await r.json()).name || ''; } catch { /* keep fallback */ }
  if (n) pageNames.set(id, n);
  return n || 'Facebook Page';
}
async function personName(psid: string) {
  try { const r = await fetch(`${GRAPH()}/${psid}?fields=name`, { headers: auth() }); if (r.ok) { const n = (await r.json()).name; if (n) return String(n); } } catch { /* fall through */ }
  return 'Messenger user ' + psid.slice(-4);
}

// Saves one message (and creates the conversation the first time this person writes). Safe to call twice for the same message.
async function store(db: any, p: { pageId: string; psid: string; mid: string; from: 'them' | 'me'; text: string; attachments: unknown[]; at: string }) {
  const id = `${p.pageId}_${p.psid}`;
  let conv = must(await db.from('crm_conversations').select('*').eq('id', id).limit(1))?.[0];
  if (!conv) {
    must(await db.from('crm_conversations').upsert({ id, page_id: p.pageId, psid: p.psid, name: await personName(p.psid), last_message_at: p.at }, { onConflict: 'id', ignoreDuplicates: true }));
    conv = must(await db.from('crm_conversations').select('*').eq('id', id).limit(1))?.[0];
  }
  const ins = must(await db.from('crm_messages').upsert({ id: p.mid, conv_id: id, from_who: p.from, text: p.text, attachments: p.attachments, at: p.at }, { onConflict: 'id', ignoreDuplicates: true }).select('id'));
  if (!ins || !ins.length) return;   // already saved
  const patch: Record<string, unknown> = {};
  if (p.at > String(conv.last_message_at || '')) patch.last_message_at = p.at;
  if (p.from === 'them') { if (!conv.last_customer_at || p.at > conv.last_customer_at) patch.last_customer_at = p.at; patch.unread = (conv.unread || 0) + 1; }
  if (Object.keys(patch).length) must(await db.from('crm_conversations').update(patch).eq('id', id));
}


// Templates (cards, button messages) sent by the Page's other tools arrive as a bare "template" attachment. Rebuild readable text from the payload, or ask Facebook for the message text.
const quickText = (q: any) => Array.isArray(q) && q.length ? '\n\n' + q.map((x: any) => '[ ' + (x.title || x.payload || '') + ' ]').join('  ') : '';
async function templateText(pl: any, mid: string) {
  const lines: string[] = [];
  const btns = (b: any) => (b || []).forEach((x: any) => x && x.title && lines.push('[ ' + x.title + ' ]'));
  if (pl) {
    if (pl.text) lines.push(String(pl.text));
    for (const e of pl.elements || []) { if (e.title) lines.push(String(e.title)); if (e.subtitle) lines.push(String(e.subtitle)); btns(e.buttons); }
    btns(pl.buttons);
  }
  if (lines.length) return lines.join('\n');
  try {   // fallback: ask Facebook for the stored message
    const r = await fetch(`${GRAPH()}/${encodeURIComponent(mid)}?fields=message`, { headers: auth() });
    if (r.ok) { const j = await r.json(); if (j.message) return String(j.message); }
  } catch { /* fall through */ }
  return '[Template message]';
}

export async function metaWebhook(req: Request, db: any): Promise<Response> {
  const text = (s: string, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/plain' } });
  if (req.method === 'GET') {   // Meta's one-time check when you save the webhook URL
    const q = new URL(req.url).searchParams;
    if (env('META_VERIFY_TOKEN') && q.get('hub.mode') === 'subscribe' && same(q.get('hub.verify_token') || '', env('META_VERIFY_TOKEN'))) return text(q.get('hub.challenge') || '');
    return text('Forbidden', 403);
  }
  if (req.method !== 'POST') return text('Method not allowed', 405);
  if (!env('META_APP_SECRET')) return text('Not configured', 503);
  const raw = await req.text();
  if (!same(req.headers.get('x-hub-signature-256') || '', await sign(raw))) return text('Bad signature', 403);
  let body: any; try { body = JSON.parse(raw); } catch { return text('Bad request', 400); }
  if (body.object !== 'page') return text('ignored');
  try {
    for (const entry of body.entry || []) for (const ev of entry.messaging || []) {
      const m = ev.message || (ev.postback ? { mid: 'pb_' + ev.sender.id + '_' + ev.timestamp, text: ev.postback.title || ev.postback.payload || '' } : null);
      if (!m) continue;   // delivery and read receipts are ignored
      const echo = !!m.is_echo, pageId = String(echo ? ev.sender.id : ev.recipient.id), psid = String(echo ? ev.recipient.id : ev.sender.id);
      const atts = (m.attachments || []).filter((a: any) => a.type !== 'template').map((a: any) => ({ name: a.type || 'file', type: a.type || '', url: a.payload && a.payload.url || '' }));
      let msgText = String(m.text || '');
      const tpl = (m.attachments || []).find((a: any) => a.type === 'template');
      if (tpl && !msgText) msgText = await templateText(tpl.payload, String(m.mid)) + quickText(m.quick_replies);
      else if (msgText && m.quick_replies) msgText += quickText(m.quick_replies);
      await store(db, { pageId, psid, mid: String(m.mid), from: echo ? 'me' : 'them', text: msgText.slice(0, 4000), attachments: atts, at: new Date(ev.timestamp || Date.now()).toISOString() });
    }
  } catch (e) { console.error('meta webhook', e); return text('Error', 500); }   // Meta retries; saving is idempotent
  return text('ok');
}

const toConvo = (c: any, msgs: any[], pg: string) => ({
  id: c.id, pageId: c.page_id, name: c.name, unread: c.unread || 0, leadId: c.lead_id || '', profileLink: c.profile_link || '', channel: 'Messenger', lastCustomerAt: c.last_customer_at || '',
  messages: msgs.map(m => ({ id: m.id, from: m.from_who === 'them' ? 'them' : 'me', text: m.text || '', at: m.at, page: pg, bot: m.from_who === 'bot', by: m.sent_by || '', attachments: m.attachments || [] })),
});

export async function listConvos(db: any, limit = 100) {
  const convs = must(await db.from('crm_conversations').select('*').order('last_message_at', { ascending: false }).limit(limit)) || [];
  const ids = convs.map((c: any) => c.id);
  const msgs = ids.length ? (must(await db.from('crm_messages').select('*').in('conv_id', ids).order('at', { ascending: false }).limit(3000)) || []).reverse() : [];
  // files we sent are kept in a private bucket; give the browser a link that works for one hour
  const paths = msgs.flatMap((m: any) => (m.attachments || []).map((a: any) => a.path).filter(Boolean)).slice(-200);
  const urls: Record<string, string> = {};
  if (paths.length) { const r = await db.storage.from(BUCKET).createSignedUrls(paths, 3600); (r.data || []).forEach((x: any) => { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
  const pageIds = [...new Set<string>(convs.map((c: any) => c.page_id))];
  const names: Record<string, string> = {}; await Promise.all(pageIds.map(async id => { names[id] = await pageName(id); }));
  return {
    connected: metaConfigured(), pages: pageIds.map(id => ({ id, name: names[id] })),
    convos: convs.map((c: any) => toConvo(c, msgs.filter((m: any) => m.conv_id === c.id).map((m: any) => ({ ...m, attachments: (m.attachments || []).map((a: any) => a.path ? { ...a, url: urls[a.path] || '' } : a) })), names[c.page_id])),
  };
}

export async function saveConvo(db: any, id: string, b: any) {
  const patch: Record<string, unknown> = {};
  if (b.unread !== undefined) patch.unread = Math.max(0, Number(b.unread) || 0);
  if (b.profileLink !== undefined) { const v = String(b.profileLink || '').trim(); if (v && !/^https?:\/\/\S+\.\S+$/.test(v)) throw new Error('Enter a full link starting with https://'); patch.profile_link = v.slice(0, 300); }
  if (b.name !== undefined) { const v = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 80); if (!v) throw new Error('Enter a name.'); patch.name = v; }
  if (b.leadId !== undefined) patch.lead_id = String(b.leadId || '').slice(0, 60);
  if (!Object.keys(patch).length) return { id };
  must(await db.from('crm_conversations').update(patch).eq('id', id));
  return { id };
}

// Meta's rules: within 24 h of the customer's last message any reply is allowed; up to 7 days later a human agent may still answer support questions (HUMAN_AGENT tag); after that nothing can be sent.
type FileIn = { name: string; type: string; data: string };
const kindOf = (t: string) => t.startsWith('image/') ? 'image' : t.startsWith('video/') ? 'video' : t.startsWith('audio/') ? 'audio' : 'file';
const safeName = (n: string) => String(n || 'file').replace(/[^\w.\- ]+/g, '_').slice(-80) || 'file';
function decode(b64: string) { const bin = atob(String(b64 || '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

async function toMeta(psid: string, tagged: boolean, message: unknown, file?: { bytes: Uint8Array; type: string; name: string; kind: string }) {
  const head: Record<string, string> = { messaging_type: tagged ? 'MESSAGE_TAG' : 'RESPONSE' }; if (tagged) head.tag = 'HUMAN_AGENT';
  let r: Response;
  if (file) {   // files are uploaded straight to Meta with the message
    const fd = new FormData(); fd.append('recipient', JSON.stringify({ id: psid })); Object.entries(head).forEach(([k, v]) => fd.append(k, v));
    fd.append('message', JSON.stringify({ attachment: { type: file.kind, payload: { is_reusable: false } } })); fd.append('filedata', new Blob([file.bytes], { type: file.type }), file.name);
    r = await fetch(`${GRAPH()}/me/messages`, { method: 'POST', headers: auth(), body: fd });
  } else r = await fetch(`${GRAPH()}/me/messages`, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify({ recipient: { id: psid }, ...head, message }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Facebook did not accept the message.');
  return String(j.message_id || 'out_' + crypto.randomUUID());
}

export async function sendReply(db: any, id: string, text: string, by: string, files: FileIn[] = []) {
  if (!metaConfigured()) throw new Error('Facebook is not connected yet.');
  const c = must(await db.from('crm_conversations').select('*').eq('id', id).limit(1))?.[0];
  if (!c) throw new Error('Conversation not found.');
  text = String(text || '').trim(); files = Array.isArray(files) ? files : [];
  if (!text && !files.length) throw new Error('Write a message or attach a file first.');
  if (text.length > 2000) throw new Error('Messages can be up to 2,000 characters.');
  if (files.length > MAX_FILES) throw new Error(`You can attach up to ${MAX_FILES} files at a time.`);
  const decoded = files.map(f => ({ name: safeName(f.name), type: String(f.type || 'application/octet-stream').slice(0, 100), bytes: decode(f.data) }));
  const big = decoded.find(f => f.bytes.length > MAX_BYTES); if (big) throw new Error(`${big.name} is larger than ${MAX_BYTES / 1048576} MB.`);
  if (decoded.reduce((n, f) => n + f.bytes.length, 0) > MAX_TOTAL) throw new Error(`Attachments are over ${MAX_TOTAL / 1048576} MB in total.`);
  const last = c.last_customer_at ? Date.parse(c.last_customer_at) : 0, age = Date.now() - last;
  if (!last || age >= 7 * DAY) throw new Error('The 7-day reply window has closed. Contact this customer by phone or email instead.');
  const tagged = age >= DAY;
  let sent = 0, at = new Date().toISOString();
  const save = async (mid: string, t: string, atts: unknown[]) => {
    at = new Date().toISOString();
    must(await db.from('crm_messages').upsert({ id: mid, conv_id: id, from_who: 'me', text: t, attachments: atts, at, sent_by: by }, { onConflict: 'id', ignoreDuplicates: true }));
    must(await db.from('crm_conversations').update({ last_message_at: at, unread: 0 }).eq('id', id)); sent++;
  };
  if (text) await save(await toMeta(c.psid, tagged, { text }), text, []);
  for (const f of decoded) {
    const kind = kindOf(f.type), mid = await toMeta(c.psid, tagged, null, { ...f, kind });
    const path = `${id}/${crypto.randomUUID()}-${f.name}`;
    const up = await db.storage.from(BUCKET).upload(path, f.bytes, { contentType: f.type });   // keep a copy so the CRM can show what was sent
    await save(mid, '', [{ name: f.name, type: kind, size: f.bytes.length, ...(up.error ? {} : { path }) }]);
  }
  return { sent, by, at, page: await pageName(c.page_id), window: tagged ? 'human_agent' : 'standard' };
}
