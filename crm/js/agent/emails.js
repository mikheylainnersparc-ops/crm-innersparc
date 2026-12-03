/* ==========================================================
   AGENT + ADMIN · Emails
   "My Emails" = emails and campaigns you sent (with open tracking), "Client Replies" = answers from clients.
   Data: S.emails (campaigns, shape in js/demo/seed-agent.js) and S.replies.
   Backend operations: saveEmail, deleteEmail, loadEmailReplies.
   ========================================================== */
'use strict';

const EM = { tab: 'mine', q: '', status: '', rq: '' };
const EM_STATUSES = ['Sent', 'Scheduled', 'Draft', 'Failed'];

const EM_TPL = {
  intro: { s: 'Welcome to Inner SPARC', b: 'Hi {name},\n\nThank you for your interest in {project}. I would love to help you find the right home. May I ask about your preferred budget and timeline?\n\nBest regards,\n{agent}' },
  follow: { s: 'Following up on your inquiry', b: 'Hi {name},\n\nJust checking in on your inquiry about {project}. Do you have any questions I can answer? I am happy to arrange a call.\n\nBest regards,\n{agent}' },
  tour: { s: 'Your site tour is confirmed', b: 'Hi {name},\n\nThis confirms your site tour at {project}. Please bring a valid ID. Reply here if you need to reschedule.\n\nBest regards,\n{agent}' }
};

const emDate = ts => new Date(ts).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const openedText = e => e.status === 'Draft' ? '—' : `${e.opened || 0} of ${e.recipients || 0} (${e.recipients ? Math.round((e.opened || 0) / e.recipients * 1000) / 10 : 0}%)`;
const emBadge = s => `<span class="badge ${{ Sent: 'green', Scheduled: 'blue', Draft: 'amber', Failed: 'red' }[s] || ''}">${esc(s)}</span>`;

function buildEmails() {
  $('#main').innerHTML = `<div class="page">${pageHead('Emails', 'Your personal email space. Only you can see the emails you create.', `<button class="btn primary" data-action="em-new">${ic('plus', 16)} New Email</button>`)}
    <div class="em-tabs" role="tablist" id="emTabs"></div><div id="emBody"></div></div>`;
}

function renderEmails() {
  if (!$('#emTabs')) return;
  $('#emTabs').innerHTML = [['mine', 'My Emails'], ['replies', 'Client Replies']].map(([k, l]) => `<button role="tab" class="em-tab" data-action="em-tab" data-k="${k}" aria-selected="${EM.tab === k}">${l}</button>`).join('');
  EM.tab === 'mine' ? renderMine() : renderReplies();
}

