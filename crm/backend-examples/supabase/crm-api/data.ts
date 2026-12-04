// Read-only data browser helpers for crm-api: lists the source tables and pages through their rows.
// Sensitive columns (PINs, passwords, tokens) and account-secret tables are never sent to the browser.

const HIDE_TABLE = /^(Users|crm_profiles)$/;
const HIDE_COL = /(^|[\s_.-])(pin|pins|password|passcode|pass|token|secret|hash|otp|apikey)([\s_.-]|$)|api[_ ]?key|access[_ ]?token|refresh[_ ]?token/i;
const SAFE_NAME = (c: string) => !/[\r\n",()*\\]/.test(c);
export const PAGE_SIZE = 50;

// Which column says how old a row is (text dates in ISO form, as the sheets store them).
export const DATE_COL: Record<string, string> = {
  GMerged_Leads: 'createdAt', Leads: 'createdAt', Chat_Leads: 'createdAt', Landing_Page_Leads: 'createdAt', Page_Message_Leads: 'createdAt',
  Lead_Activities: 'createdAt', Lead_Assignment_History: 'timestamp', Lead_Transfer_Requests: 'requestedAt', Aftersales_Tracker: 'createdAt', 'Aftersales-DST': 'createdAt',
  'Email Campaigns': 'Created At', 'Email Send Log': 'Timestamp', 'Email Open Log': 'Timestamp', 'Client Email Messages': 'Timestamp', 'Client Email Threads': 'Sent At',
  'Support Reports': 'Timestamp', 'Buyer Follow-up Log': 'Attempted At', Agent_Calendar_Notes: 'date', 'Nurture Automation': 'Welcome Sent At', crm_tasks: 'date',
};

type Col = { c: string; ty: string };
let cache: { at: number; map: Record<string, Col[]> } | null = null;

async function schema(db: any): Promise<Record<string, Col[]>> {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache.map;
  const { data, error } = await db.rpc('crm_columns');
  if (error) throw new Error(error.message);
  const map: Record<string, Col[]> = {};
  for (const r of data || []) {
    if (HIDE_TABLE.test(r.t) || HIDE_COL.test(r.c)) continue;
    (map[r.t] ||= []).push({ c: r.c, ty: r.ty });
  }
  cache = { at: Date.now(), map };
  return map;
}

const cutoffISO = (days: number) => new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/[\\%_]/g, c => '\\' + c);
const clip = (v: unknown) => (typeof v === 'string' && v.length > 400 ? v.slice(0, 400) + '…' : v);

// Applies the archive (older than N days) filter to a query builder.
function oldOnly(q: any, table: string, days: number) {
  return q.gte(DATE_COL[table], '2000-01-01').lt(DATE_COL[table], cutoffISO(days));
}

export async function listTables(db: any, days: number | null) {
  const map = await schema(db);
  const names = Object.keys(map).sort((a, b) => a.localeCompare(b));
  const out = await Promise.all(names.map(async name => {
    const total = await db.from(name).select('*', { count: 'exact', head: true });
    let old: number | null = null;
    if (days) {
      if (DATE_COL[name] && map[name].some(c => c.c === DATE_COL[name])) {
        const r = await oldOnly(db.from(name).select('*', { count: 'exact', head: true }), name, days);
        old = r.error ? 0 : (r.count || 0);
      } else old = null;
    }
    return { name, rows: total.error ? 0 : (total.count || 0), old, dated: !!(DATE_COL[name] && map[name].some(c => c.c === DATE_COL[name])) };
  }));
  return out;
}

export async function queryData(db: any, p: { table: string; page: number; q: string; col: string; days: number | null }) {
  const map = await schema(db), cols = map[p.table];
  if (!cols) return { notFound: true };
  const names = cols.map(c => c.c), dc = DATE_COL[p.table];
  const base = { table: p.table, columns: names, page: p.page, pageSize: PAGE_SIZE };
  let q = db.from(p.table).select('*', { count: 'exact' });
  if (p.days) {
    if (!dc || !names.includes(dc)) return { ...base, rows: [], total: 0, note: 'This table has no date column, so it cannot be archived by age.' };
    q = oldOnly(q, p.table, p.days).order(dc, { ascending: false });
  } else if (names.includes('_sheet_row')) q = q.order('_sheet_row', { ascending: true });
  const v = p.q.replace(/[,()*"\\]/g, ' ').trim();
  if (v) {
    const target = p.col && names.includes(p.col) ? cols.filter(c => c.c === p.col) : cols.filter(c => c.ty === 'text' && SAFE_NAME(c.c)).slice(0, 40);
    if (p.col && target.length && target[0].ty !== 'text') {
      if (/^-?\d+(\.\d+)?$/.test(v)) q = q.eq(target[0].c, v); else return { ...base, rows: [], total: 0 };
    } else if (target.length === 1) q = q.ilike(target[0].c, `%${esc(v)}%`);
    else if (target.length) q = q.or(target.map(c => `"${c.c}".ilike.*${v}*`).join(','));
  }
  const from = p.page * PAGE_SIZE;
  const { data, error, count } = await q.range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  const rows = (data || []).map((r: any) => Object.fromEntries(names.map(n => [n, clip(r[n])])));
  return { ...base, rows, total: count || 0 };
}
