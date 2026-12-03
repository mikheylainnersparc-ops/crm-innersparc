/* ==========================================================
   ADMIN · Team performance card on the dashboard + assigning leads to agents
   ========================================================== */
'use strict';

function teamRows() {
  const by = {};
  S.leads.forEach(l => { const a = l.agent || 'Unassigned'; (by[a] = by[a] || []).push(l); });
  return Object.entries(by).map(([name, ls]) => ({ name, total: ls.length, hot: ls.filter(l => isOpen(l) && l.temperature === 'Hot').length, won: ls.filter(l => l.stage === 'Closed Sales').length, value: ls.filter(isOpen).reduce((s, l) => s + (+l.budget || 0), 0), overdue: ls.filter(l => isOpen(l) && l.followUpDate && dayDiff(l.followUpDate) < 0).length })).sort((a, b) => b.won - a.won || b.value - a.value);
}

function teamCardHTML() {
  const rows = teamRows();
  return `<section class="card" aria-labelledby="tmh"><div class="card-head"><div><h2 id="tmh">Team performance</h2><p class="sub">Every agent's pipeline. Click a name to see their leads.</p></div><span class="scope-tag org">Organization-wide</span></div>
    <div class="table-scroll"><table class="tbl"><thead><tr>${['Agent', 'Leads', 'Hot', 'Closed', 'Open value', 'Overdue'].map(h => `<th><span style="display:block;padding:10px 14px">${h}</span></th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => `<tr><td><button class="linkish" data-action="team-agent" data-name="${esc(r.name)}">${esc(r.name)}</button></td><td class="num">${r.total}</td><td class="num">${r.hot}</td><td class="num">${r.won}</td><td class="num">${pesoShort(r.value)}</td><td class="num">${r.overdue ? `<span class="badge red">${r.overdue}</span>` : '0'}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function assignModal(id) {
  const l = findLead(id); if (!l) return;
  openModal(l.agent ? 'Reassign lead' : 'Assign lead', `<p class="muted" style="margin-bottom:12px"><b style="color:var(--ink)">${esc(l.name)}</b> ${l.agent ? 'is with ' + esc(l.agent) + '.' : 'is in the pool.'}</p>
    <div class="field"><label for="as-to">Assign to</label><select id="as-to" name="to"><option value="">Choose an agent…</option>${S.agents.filter(a => a.name !== l.agent).map(a => `<option>${esc(a.name)}</option>`).join('')}</select><span class="err"></span></div>`, 'Assign', form => {
    const to = form.elements.to.value; if (!fieldErr(form, 'to', to ? '' : 'Choose an agent')) return false;
    const wasPool = S.unassigned.includes(l);
    if (wasPool) { S.unassigned = S.unassigned.filter(x => x !== l); S.unassignedCount = Math.max(0, S.unassignedCount - 1); S.leads.unshift(l); }
    patchLead(l, { agent: to }, `Assigned to ${to} by ${S.me.name}`);
    toast(`${l.name} assigned to ${to}`);
  });
}

registerDashWidget({ admin: true, html: teamCardHTML });


// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'team-agent': el => go('leads?agent=' + encodeURIComponent(el.dataset.name)),
  'assign': el => assignModal(el.dataset.id)
});
