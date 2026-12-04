/* ==========================================================
   ADMIN · Data Browser and Archive (read-only views of the source tables)
   Backend operations: loadDataTables, loadData. Nothing here can edit or delete a record.
   ========================================================== */
'use strict';

const DAYS = [[30, '30 days'], [90, '90 days'], [180, '6 months'], [365, '1 year'], [730, '2 years']];
const DV = {
  browser: { table: '', col: '', q: '', page: 0, tables: [], data: null, busy: false, err: '', tick: 0 },
  archive: { table: '', col: '', q: '', page: 0, tables: [], data: null, busy: false, err: '', tick: 0, days: 365, find: '' }
};
const dvDays = mode => (mode === 'archive' ? DV.archive.days : 0);
const dvNum = n => Number(n || 0).toLocaleString();
const dvCell = v => {
  if (v === null || v === undefined || v === '') return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return `<td title="${esc(s.slice(0, 300))}"><span class="dv-cell">${esc(s)}</span></td>`;
};

async function dvLoadTables(mode) {
  const v = DV[mode];
  try {
    v.tables = await api.loadDataTables(dvDays(mode));
    if (!v.table || !v.tables.some(t => t.name === v.table)) v.table = (mode === 'archive' ? (v.tables.find(t => t.old) || v.tables[0]) : (v.tables.find(t => t.name === 'Leads') || v.tables[0]) || {}).name || '';
    v.err = '';
  } catch (e) { v.err = e.message; }
  await dvLoadRows(mode);
}

async function dvLoadRows(mode) {
  const v = DV[mode], tick = ++v.tick;
  if (!v.table) { v.data = null; dvPaint(mode); return; }
  v.busy = true; dvPaint(mode);
  try {
    const d = await api.loadData({ table: v.table, page: v.page, q: v.q, col: v.col, days: dvDays(mode) || undefined });
    if (tick !== v.tick) return;
    v.data = d; v.err = '';
  } catch (e) { if (tick !== v.tick) return; v.err = e.message; v.data = null; }
  v.busy = false; dvPaint(mode);
}

function dvTable(mode) {
  const v = DV[mode], d = v.data;
  if (v.err) return `<div class="empty"><span class="em-ic">${ic('alert', 22)}</span><b>Could not load data</b>${esc(v.err)}<br><button class="btn sm" data-action="dv-retry">Try again</button></div>`;
  if (!d) return `<div class="empty"><b>${v.busy ? 'Loading…' : 'No table selected'}</b></div>`;
  if (d.note) return `<div class="empty"><b>Nothing to show</b>${esc(d.note)}</div>`;
  if (!d.rows.length) return `<div class="empty"><span class="em-ic">${ic('table', 22)}</span><b>No records found</b>${v.q ? 'Try a different search.' : (mode === 'archive' ? 'No records are older than this age.' : 'This table is empty.')}</div>`;
  return `<div class="table-card dv-card"><div class="table-scroll dv-scroll"><table class="tbl dv-tbl"><thead><tr>${d.columns.map(c => `<th><span class="dv-th">${esc(c)}</span></th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr>${d.columns.map(c => dvCell(r[c]) || '<td></td>').join('')}</tr>`).join('')}</tbody></table></div></div>`;
}

function dvPager(mode) {
  const v = DV[mode], d = v.data; if (!d || !d.rows || !d.rows.length) return '';
  const pages = Math.max(1, Math.ceil(d.total / d.pageSize)), from = d.page * d.pageSize + 1, to = d.page * d.pageSize + d.rows.length;
  return `<div class="dv-pager"><span class="muted">${dvNum(from)}–${dvNum(to)} of ${dvNum(d.total)}</span><div><button class="icon-btn" data-action="dv-prev" aria-label="Previous page" ${d.page <= 0 ? 'disabled' : ''}>${ic('back', 16)}</button><b>${d.page + 1} / ${dvNum(pages)}</b><button class="icon-btn dv-next" data-action="dv-next" aria-label="Next page" ${d.page + 1 >= pages ? 'disabled' : ''}>${ic('back', 16)}</button></div></div>`;
}