function renderMine() {
  if (!$('#emTable')) {
    $('#emBody').innerHTML = `<div class="em-tools"><div class="search-box grow">${ic('search', 16)}<input class="input" id="emQ" type="search" placeholder="Search subject, ID, audience..." aria-label="Search emails" value="${esc(EM.q)}"></div>
      <select class="select" id="emStatus" aria-label="Status"><option value="">All statuses</option>${EM_STATUSES.map(s => `<option ${s === EM.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn" data-action="em-refresh">${ic('refresh', 15)} Refresh</button></div><div class="card table-card" id="emTable"></div>`;
    hydrateIcons($('#emBody'));
  }
  const q = EM.q.trim().toLowerCase();
  const list = S.emails.filter(e => (!EM.status || e.status === EM.status) && (!q || [e.subject, e.id, e.audience].some(v => String(v || '').toLowerCase().includes(q)))).sort((a, b) => b.at.localeCompare(a.at));
  $('#emTable').innerHTML = list.length ? `<div class="table-scroll"><table class="tbl em-tbl"><thead><tr><th>Subject</th><th>Audience</th><th class="num">Recipients</th><th>Date</th><th>Opened</th><th>Status</th></tr></thead><tbody>
    ${list.map(e => `<tr data-action="em-open" data-id="${esc(e.id)}" tabindex="0"><td><b>${esc(e.subject)}</b><small>${esc(e.id)}</small></td><td>${esc(e.audience)}</td><td class="num">${e.recipients ?? 0}</td><td>${esc(emDate(e.at))}</td><td>${openedText(e)}</td><td>${emBadge(e.status)}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><span class="em-ic">${ic('mail', 22)}</span><b>${S.emails.length ? 'No emails match' : 'No emails yet'}</b>${S.emails.length ? 'Try a different search or status.' : 'Choose New Email to write your first one.'}</div>`;
}

function renderReplies() {
  if (!$('#rpTable')) {
    $('#emBody').innerHTML = `<div class="em-tools"><div class="search-box grow">${ic('search', 16)}<input class="input" id="emRQ" type="search" placeholder="Search client name or email..." aria-label="Search client replies" value="${esc(EM.rq)}"></div>
      <button class="btn" data-action="em-check">${ic('refresh', 15)} Check for replies</button></div><div class="card table-card" id="rpTable"></div>`;
    hydrateIcons($('#emBody'));
  }
  const q = EM.rq.trim().toLowerCase();
  const list = S.replies.filter(r => !q || r.client.toLowerCase().includes(q) || String(r.email || '').toLowerCase().includes(q)).sort((a, b) => b.lastReply.localeCompare(a.lastReply));
  $('#rpTable').innerHTML = `<div class="table-scroll"><table class="tbl em-tbl"><thead><tr><th>Client</th><th>Replied to</th><th>Last message</th><th>Last reply</th></tr></thead><tbody>
    ${list.map(r => `<tr data-action="em-reply-open" data-id="${esc(r.id)}" tabindex="0"><td><b>${esc(r.client)}</b><small>${esc(r.email || '')}</small></td><td>${esc(r.repliedTo)}</td><td class="em-clip">${esc(r.lastMessage)}</td><td>${esc(emDate(r.lastReply))}</td></tr>`).join('')}</tbody></table></div>
    ${list.length ? '' : `<div class="empty"><span class="em-ic">${ic('chat', 22)}</span>${S.replies.length ? 'No replies match your search.' : 'No client conversations yet. Welcome emails appear here right away, and campaign emails appear once someone replies.'}</div>`}`;
}

/* ---------- Drawers ---------- */
registerDrawer('email', d => {
  const e = S.emails.find(x => x.id === d.id); if (!e) return null;
  return `${drawerHead(esc(e.subject), esc(e.id))}<div class="drawer-body">
    <div class="em-meta"><div><small>Status</small>${emBadge(e.status)}</div><div><small>Date</small><b>${esc(emDate(e.at))}</b></div><div><small>Audience</small><b>${esc(e.audience)}</b></div>
      <div><small>Recipients</small><b>${e.recipients ?? 0}</b></div><div><small>Opened</small><b>${openedText(e)}</b></div>${e.to ? `<div><small>To</small><b>${esc(e.to)}</b></div>` : ''}</div>
    <div class="mail-body">${esc(e.body).replace(/\n/g, '<br>')}</div></div>
    <div class="drawer-foot"><button class="btn sm danger" data-action="em-del" data-id="${esc(e.id)}">Delete</button><span>
      <button class="btn sm" data-action="em-dup" data-id="${esc(e.id)}">Duplicate</button>
      ${e.status === 'Draft' ? `<button class="btn sm primary" data-action="em-edit" data-id="${esc(e.id)}">Edit draft</button>` : ''}</span></div>`;
});

registerDrawer('reply', d => {
  const r = S.replies.find(x => x.id === d.id); if (!r) return null;
  return `${drawerHead(esc(r.client), esc(r.email || ''))}<div class="drawer-body"><p class="muted">Replied to <b>${esc(r.repliedTo)}</b></p>
    <div class="ib-thread em-thread">${(r.thread || []).map(m => `<div class="ib-msg ${m.from}"><span class="ib-who">${m.from === 'me' ? 'You' : esc(r.client)}</span><div class="ib-bub"><p>${esc(m.text)}</p></div><small class="ib-time">${esc(emDate(m.at))}</small></div>`).join('')}</div></div>
    <div class="drawer-foot"><span>${r.leadId && findLead(r.leadId) ? `<button class="btn sm" data-action="open-lead" data-id="${esc(r.leadId)}">View lead</button>` : ''}</span><button class="btn sm primary" data-action="em-answer" data-id="${esc(r.id)}">Reply</button></div>`;
});

/* ---------- Compose ---------- */
// Who an audience choice reaches. Your backend should resolve the audience again on its side.
function emAudience(f) {
  const v = Object.fromEntries(new FormData(f)), mine = S.leads.filter(l => l.email);
  if (v.aud === 'specific') return { label: v.leadId ? '1 buyer email' : '1 specific recipient', n: 1, spec: { type: 'specific', to: v.to, leadId: v.leadId } };
  if (v.aud === 'agents') return { label: 'Role: Agent', n: S.agentsDir.filter(a => a.status !== 'Inactive').length || S.agents.length, spec: { type: 'role', role: 'Agent' } };
  const list = mine.filter(l => (!v.stage || l.stage === v.stage) && (!v.temp || l.temperature === v.temp));
  return { label: ['My leads', v.stage, v.temp].filter(Boolean).join(' · '), n: list.length, spec: { type: 'leads', stage: v.stage || '', temperature: v.temp || '' }, to: list.map(l => l.email).join(', ') };
}

function emailModal(pre = {}) {
  const leads = S.leads.filter(l => l.email).sort((a, b) => a.name.localeCompare(b.name));
  const aud = pre.spec ? pre.spec.type === 'role' ? 'agents' : pre.spec.type === 'leads' ? 'leads' : 'specific' : 'specific';
  openModal(pre.status === 'Draft' ? 'Edit draft' : 'New email', `
    <div class="field"><label for="em-aud">Send to</label><select id="em-aud" name="aud"><option value="specific" ${aud === 'specific' ? 'selected' : ''}>One person</option><option value="leads" ${aud === 'leads' ? 'selected' : ''}>A group of my leads</option>${IS_ADMIN ? `<option value="agents" ${aud === 'agents' ? 'selected' : ''}>All agents (Role: Agent)</option>` : ''}</select></div>
    <div data-aud="specific"><div class="grid2"><div class="field"><label for="em-lead">Lead</label><select id="em-lead" name="leadId"><option value="">Type an address</option>${leads.map(l => `<option value="${esc(l.id)}" ${l.id === pre.leadId ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="em-to">Email address *</label><input id="em-to" name="to" type="email" value="${esc(pre.to || '')}" placeholder="name@example.com"><span class="err"></span></div></div></div>
    <div data-aud="leads" hidden><div class="grid2"><div class="field"><label for="em-stage">Stage</label><select id="em-stage" name="stage"><option value="">Any stage</option>${opt(ALL_STAGES, (pre.spec || {}).stage)}</select></div>
      <div class="field"><label for="em-temp">Temperature</label><select id="em-temp" name="temp"><option value="">Any</option>${opt(TEMPS, (pre.spec || {}).temperature)}</select></div></div></div>
    <p class="muted sm" id="em-count"></p>
    <div class="field"><label for="em-tpl">Template</label><select id="em-tpl" name="tpl"><option value="">None</option><option value="intro">Introduction</option><option value="follow">Follow-up</option><option value="tour">Site tour confirmation</option></select></div>
    <div class="field"><label for="em-sub">Subject *</label><input id="em-sub" name="subject" maxlength="140" value="${esc(pre.subject || '')}"><span class="err"></span></div>
    <div class="field"><label for="em-body">Message *</label><textarea id="em-body" class="input" name="body" rows="8">${esc(pre.body || '')}</textarea><span class="err"></span></div>`, 'Send', form => {
    const v = Object.fromEntries(new FormData(form)), a = emAudience(form);
    const ok = [v.aud === 'specific' ? fieldErr(form, 'to', /^\S+@\S+\.\S+$/.test(v.to) ? '' : 'Enter a valid email') : true, fieldErr(form, 'subject', v.subject.trim() ? '' : 'Add a subject'), fieldErr(form, 'body', v.body.trim() ? '' : 'Write a message')];
    if (ok.includes(false)) return false;
    if (a.n < 1) { toast('That group has no leads with an email address.', { error: true }); return false; }
    saveEmail(emRecord(form, pre, 'Sent'), 'Email sent');
  });
  const foot = $('#modal .modal-foot'), dr = document.createElement('button'); dr.type = 'button'; dr.className = 'btn'; dr.textContent = 'Save draft';
  dr.onclick = () => { const f = $('#modal form'); saveEmail(emRecord(f, pre, 'Draft'), 'Draft saved'); $('#modal').close(); };
  foot.insertBefore(dr, foot.lastElementChild);
  emToggle($('#modal form'));
}

function emRecord(f, pre, status) {
  const v = Object.fromEntries(new FormData(f)), a = emAudience(f);
  return { id: pre.status === 'Draft' && pre.id ? pre.id : 'CMP-' + Date.now(), subject: v.subject.trim() || '(no subject)', body: v.body, audience: a.label, spec: a.spec, to: v.aud === 'specific' ? v.to : (a.to || ''), leadId: v.leadId || '', recipients: a.n, opened: 0, status, at: new Date().toISOString() };
}

function emToggle(f) {
  const v = f.elements.aud.value; $$('[data-aud]', f).forEach(x => { x.hidden = x.dataset.aud !== v; });
  const a = emAudience(f), c = $('#em-count', f); if (c) c.textContent = v === 'specific' ? '' : `This will go to ${plural(a.n, 'recipient')}.`;
}

async function saveEmail(rec, msg) {
  const prev = S.emails.slice(), i = S.emails.findIndex(x => x.id === rec.id); if (i >= 0) S.emails[i] = rec; else S.emails.unshift(rec);
  EM.tab = 'mine'; render(); refreshDrawer();
  try { const saved = await api.saveEmail(rec); if (saved && saved.id && saved.id !== rec.id) rec.id = saved.id; toast((saved && saved.notice) || msg); render(); }
  catch (e) { S.emails = prev; render(); toast('Could not save: ' + e.message, { error: true }); }
}

registerRoute({ id: 'emails', label: 'Emails', icon: 'mail', build: buildEmails, render: renderEmails, ready: '#emBody', onEnter: () => { EM.tab = 'mine'; } });

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'emQ') { EM.q = t.value; renderMine(); }
  if (t.id === 'emRQ') { EM.rq = t.value; renderReplies(); }
});
// Pick a lead, template or audience in the compose dialog.
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'emStatus') { EM.status = t.value; renderMine(); }
  if (['em-aud', 'em-stage', 'em-temp'].includes(t.id)) emToggle(t.form);
  if (t.id === 'em-tpl' || t.id === 'em-lead') {
    const f = t.form, l = findLead(f.elements.leadId.value), tp = EM_TPL[f.elements.tpl.value];
    if (l && l.email) f.elements.to.value = l.email;
    if (tp) { const fill = s => s.replace('{name}', l ? l.name.split(' ')[0] : 'there').replace('{project}', (l && l.project) || 'our projects').replace('{agent}', S.me.name); f.elements.subject.value = fill(tp.s); f.elements.body.value = fill(tp.b); }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('.em-tbl tr[data-action]')) e.target.click(); });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'em-new': () => emailModal(),
  'em-tab': el => { EM.tab = el.dataset.k; renderEmails(); },
  'em-refresh': async () => { await loadAll(true); toast('Emails refreshed'); },
  'em-check': async el => { el.disabled = true; try { const r = await api.loadReplies(); S.replies = Array.isArray(r) ? r : (r && r.replies) || S.replies; renderReplies(); toast(S.replies.length ? 'Replies updated' : 'No new replies'); } catch (e) { toast(e.message, { error: true }); } el.disabled = false; },
  'em-open': el => openDrawer({ type: 'email', id: el.dataset.id }),
  'em-reply-open': el => openDrawer({ type: 'reply', id: el.dataset.id }),
  'em-edit': el => { closeDrawer(); emailModal(S.emails.find(x => x.id === el.dataset.id)); },
  'em-dup': el => { const e = S.emails.find(x => x.id === el.dataset.id); closeDrawer(); emailModal({ ...e, id: '', status: '', subject: e.subject }); },
  'em-answer': el => { const r = S.replies.find(x => x.id === el.dataset.id); closeDrawer(); emailModal({ leadId: r.leadId, to: r.email, subject: 'Re: ' + r.repliedTo.replace(/^Re: /, ''), body: '\n\n— On ' + emDate(r.lastReply) + ', ' + r.client + ' wrote:\n' + r.lastMessage }); },
  'em-del': async el => {
    const e = S.emails.find(x => x.id === el.dataset.id); if (!e || !await confirmDialog({ title: 'Delete this email?', message: 'It will be removed from your list.', confirm: 'Delete', danger: true })) return;
    const prev = S.emails.slice(); S.emails = S.emails.filter(x => x !== e); closeDrawer(); render();
    try { await api.deleteEmail(e.id); toast('Email deleted'); } catch (err) { S.emails = prev; render(); toast('Could not delete: ' + err.message, { error: true }); }
  }
});
