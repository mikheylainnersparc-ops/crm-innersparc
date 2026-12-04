// Storage monitor and "move old records to the backup spreadsheet" for crm-api (admin only).
// Safety rules: a row is deleted from Supabase only after the spreadsheet confirms it holds that exact row.
import { DATE_COL } from './data.ts';

// Tables the CRM screens do not read live. Tables like GMerged_Leads, Lead_Activities or Email Campaigns are never moved.
export const ARCHIVABLE = ['Chat_Leads', 'Leads', 'Page_Message_Leads', 'Landing_Page_Leads', 'Aftersales-DST', 'Buyer Follow-up Log', 'Email Open Log', 'Lead_Assignment_History', 'Support Reports'];
const BATCH = 200;

const env = (k: string) => Deno.env.get(k) || '';
export const archiveConfigured = () => !!(env('ARCHIVE_WEBHOOK_URL') && env('ARCHIVE_WEBHOOK_SECRET'));
const cutoff = (months: number) => new Date(Date.now() - months * 30.44 * 86400_000).toISOString().slice(0, 10);

export async function storageStats(db: any) {
  const { data, error } = await db.rpc('crm_storage_stats');
  if (error) throw new Error(error.message);
  const log = await db.from('crm_archive_log').select('at,tbl,moved,status,by_email,cutoff').order('id', { ascending: false }).limit(8);
  return {
    dbBytes: Number(data.dbBytes) || 0, quotaMB: Number(env('STORAGE_QUOTA_MB')) || 500,
    tables: (data.tables || []).map((t: any) => ({ name: t.name, rows: Number(t.rows) || 0, bytes: Number(t.bytes) || 0, archivable: ARCHIVABLE.includes(t.name) })),
    archive: { configured: archiveConfigured(), sheetUrl: env('ARCHIVE_SHEET_URL') },
    log: log.data || [],
  };
}

export async function previewArchive(db: any, months: number) {
  const c = cutoff(months);
  return await Promise.all(ARCHIVABLE.map(async name => {
    const dc = DATE_COL[name];
    const total = await db.from(name).select('*', { count: 'exact', head: true });
    const old = await db.from(name).select('*', { count: 'exact', head: true }).gte(dc, '2000-01-01').lt(dc, c);
    return { name, rows: total.count || 0, eligible: old.error ? 0 : (old.count || 0), dateColumn: dc };
  }));
}

async function send(table: string, columns: string[], rows: any[]) {
  const res = await fetch(env('ARCHIVE_WEBHOOK_URL'), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ secret: env('ARCHIVE_WEBHOOK_SECRET'), table, columns, rows }), redirect: 'follow' });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error('The backup spreadsheet did not answer correctly.'); }
}

// Moves one chunk (up to maxRows) of old rows of one table. The caller repeats until remaining is 0.
export async function transferChunk(db: any, p: { table: string; months: number; by: string; maxRows?: number }) {
  if (!ARCHIVABLE.includes(p.table)) throw new Error('This table cannot be moved.');
  if (!archiveConfigured()) throw new Error('The backup spreadsheet is not connected yet.');
  const dc = DATE_COL[p.table], c = cutoff(p.months), max = Math.min(p.maxRows || 600, 1000);
  let moved = 0;
  while (moved < max) {
    const { data, error } = await db.from(p.table).select('*').gte(dc, '2000-01-01').lt(dc, c).order('_sheet_row', { ascending: true }).limit(BATCH);
    if (error) throw new Error(error.message);
    if (!data || !data.length) break;
    const columns = Object.keys(data[0]);
    const r = await send(p.table, columns, data);
    // delete only if the spreadsheet confirms it holds every row we sent
    if (!r.ok || r.present !== data.length) {
      await db.from('crm_archive_log').insert({ by_email: p.by, tbl: p.table, cutoff: c, moved, status: 'stopped', note: String(r.error || `verified ${r.present} of ${data.length}`).slice(0, 300) });
      throw new Error(r.error || `The spreadsheet only confirmed ${r.present} of ${data.length} rows. Nothing was deleted from this batch.`);
    }
    const del = await db.from(p.table).delete().in('_sheet_row', data.map((x: any) => x._sheet_row));
    if (del.error) throw new Error(del.error.message);
    moved += data.length;
  }
  const left = await db.from(p.table).select('*', { count: 'exact', head: true }).gte(dc, '2000-01-01').lt(dc, c);
  const remaining = left.count || 0;
  if (moved) await db.from('crm_archive_log').insert({ by_email: p.by, tbl: p.table, cutoff: c, moved, status: remaining ? 'partial' : 'done' });
  return { table: p.table, moved, remaining };
}