function dvControls(mode) {
  const v = DV[mode], cols = (v.data && v.data.columns) || [];
  return `<div class="dv-bar">
    ${mode === 'browser' ? `<select class="select dv-sel" id="dvTable" aria-label="Table">${v.tables.map(t => `<option value="${esc(t.name)}" ${t.name === v.table ? 'selected' : ''}>${esc(t.name)} (${dvNum(t.rows)})</option>`).join('')}</select>` : ''}
    <select class="select dv-sel" id="dvCol-${mode}" aria-label="Search column"><option value="">All columns</option>${cols.map(c => `<option ${c === v.col ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <div class="search-box dv-search">${ic('search', 17)}<input class="input" id="dvQ-${mode}" type="search" placeholder="Contains…" aria-label="Search text" value="${esc(v.q)}"></div>
    <button class="btn" data-action="dv-export" data-mode="${mode}">${ic('down', 16)} Export page</button></div>`;
}

function dvPaint(mode) {
  const host = $('#dv-' + mode); if (!host) return;
  const v = DV[mode], active = document.activeElement, keep = active && active.id === 'dvQ-' + mode ? [active.selectionStart, active.selectionEnd] : null;
  const head = mode === 'browser'
    ? `<p class="muted dv-note">Read-only view of every source table. Sensitive columns (PINs, passwords, tokens) are hidden.</p>`
    : `<div class="dv-ban card"><span class="dv-lock">${ic('shield', 20)}</span><div><b>Read-only archive</b><span>Old records from the sheet database. Nothing here can be edited or deleted.</span></div>
        <label class="dv-age">Older than <select class="select" id="dvDays" aria-label="Record age">${DAYS.map(([n, l]) => `<option value="${n}" ${n === v.days ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  const main = `<div class="card dv-main ${v.busy ? 'is-busy' : ''}">${dvControls(mode)}<div class="dv-count muted">${v.data && v.data.rows ? `<b>${dvNum(v.data.total)}</b> record${v.data.total === 1 ? '' : 's'}${v.table ? ` in “${esc(v.table)}”` : ''}` : ''}</div>${dvTable(mode)}${dvPager(mode)}</div>`;
  if (mode === 'archive') {
    const f = v.find.toLowerCase(), list = v.tables.filter(t => !f || t.name.toLowerCase().includes(f));
    host.innerHTML = head + `<div class="dv-split"><aside class="card dv-tabs"><div class="dv-tabs-h"><b>SHEET TABS</b><span class="badge">${v.tables.length}</span></div>
      <div class="search-box dv-find">${ic('search', 16)}<input class="input" id="dvFind" type="search" placeholder="Find a table…" aria-label="Find a table" value="${esc(v.find)}"></div>
      <div class="dv-tab-list">${list.map(t => `<button class="dv-tab ${t.name === v.table ? 'on' : ''} ${t.dated && t.old ? '' : 'dim'}" data-action="dv-pick" data-t="${esc(t.name)}"><span>${esc(t.name)}</span><small>${t.dated ? dvNum(t.old) : '—'}</small></button>`).join('') || '<p class="muted" style="padding:10px">No tables match.</p>'}</div></aside>${main}</div>`;
  } else host.innerHTML = head + main;
  const q = $('#dvQ-' + mode); if (keep && q) { q.focus(); q.setSelectionRange(keep[0], keep[1]); }
}

function dvBuild(mode) {
  const title = mode === 'browser' ? 'Data Browser' : 'Archive', sub = mode === 'browser' ? 'Read-only view of every table' : 'Old records from the Google Sheet (read-only)';
  $('#main').innerHTML = `<div class="page">${pageHead(title, sub, `<button class="btn" data-action="dv-refresh" data-mode="${mode}">${ic('refresh', 16)} Refresh</button>`)}<div id="dv-${mode}"></div></div>`;
  const v = DV[mode]; v.page = 0; v.q = ''; v.col = ''; v.find = '';
  dvPaint(mode); dvLoadTables(mode);
}

function dvExport(mode) {
  const d = DV[mode].data; if (!d || !d.rows || !d.rows.length) { toast('Nothing to export on this page.'); return; }
  const cell = x => { const s = x === null || x === undefined ? '' : String(typeof x === 'object' ? JSON.stringify(x) : x); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [d.columns.map(cell).join(','), ...d.rows.map(r => d.columns.map(c => cell(r[c])).join(','))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `${d.table.replace(/[^A-Za-z0-9_-]+/g, '-')}-page-${d.page + 1}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

registerRoute({ id: 'databrowser', label: 'Data Browser', icon: 'table', admin: true, build: () => dvBuild('browser'), render: () => dvPaint('browser'), ready: '#dv-browser' });
registerRoute({ id: 'archive', label: 'Archive', icon: 'inbox', admin: true, build: () => dvBuild('archive'), render: () => dvPaint('archive'), ready: '#dv-archive' });

const dvMode = () => (UI.route === 'archive' ? 'archive' : 'browser');
Object.assign(ACTIONS, {
  'dv-prev': () => { const v = DV[dvMode()]; if (v.page > 0) { v.page--; dvLoadRows(dvMode()); } },
  'dv-next': () => { const v = DV[dvMode()]; v.page++; dvLoadRows(dvMode()); },
  'dv-retry': () => dvLoadTables(dvMode()),
  'dv-refresh': el => dvLoadTables(el.dataset.mode || dvMode()),
  'dv-export': el => dvExport(el.dataset.mode),
  'dv-pick': el => { const v = DV.archive; v.table = el.dataset.t; v.page = 0; v.col = ''; v.q = ''; dvLoadRows('archive'); }
});

let dvTimer = null;
document.addEventListener('input', e => {
  const id = e.target.id || '';
  if (id === 'dvFind') { DV.archive.find = e.target.value; dvPaint('archive'); const i = $('#dvFind'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  const m = /^dvQ-(browser|archive)$/.exec(id); if (!m) return;
  const v = DV[m[1]]; v.q = e.target.value; clearTimeout(dvTimer); dvTimer = setTimeout(() => { v.page = 0; dvLoadRows(m[1]); }, 350);
});
document.addEventListener('change', e => {
  const id = e.target.id || '';
  if (id === 'dvTable') { const v = DV.browser; v.table = e.target.value; v.page = 0; v.col = ''; v.q = ''; dvLoadRows('browser'); }
  else if (id === 'dvDays') { const v = DV.archive; v.days = Number(e.target.value); v.page = 0; dvLoadTables('archive'); }
  else if (/^dvCol-/.test(id)) { const m = id.slice(6), v = DV[m]; v.col = e.target.value; v.page = 0; dvLoadRows(m); }
});
