/* ==========================================================
   ADMIN · Technical reports (problems submitted through "Report a problem")
   ========================================================== */
'use strict';

const TR = { q: '', ws: 'all', pri: 'all', st: 'all' };

const PRI_BADGE = { High: 'red', Medium: 'amber', Low: 'blue' }, ST_BADGE = { New: 'red', 'In Progress': 'amber', Resolved: 'green' };

const newReports = () => S.reports.filter(r => r.status === 'New').length;

function buildTech() {
  const sel = (id, label, opts) => `<select class="select" id="${id}" aria-label="${label}"><option value="all">${label}</option>${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
  $('#main').innerHTML = `<div class="page">${pageHead('Technical Reports', 'Problem reports submitted by agents and admins', `<button class="btn" data-action="refresh">${ic('refresh', 16)} Refresh</button>`)}
    <section class="kpis" id="trKpis"></section><div style="height:16px"></div>
    ${adminBar('trQ', 'Search reporter, issue, or report ID…', sel('trWs', 'All workspaces', ROUTES.map(r => r.label)) + sel('trPri', 'All priorities', ['High', 'Medium', 'Low']) + sel('trSt', 'All statuses', ['New', 'In Progress', 'Resolved']))}<div id="trList"></div></div>`;
}

function renderTech() {
  const n = k => S.reports.filter(r => r.status === k).length, tile = (l, v, c) => `<div class="card kpi" style="border-top:3px solid ${c}"><div class="label" style="text-transform:uppercase;letter-spacing:.6px;font-size:12px">${l}</div><div class="value">${v}</div></div>`;
  $('#trKpis').innerHTML = tile('Total reports', S.reports.length, 'var(--navy)') + tile('New / pending', n('New'), 'var(--red)') + tile('In progress', n('In Progress'), 'var(--orange)') + tile('Resolved', n('Resolved'), 'var(--green)');
  const q = TR.q.toLowerCase(), list = S.reports.filter(r => (TR.ws === 'all' || r.workspace === TR.ws) && (TR.pri === 'all' || r.priority === TR.pri) && (TR.st === 'all' || r.status === TR.st) && (!q || (r.id + r.reporter + r.issue).toLowerCase().includes(q))).sort((a, b) => b.at.localeCompare(a.at));
  $('#trList').innerHTML = adminTable(['Report ID', 'Reporter', 'Workspace', 'Issue', 'Priority', 'Status', 'Submitted', 'Actions'], list.map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.reporter)}</td><td>${esc(r.workspace)}</td><td>${esc(r.issue)}</td><td><span class="badge ${PRI_BADGE[r.priority]}">${r.priority}</span></td><td><span class="badge ${ST_BADGE[r.status]}">${r.status}</span></td><td>${esc(new Date(r.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}</td><td><button class="btn sm" data-action="tr-open" data-id="${esc(r.id)}">View details</button></td></tr>`).join(''), 'No reports match');
}

function reportDrawerHTML(r) {
  return drawerHead(esc(r.id), `<span class="badge ${ST_BADGE[r.status]}">${r.status}</span>`) + `<div class="drawer-body"><div class="as-sum"><div><small>Reporter</small><b>${esc(r.reporter)}</b></div><div><small>Workspace</small><b>${esc(r.workspace)}</b></div><div><small>Issue</small><b>${esc(r.issue)}</b></div><div><small>Priority</small><b>${r.priority}</b></div></div>
    <div class="field"><label>What they wrote</label><div class="mail-body" style="padding:12px;border:1px solid var(--line);border-radius:10px">${esc(r.details || 'No details provided.').replace(/\n/g, '<br>')}</div></div>
    <form id="trForm" data-id="${esc(r.id)}"><div class="field"><label for="tr-st">Status</label><select id="tr-st" class="select" name="status">${opt(['New', 'In Progress', 'Resolved'], r.status)}</select></div>
    <div class="field"><label for="tr-note">Admin note</label><textarea id="tr-note" class="input" name="note" rows="3" placeholder="What was done or what is needed">${esc(r.note || '')}</textarea></div><button class="btn primary" type="submit">Save</button></form></div>`;
}

registerRoute({ id: 'tech', label: 'Technical Reports', icon: 'wrench', admin: true, build: buildTech, render: renderTech, ready: '#trList',
  badge: newReports, badgeTip: 'New reports' });
registerDrawer('report', d => { const r = S.reports.find(x => x.id === d.id); return r ? reportDrawerHTML(r) : null; });

document.addEventListener('input', e => { if (e.target.id === 'trQ') { TR.q = e.target.value; renderTech(); restoreFocus('trQ'); } });
document.addEventListener('change', e => {
  const m = { trWs: 'ws', trPri: 'pri', trSt: 'st' }[e.target.id];
  if (m) { TR[m] = e.target.value; renderTech(); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'trForm') return;
  e.preventDefault();
  const r = S.reports.find(x => x.id === e.target.dataset.id), fd = new FormData(e.target), prev = { status: r.status, note: r.note };
  r.status = fd.get('status'); r.note = fd.get('note'); render(); refreshDrawer();
  api.saveReport(r).then(() => toast('Report updated')).catch(err => { Object.assign(r, prev); render(); refreshDrawer(); toast('Could not save: ' + err.message, { error: true }); });
});

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'tr-open': el => openDrawer({ type: 'report', id: el.dataset.id })
});
