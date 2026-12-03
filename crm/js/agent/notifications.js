/* ==========================================================
   AGENT · Notification bell (overdue follow-ups, waiting clients, pool)
   ========================================================== */
'use strict';

function alerts() {
  if (!S.loaded) return [];
  const m = metrics(), out = [], att = attention();
  if (m.overdue.length) out.push({ c: 'red', i: 'alert', t: `${plural(m.overdue.length, 'overdue follow-up')}`, s: 'Review and reschedule', go: 'leads?follow=overdue' });
  const dueToday = m.due.length - m.overdue.length;
  if (dueToday > 0) out.push({ c: 'blue', i: 'clock', t: `${plural(dueToday, 'follow-up')} due today`, s: 'Stay on schedule', go: 'leads?follow=today' });
  const aw = att.filter(x => x.reasons.some(r => r.k === 'awaiting')).length;
  if (aw) out.push({ c: 'red', i: 'chat', t: `${plural(aw, 'client')} waiting for your reply`, s: 'Respond to keep the deal warm', go: 'dashboard' });
  const st = att.filter(x => x.reasons.some(r => r.k === 'inactive' && r.c === 'red')).length;
  if (st) out.push({ c: 'amber', i: 'alert', t: `${plural(st, 'lead')} quiet for 5+ days`, s: 'They are cooling off', go: 'leads?idle=5&stage=__open' });
  if (S.unassignedCount) out.push({ c: 'blue', i: 'users', t: `${S.unassignedCount.toLocaleString()} unassigned leads in the pool`, s: 'Organization-wide · claim new leads', act: 'open-pool' });
  return out;
}

function renderBell() {
  const a = alerts(), n = a.filter(x => x.c !== 'blue' || x.go).length;
  const dot = $('#bellDot'); dot.hidden = !n; dot.textContent = n;
  $('#notifPanel').innerHTML = `<h3>Notifications</h3>` + (a.length ? a.map(x => `<button class="pop-item ${x.c}" ${x.act ? `data-action="${x.act}"` : `data-action="go" data-to="${esc(x.go)}"`}><span class="pi">${ic(x.i, 16)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`).join('') : `<div class="empty"><b>All clear</b>Nothing needs your attention.</div>`);
}

$('#bellBtn').addEventListener('click', () => { const p = $('#notifPanel'); p.hidden = !p.hidden; $('#bellBtn').setAttribute('aria-expanded', String(!p.hidden)); renderBell(); });

// Keep counters fresh while the tab is open.
setInterval(() => { if (!document.hidden && S.loaded) { renderBell(); renderNav(); } }, 60000);
