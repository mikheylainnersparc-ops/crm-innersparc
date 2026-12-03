/* ==========================================================
   Global search box (top bar)
   ========================================================== */
'use strict';

let srIndex = -1;

const runSearch = debounce(() => {
  const q = $('#globalSearch').value.trim().toLowerCase(), box = $('#searchResults');
  if (!q) { box.hidden = true; return; }
  const qd = digits(q);
  const hits = [...S.leads, ...S.unassigned].filter(l => l.name.toLowerCase().includes(q) || (l.email || '').toLowerCase().includes(q) || (qd.length > 2 && digits(l.phone).includes(qd))).slice(0, 8);
  srIndex = -1;
  box.innerHTML = hits.length ? hits.map(l => `<button class="sr-item" data-action="open-lead" data-id="${esc(l.id)}"><span class="avatar" style="width:30px;height:30px;font-size:11.5px">${esc(initials(l.name))}</span><span><b>${esc(l.name)}</b><small>${esc(l.stage)} · ${isMine(l) ? 'Your lead' : 'In pool'}</small></span></button>`).join('') : `<div class="sr-empty">No leads match “${esc(q)}”</div>`;
  box.hidden = false;
});

$('#globalSearch').addEventListener('input', runSearch);
$('#globalSearch').addEventListener('focus', runSearch);
$('#globalSearch').addEventListener('keydown', e => {
  const items = $$('.sr-item', $('#searchResults'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; srIndex = (srIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((it, i) => it.classList.toggle('active', i === srIndex)); }
  else if (e.key === 'Enter') { const t = items[srIndex >= 0 ? srIndex : 0]; if (t) t.click(); }
  else if (e.key === 'Escape') { $('#searchResults').hidden = true; e.target.blur(); }
});
