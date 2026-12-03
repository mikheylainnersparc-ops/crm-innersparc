/* ==========================================================
   ADMIN · Shared helpers for admin pages (tables, search bar, saving directory records)
   ========================================================== */
'use strict';

const adminTable = (heads, rows, empty) => `<div class="table-card"><div class="table-scroll"><table class="tbl"><thead><tr>${heads.map(h => `<th><span style="display:block;padding:11px 14px">${h}</span></th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}"><div class="empty"><b>${empty}</b></div></td></tr>`}</tbody></table></div></div>`;

const adminBar = (id, ph, extra = '') => `<div class="as-bar" style="padding:0 0 14px;border:0"><div class="search-box">${ic('search', 17)}<input class="input" id="${id}" type="search" placeholder="${ph}" aria-label="${ph}"></div>${extra}</div>`;

const restoreFocus = id => { const i = $('#' + id); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };

async function saveDir(key, rec, msg) {
  const prev = S[key].slice(), i = S[key].findIndex(x => x.id === rec.id); if (i >= 0) S[key][i] = rec; else S[key].unshift(rec); render();
  try { await api.saveDir(key, rec); toast(msg); } catch (e) { S[key] = prev; render(); toast('Could not save: ' + e.message, { error: true }); }
}

// Horizontal bar rows used by the analytics cards: rows = [[label, count, optionalColor], ...]
const barRows = (rows, color) => { const max = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(([l, n, c]) => `<div class="hb"><span class="hb-l">${esc(l)}</span><div class="hb-t"><i style="width:${Math.max(3, n / max * 100)}%;background:${c || color}"></i></div><b>${n}</b></div>`).join('') : '<div class="empty">No data in this range.</div>'; };
