/* ==========================================================
   ADMIN · Admin accounts
   ========================================================== */
'use strict';

const AD = { q: '', f: 'all' };

function buildAdmins() {
  $('#main').innerHTML = `<div class="page">${pageHead('Admin Accounts', 'System administrators and privileged access management', `<button class="btn primary" data-action="ad-new">${ic('plus', 16)} Add admin</button>`)}
    ${adminBar('adQ', 'Search by name, email, or username…', `<select class="select" id="adF" aria-label="Status"><option value="all">All statuses</option><option>active</option><option>inactive</option></select>`)}<div id="adList"></div></div>`;
}

function renderAdmins() {
  const q = AD.q.toLowerCase(), list = S.admins.filter(a => (AD.f === 'all' || a.status === AD.f) && (!q || (a.name + ' ' + a.email + ' ' + a.username).toLowerCase().includes(q)));
  $('#adList').innerHTML = adminTable(['Name', 'Username', 'Email', 'Phone', 'Role', 'Status', 'Actions'], list.map(a => { const me = a.email === S.me.email;
    return `<tr><td><b>${esc(a.name)}</b>${me ? ' <span class="badge blue">You</span>' : ''}</td><td>${esc(a.username)}</td><td>${esc(a.email)}</td><td>${esc(a.phone || '—')}</td><td><span class="badge blue">Admin</span></td><td><span class="badge ${a.status === 'active' ? 'green' : 'red'}">${a.status}</span></td>
    <td><div style="display:flex;gap:6px"><button class="btn sm" data-action="ad-edit" data-id="${esc(a.id)}">Edit</button>${me ? '' : `<button class="btn sm danger" data-action="ad-del" data-id="${esc(a.id)}">Delete</button>`}</div></td></tr>`; }).join(''), 'No admins match');
}

function adminModal(a) {
  const v0 = a || { name: '', username: '', email: '', phone: '', status: 'active' };
  openModal(a ? 'Edit admin' : 'Add admin', `<div class="field"><label for="ad-n">Full name *</label><input id="ad-n" name="name" value="${esc(v0.name)}"><span class="err"></span></div>
    <div class="grid2"><div class="field"><label for="ad-u">Username *</label><input id="ad-u" name="username" value="${esc(v0.username)}"><span class="err"></span></div><div class="field"><label for="ad-p">Phone</label><input id="ad-p" name="phone" value="${esc(v0.phone)}"></div></div>
    <div class="field"><label for="ad-e">Email *</label><input id="ad-e" name="email" type="email" value="${esc(v0.email)}"><span class="err"></span></div>
    <div class="field"><label for="ad-s">Status</label><select id="ad-s" name="status">${opt(['active', 'inactive'], v0.status)}</select></div>
    ${a ? '' : '<p class="muted" style="font-size:var(--fs-sm)">The new admin receives a sign-in invitation. Passwords are never set or shown here.</p>'}`, a ? 'Save changes' : 'Add admin', form => {
    const v = Object.fromEntries(new FormData(form));
    if ([fieldErr(form, 'name', v.name.trim() ? '' : 'Enter a name'), fieldErr(form, 'username', v.username.trim() ? '' : 'Enter a username'), fieldErr(form, 'email', /^\S+@\S+\.\S+$/.test(v.email) ? '' : 'Enter a valid email')].includes(false)) return false;
    saveDir('admins', { ...(a || { id: uid('AD') }), ...v, name: v.name.trim(), username: v.username.trim() }, a ? 'Admin updated' : 'Admin added');
  });
}

async function deleteAdmin(id) {
  const a = S.admins.find(x => x.id === id); if (!a) return;
  if (!await confirmDialog({ title: `Delete ${a.name}?`, message: 'They will lose admin access immediately. This cannot be undone.', confirm: 'Delete admin', danger: true })) return;
  S.admins = S.admins.filter(x => x !== a); render();
  try { await api.deleteDir('admins', id); toast('Admin deleted'); } catch (e) { S.admins.push(a); render(); toast('Could not delete: ' + e.message, { error: true }); }
}

registerRoute({ id: 'admins', label: 'Admin Accounts', icon: 'shield', admin: true, build: buildAdmins, render: renderAdmins, ready: '#adList' });

document.addEventListener('input', e => { if (e.target.id === 'adQ') { AD.q = e.target.value; renderAdmins(); restoreFocus('adQ'); } });
document.addEventListener('change', e => { if (e.target.id === 'adF') { AD.f = e.target.value; renderAdmins(); } });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'ad-new': () => adminModal(), 'ad-edit': el => adminModal(S.admins.find(a => a.id === el.dataset.id)), 'ad-del': el => deleteAdmin(el.dataset.id)
});
