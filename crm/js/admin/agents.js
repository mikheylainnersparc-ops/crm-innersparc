/* ==========================================================
   ADMIN · Agents directory
   ========================================================== */
'use strict';

const AG = { q: '', f: 'all' };

const AG_ROLES = ['Sales Agent', 'Sales Supervisor', 'Vice President / Sales Manager', 'President', 'IT/Multimedia Staff'];

function buildAgents() {
  $('#main').innerHTML = `<div class="page">${pageHead('Agents', 'Sales team directory', `<button class="btn primary" data-action="ag-new">${ic('plus', 16)} Add agent</button>`)}
    ${adminBar('agQ', 'Search by name or team…', `<select class="select" id="agF" aria-label="Status"><option value="all">All statuses</option><option>Active</option><option>Inactive</option></select>`)}<div id="agList"></div></div>`;
}

function renderAgents() {
  const q = AG.q.toLowerCase(), list = S.agentsDir.filter(a => (AG.f === 'all' || a.status === AG.f) && (!q || (a.name + ' ' + a.team + ' ' + a.email).toLowerCase().includes(q)));
  $('#agList').innerHTML = adminTable(['Name', 'Role', 'Team', 'Email', 'Contact', 'Status'], list.map(a => `<tr data-action="ag-edit" data-id="${esc(a.id)}" tabindex="0" style="cursor:pointer"><td><b>${esc(a.name)}</b></td><td>${esc(a.role)}</td><td>${esc(a.team)}</td><td>${esc(a.email)}</td><td>${esc(a.phone)}</td><td><span class="badge ${a.status === 'Active' ? 'green' : 'red'}">${a.status} · ${esc(a.cohort)}</span></td></tr>`).join(''), 'No agents match');
}

function agentModal(a) {
  const v0 = a || { name: '', role: 'Sales Agent', team: 'Blazing SPARCS - Inhouse', email: '', phone: '', status: 'Active', cohort: 'New' };
  openModal(a ? 'Edit agent' : 'Add agent', `<div class="field"><label for="ag-n">Full name *</label><input id="ag-n" name="name" value="${esc(v0.name)}" maxlength="80"><span class="err"></span></div>
    <div class="grid2"><div class="field"><label for="ag-r">Role</label><select id="ag-r" name="role">${opt(AG_ROLES, v0.role)}</select></div><div class="field"><label for="ag-t">Team</label><input id="ag-t" name="team" value="${esc(v0.team)}"></div></div>
    <div class="grid2"><div class="field"><label for="ag-e">Email *</label><input id="ag-e" name="email" type="email" value="${esc(v0.email)}"><span class="err"></span></div><div class="field"><label for="ag-p">Contact</label><input id="ag-p" name="phone" value="${esc(v0.phone)}"></div></div>
    <div class="grid2"><div class="field"><label for="ag-s">Status</label><select id="ag-s" name="status">${opt(['Active', 'Inactive'], v0.status)}</select></div><div class="field"><label for="ag-c">Tenure</label><select id="ag-c" name="cohort">${opt(['New', 'Old'], v0.cohort)}</select></div></div>`, a ? 'Save changes' : 'Add agent', form => {
    const v = Object.fromEntries(new FormData(form));
    if ([fieldErr(form, 'name', v.name.trim() ? '' : 'Enter a name'), fieldErr(form, 'email', /^\S+@\S+\.\S+$/.test(v.email) ? '' : 'Enter a valid email')].includes(false)) return false;
    const rec = { ...(a || { id: uid('AG') }), ...v, name: v.name.trim() };
    saveDir('agentsDir', rec, a ? 'Agent updated' : 'Agent added');
  });
}

registerRoute({ id: 'agents', label: 'Agents', icon: 'users', admin: true, build: buildAgents, render: renderAgents, ready: '#agList' });

document.addEventListener('input', e => { if (e.target.id === 'agQ') { AG.q = e.target.value; renderAgents(); restoreFocus('agQ'); } });
document.addEventListener('change', e => { if (e.target.id === 'agF') { AG.f = e.target.value; renderAgents(); } });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'ag-new': () => agentModal(), 'ag-edit': el => agentModal(S.agentsDir.find(a => a.id === el.dataset.id))
});
