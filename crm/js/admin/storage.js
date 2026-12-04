/* ==========================================================
   ADMIN · Database & Storage
   Shows how much of the live database is used and moves old records to the backup spreadsheet.
   Backend operations: loadStorage, previewArchive, transferArchive.
   A row is deleted from the live database only after the spreadsheet confirms it holds that row.
   ========================================================== */
'use strict';

const ST = { stats: null, err: '', preview: null, months: 6, sel: new Set(), busy: false, prog: [], previewing: false };
const MONTHS = [[3, 'Older than 3 months'], [6, 'Older than 6 months'], [12, 'Older than 12 months'], [24, 'Older than 24 months']];
const stMB = b => (b / 1048576).toFixed(2);
const stN = n => Number(n || 0).toLocaleString();

async function stLoad() {
  try { ST.stats = await api.loadStorage(); ST.err = ''; } catch (e) { ST.err = e.message; }
  stPaint();
}

function stCards() {
  const s = ST.stats; if (!s) return `<div class="card pad"><div class="skel" style="height:90px"></div></div>`;
  const usedMB = s.dbBytes / 1048576, pct = Math.min(100, usedMB / s.quotaMB * 100), tone = pct >= 90 ? 'var(--red)' : pct >= 70 ? 'var(--amber)' : 'var(--green)';
  const a = s.archive || {};
  return `<div class="st-cards">
    <section class="card pad"><div class="st-top"><div><small class="st-eyebrow">Primary live database</small><h3>Supabase</h3></div><span class="badge green">Connected</span></div>
      <div class="st-use"><b>${usedMB.toFixed(2)} MB / ${stN(s.quotaMB)} MB used</b><span>${pct.toFixed(1)}%</span></div>
      <div class="st-bar"><i style="width:${Math.max(1.5, pct)}%;background:${tone}"></i></div>
      <div class="st-use muted"><span>Remaining: ${(s.quotaMB - usedMB).toFixed(2)} MB</span><span>Quota: ${stN(s.quotaMB)} MB</span></div></section>
    <section class="card pad"><div class="st-top"><div><small class="st-eyebrow">Backup / archive database</small><h3>Backup Google Spreadsheet</h3></div><span class="badge ${a.configured ? 'blue' : 'amber'}">${a.configured ? 'Archive ready' : 'Not connected'}</span></div>
      <p class="muted st-p">${a.configured ? 'Older records moved out of the live database are kept here, so queries stay fast and storage stays within the quota.' : 'Connect the backup spreadsheet to enable transfers. Setup steps are in backend-examples/apps-script/ArchiveReceiver.gs.'}</p>
      ${a.sheetUrl ? `<a class="btn" href="${esc(a.sheetUrl)}" target="_blank" rel="noopener noreferrer">Open Backup Spreadsheet ↗</a>` : ''}</section></div>`;
}

function stTransfer() {
  const s = ST.stats, ok = s && s.archive && s.archive.configured, p = ST.preview;
  const rows = p ? `<div class="table-card" style="margin-top:14px"><div class="table-scroll"><table class="tbl"><thead><tr><th style="width:44px"></th><th><span class="dv-th">Table</span></th><th><span class="dv-th" style="text-align:right">Rows</span></th><th><span class="dv-th" style="text-align:right">Eligible</span></th></tr></thead><tbody>${p.map(r => `<tr><td style="padding-left:14px"><input type="checkbox" class="check" data-st-sel="${esc(r.name)}" ${ST.sel.has(r.name) ? 'checked' : ''} ${r.eligible ? '' : 'disabled'} aria-label="Select ${esc(r.name)}"></td><td><b>${esc(r.name)}</b></td><td style="text-align:right">${stN(r.rows)}</td><td style="text-align:right">${r.eligible ? `<b>${stN(r.eligible)}</b>` : '<span class="muted">0</span>'}</td></tr>`).join('')}</tbody></table></div></div>` : '';
  const total = p ? p.filter(r => ST.sel.has(r.name)).reduce((n, r) => n + r.eligible, 0) : 0;
  const prog = ST.prog.length ? `<div class="st-prog">${ST.prog.map(x => `<div class="st-pl ${x.state}"><span>${esc(x.table)}</span><b>${x.state === 'run' ? 'Moving… ' + stN(x.moved) : x.state === 'done' ? 'Moved ' + stN(x.moved) : x.state === 'err' ? esc(x.msg) : 'Waiting'}</b></div>`).join('')}</div>` : '';
  return `<section class="st-sec"><h2>Transfer old records to the spreadsheet database</h2>
    <p class="muted">Preview records older than your chosen cutoff, copy them to the backup spreadsheet, verify every row, and only then remove them from the live database. Tables the CRM reads live (leads, activities, campaigns, accounts) are never moved.</p>
    <label class="st-lab" for="stMonths">Retention cutoff</label>
    <div class="st-row"><select class="select" id="stMonths" ${ST.busy ? 'disabled' : ''}>${MONTHS.map(([n, l]) => `<option value="${n}" ${n === ST.months ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button class="btn" data-action="st-preview" ${ST.busy || ST.previewing ? 'disabled' : ''}>${ST.previewing ? 'Checking…' : 'Preview eligible records'}</button>
      <button class="btn primary" data-action="st-transfer" ${!ok || ST.busy || !total ? 'disabled' : ''}>${ST.busy ? 'Transferring…' : `Transfer to spreadsheet${total ? ' (' + stN(total) + ')' : ''}`}</button></div>
    ${!ok ? '<p class="st-warn">The backup spreadsheet is not connected, so you can preview but not transfer.</p>' : ''}
    ${p && !total ? '<p class="muted" style="margin-top:10px">Tick a table below to include it. Tables with no eligible records are greyed out.</p>' : ''}
    ${rows}${prog}</section>`;
}

function stBreakdown() {
  const s = ST.stats; if (!s) return '';
  const max = Math.max(1, ...s.tables.map(t => t.bytes));
  return `<section class="st-sec"><h2>Supabase table breakdown</h2><div class="table-card"><div class="table-scroll dv-scroll"><table class="tbl"><thead><tr><th><span class="dv-th">Table</span></th><th><span class="dv-th" style="text-align:right">Rows</span></th><th style="width:34%"><span class="dv-th">Size</span></th><th><span class="dv-th" style="text-align:right">Size (MB)</span></th></tr></thead><tbody>${s.tables.map(t => `<tr><td><b>${esc(t.name)}</b>${t.archivable ? ' <span class="badge blue">archivable</span>' : ''}</td><td style="text-align:right">${stN(t.rows)}</td><td><div class="st-mini"><i style="width:${Math.max(2, t.bytes / max * 100)}%"></i></div></td><td style="text-align:right">${stMB(t.bytes)}</td></tr>`).join('')}</tbody></table></div></div>
    <p class="muted" style="font-size:12px;margin-top:8px">Row counts are estimates from the database statistics. Freed space is reused by the database, so the total size may take a while to shrink.</p></section>`;
}

function stLog() {
  const l = (ST.stats && ST.stats.log) || []; if (!l.length) return '';
  return `<section class="st-sec"><h2>Recent transfers</h2><div class="table-card"><div class="table-scroll"><table class="tbl"><thead><tr><th><span class="dv-th">When</span></th><th><span class="dv-th">Table</span></th><th><span class="dv-th">Cutoff</span></th><th><span class="dv-th" style="text-align:right">Rows moved</span></th><th><span class="dv-th">Result</span></th><th><span class="dv-th">By</span></th></tr></thead><tbody>${l.map(r => `<tr><td>${esc(String(r.at).slice(0, 16).replace('T', ' '))}</td><td>${esc(r.tbl)}</td><td>${esc(r.cutoff || '')}</td><td style="text-align:right">${stN(r.moved)}</td><td><span class="badge ${r.status === 'done' ? 'green' : r.status === 'stopped' ? 'red' : 'amber'}">${esc(r.status)}</span></td><td>${esc(r.by_email || '')}</td></tr>`).join('')}</tbody></table></div></div></section>`;
}

function stPaint() {
  const host = $('#stBody'); if (!host) return;
  if (ST.err) { host.innerHTML = `<div class="empty"><span class="em-ic">${ic('alert', 22)}</span><b>Could not load storage details</b>${esc(ST.err)}<br><button class="btn sm" data-action="st-refresh">Try again</button></div>`; return; }
  host.innerHTML = stCards() + stTransfer() + stBreakdown() + stLog();
}

function stBuild() {
  $('#main').innerHTML = `<div class="page">${pageHead('Database & Storage', 'Live database usage and the backup spreadsheet for old records', `<button class="btn" data-action="st-refresh">${ic('refresh', 16)} Refresh</button>`)}<div id="stBody"></div></div>`;
  stPaint(); stLoad();
}

async function stPreview() {
  ST.previewing = true; stPaint();
  try { ST.preview = await api.previewArchive(ST.months); ST.sel = new Set(); }
  catch (e) { toast('Could not check: ' + e.message, { error: true }); }
  ST.previewing = false; stPaint();
}

async function stTransfer_() {
  const chosen = ST.preview.filter(r => ST.sel.has(r.name) && r.eligible);
  const total = chosen.reduce((n, r) => n + r.eligible, 0); if (!chosen.length) return;
  const label = (MONTHS.find(m => m[0] === ST.months) || [])[1] || ST.months + ' months';
  const ok = await confirmDialog({ title: `Move ${stN(total)} records to the backup spreadsheet?`, message: `${label.toLowerCase()} in ${chosen.length} table${chosen.length > 1 ? 's' : ''}. Each batch is copied to the spreadsheet and checked row by row. Only rows the spreadsheet confirms are removed from the live database. If your Google Sheet sync reads these tables, confirm it will not re-import them.`, confirm: 'Move records', danger: true });
  if (!ok) return;
  ST.busy = true; ST.prog = chosen.map(r => ({ table: r.name, moved: 0, state: 'wait' })); stPaint();
  for (const row of ST.prog) {
    row.state = 'run'; stPaint();
    try {
      for (let guard = 0; guard < 200; guard++) {
        const r = await api.transferArchive({ table: row.table, months: ST.months, confirm: 'TRANSFER' });
        row.moved += r.moved; stPaint();
        if (!r.remaining || !r.moved) break;
      }
      row.state = 'done';
    } catch (e) { row.state = 'err'; row.msg = e.message; stPaint(); break; }
  }
  ST.busy = false;
  const moved = ST.prog.reduce((n, r) => n + r.moved, 0), failed = ST.prog.some(r => r.state === 'err');
  toast(failed ? `Stopped after moving ${stN(moved)} records.` : `Moved ${stN(moved)} records to the backup spreadsheet.`, failed ? { error: true } : {});
  await stLoad(); await stPreview();
}

registerRoute({ id: 'storage', label: 'Database & Storage', icon: 'chart', admin: true, build: stBuild, render: stPaint, ready: '#stBody' });
Object.assign(ACTIONS, {
  'st-refresh': () => { ST.stats = null; ST.err = ''; stPaint(); stLoad(); },
  'st-preview': () => stPreview(),
  'st-transfer': () => stTransfer_()
});
document.addEventListener('change', e => {
  if (e.target.id === 'stMonths') { ST.months = Number(e.target.value); ST.preview = null; ST.sel = new Set(); ST.prog = []; stPaint(); }
  else if (e.target.dataset && e.target.dataset.stSel) { const n = e.target.dataset.stSel; if (e.target.checked) ST.sel.add(n); else ST.sel.delete(n); stPaint(); }
});
