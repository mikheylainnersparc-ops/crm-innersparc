/* ==========================================================
   AGENT · Recruitment (people applying to become agents): list, board, side panel, dashboard funnel.
   Kept apart from buyer leads, so recruits never count toward sales numbers. Admins see every recruiter's
   ========================================================== */
'use strict';

const RF0 = () => ({ q: '', stage: '', recruiter: '', due: false, view: 'board', limit: 25 });
let RF = RF0();

const findRecruit = id => S.recruits.find(r => r.id === id);
const recruitOpen = r => r.stage !== 'Onboarded' && r.stage !== RECRUIT_LOST;
const recruitDue = r => recruitOpen(r) && !!r.followUpDate && dayDiff(r.followUpDate) <= 0;
const badgeRecruit = s => `<span class="badge st" style="--c:${RECRUIT_COLOR[s] || '#6a7096'}">${esc(s)}</span>`;
const recruitFollow = r => {
  if (!r.followUpDate) return '<span class="muted">—</span>';
  const d = dayDiff(r.followUpDate);
  return !recruitOpen(r) || d > 0 ? `<span>${fmtDate(r.followUpDate)}</span>` : d < 0 ? `<span class="badge red">Overdue ${-d}d</span>` : '<span class="badge blue">Today</span>';
};

/* ---------- page ---------- */

function filteredRecruits() {
  const q = RF.q.trim().toLowerCase(), qd = digits(q);
  return S.recruits.filter(r =>
    (!q || [r.name, r.email, r.area].some(v => (v || '').toLowerCase().includes(q)) || (qd.length > 2 && digits(r.phone).includes(qd))) &&
    (!RF.stage || RF.view === 'board' || r.stage === RF.stage) &&
    (!RF.recruiter || r.recruiter === RF.recruiter) &&
    (!RF.due || recruitDue(r))
  ).sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
}

function buildRecruitment() {
  $('#main').innerHTML = `<div class="page">
    ${pageHead('Recruitment', '<span id="rf-sub">People applying to join as agents.</span>', `<button class="btn primary" data-action="add-recruit">${ic('plus', 16)} Add recruit</button>`)}
    <div class="toolbar">
      <div class="search-box">${ic('search', 17)}<input class="input" id="rf-q" type="search" placeholder="Search name, phone, email or area" value="${esc(RF.q)}" aria-label="Search recruits"></div>
      <select class="select" id="rf-stage" aria-label="Stage"><option value="">All stages</option>${opt(ALL_RECRUIT_STAGES, RF.stage)}</select>
      ${IS_ADMIN ? '<select class="select" id="rf-recruiter" aria-label="Recruiter"></select>' : ''}
      <div class="push"><button class="btn" id="rf-due" data-action="rf-due">${ic('clock', 16)} Follow-ups due</button><div class="seg" id="rf-view" role="group" aria-label="View"></div></div>
    </div>
    <div id="rf-results"></div></div>`;
  if (!S.loaded) $('#rf-results').innerHTML = skelTable();
}

function renderRecruitment() {
  const board = RF.view === 'board', rows = filteredRecruits(), st = $('#rf-stage'), rec = $('#rf-recruiter');
  st.value = RF.stage; st.disabled = board; st.title = board ? 'The board already shows every stage' : '';
  if (rec) rec.innerHTML = `<option value="">All recruiters</option>${opt([...new Set(S.recruits.map(r => r.recruiter).concat(RF.recruiter).filter(Boolean))].sort(), RF.recruiter)}`;
  $('#rf-due').setAttribute('aria-pressed', String(RF.due)); $('#rf-due').classList.toggle('primary', RF.due);
  $('#rf-view').innerHTML = [['table', 'Table'], ['board', 'Board']].map(([k, l]) => `<button data-action="rf-view" data-k="${k}" aria-pressed="${RF.view === k}" aria-label="${l} view">${ic(k, 15)}<span class="hide-sm">${l}</span></button>`).join('');
  $('#rf-sub').innerHTML = `<b>${rows.length}</b> of ${plural(S.recruits.length, 'recruit')} ${IS_ADMIN ? 'in the organization' : 'assigned to you'}`;
  $('#rf-results').innerHTML = !rows.length ? recruitEmptyHTML() : board ? recruitBoardHTML(rows) : recruitTableHTML(rows);
}

function recruitEmptyHTML() {
  const any = S.recruits.length;
  return `<div class="table-card"><div class="empty"><span class="em-ic">${ic(any ? 'search' : 'users', 22)}</span><b>${any ? 'No recruits match your filters' : 'No recruits yet'}</b>${any ? 'Try removing a filter or searching for something else.' : 'Add someone who wants to become an agent to start your recruitment funnel.'}<br>${any ? '<button class="btn sm" data-action="rf-clear">Clear filters</button>' : `<button class="btn primary sm" data-action="add-recruit">${ic('plus', 14)} Add recruit</button>`}</div></div>`;
}

function recruitTableHTML(rows) {
  const heads = [['Recruit'], ['Stage'], ['Experience', 'hide-sm'], ['Area', 'hide-md'], ...(IS_ADMIN ? [['Recruiter', 'hide-md']] : []), ['Follow-up', 'hide-sm'], ['Last activity', 'hide-lg']];
  return `<div class="table-card"><div class="table-scroll"><table class="tbl"><thead><tr>${heads.map(([h, c = '']) => `<th class="${c}"><span style="display:block;padding:10px 14px">${h}</span></th>`).join('')}</tr></thead><tbody>
    ${rows.slice(0, RF.limit).map(r => `<tr data-action="open-recruit" data-id="${esc(r.id)}" tabindex="0"><td><div class="cell-lead"><span class="avatar">${esc(initials(r.name))}</span><div><b>${esc(r.name)}</b><small>${esc(r.phone || r.email)}</small></div></div></td>
      <td>${badgeRecruit(r.stage)}</td><td class="hide-sm">${esc(r.experience || '—')}</td><td class="hide-md">${esc(r.area || '—')}</td>${IS_ADMIN ? `<td class="hide-md">${esc(r.recruiter || '—')}</td>` : ''}<td class="hide-sm">${recruitFollow(r)}</td><td class="hide-lg">${ago(r.lastActivityAt)}</td></tr>`).join('')}
    </tbody></table></div></div>${rows.length > RF.limit ? `<div class="list-more"><button class="btn sm ghost" data-action="rf-more">Show ${Math.min(25, rows.length - RF.limit)} more</button></div>` : ''}`;
}

function recruitBoardHTML(rows) {
  return `<div class="board">${ALL_RECRUIT_STAGES.map(s => {
    const items = rows.filter(r => r.stage === s);
    return `<div class="col" style="--c:${RECRUIT_COLOR[s]}" data-recruit-stage="${esc(s)}"><div class="col-head"><b>${esc(s)}</b><small>${items.length}</small></div>
      ${items.map(r => `<div class="bcard" draggable="true" data-action="open-recruit" data-id="${esc(r.id)}" tabindex="0" role="button"><b>${esc(r.name)}</b><small class="muted" style="font-size:var(--fs-sm)">${esc([r.experience, r.area].filter(Boolean).join(' · '))}</small>${IS_ADMIN ? `<div class="row"><span>${esc(r.recruiter)}</span></div>` : ''}<div class="row">${recruitFollow(r)}<span>${ago(r.lastActivityAt)}</span></div></div>`).join('') || '<div class="col-empty">Drop a recruit here</div>'}</div>`;
  }).join('')}</div>`;
}

/* ---------- side panel ---------- */

function recruitHTML(r) {
  const people = [...new Set([r.recruiter, S.me.name, ...S.agents.map(a => a.name)].filter(Boolean))];
  return drawerHead(esc(r.name)) + `<div class="drawer-body">
    <div class="d-title"><span class="avatar">${esc(initials(r.name))}</span><div><div class="d-badges">${badgeRecruit(r.stage)}</div>
      <div class="muted" style="font-size:var(--fs-sm);margin-top:6px">Recruiter <b style="color:var(--ink-2)">${esc(r.recruiter)}</b> · ${esc(r.source || 'Unknown source')} · added ${ago(r.createdAt)}</div></div></div>
    <div class="quick">
      ${r.phone ? `<a class="btn sm" href="tel:${esc(digits(r.phone))}">${ic('phone', 14)} Call</a><a class="btn sm" target="_blank" rel="noopener" href="${esc(waLink(r.phone))}">${ic('chat', 14)} Message</a>` : ''}
      ${r.email ? `<a class="btn sm" href="mailto:${esc(r.email)}">${ic('mail', 14)} Email</a>` : ''}
    </div>
    <div class="section-title">Details</div>
    <div class="grid2">
      <div class="field"><label for="r-stage">Stage</label><select id="r-stage" data-rfield="stage">${opt(ALL_RECRUIT_STAGES, r.stage)}</select></div>
      <div class="field"><label for="r-follow">Next follow-up</label><input id="r-follow" type="date" data-rfield="followUpDate" value="${esc(r.followUpDate || '')}"></div>
      <div class="field"><label for="r-phone">Phone</label><input id="r-phone" data-rfield="phone" inputmode="tel" maxlength="30" value="${esc(r.phone)}"></div>
      <div class="field"><label for="r-email">Email</label><input id="r-email" data-rfield="email" type="email" maxlength="120" value="${esc(r.email)}"></div>
      <div class="field"><label for="r-exp">Experience</label><select id="r-exp" data-rfield="experience">${opt(RECRUIT_EXPERIENCE, r.experience)}</select></div>
      <div class="field"><label for="r-area">Area</label><input id="r-area" data-rfield="area" maxlength="80" value="${esc(r.area)}"></div>
      ${IS_ADMIN ? `<div class="field"><label for="r-rec">Recruiter</label><select id="r-rec" data-rfield="recruiter">${opt(people, r.recruiter)}</select></div>` : ''}
    </div>
    <div class="field"><label for="r-notes">Notes</label><textarea id="r-notes" data-rfield="notes" maxlength="2000" placeholder="Background, availability, next steps…">${esc(r.notes)}</textarea></div>
    <div class="section-title">Log activity</div>
    <form id="recruitActForm" class="inline-form" data-id="${esc(r.id)}"><select name="type" aria-label="Activity type">${opt(['Call', 'Message', 'Email', 'Meeting', 'Other'])}</select>
      <input name="text" placeholder="What happened?" aria-label="Activity details" required maxlength="300"><button class="btn primary" type="submit">Add</button></form>
    <div class="section-title">Activity</div>
    <div class="timeline">${(r.activities || []).map(a => `<div class="tl"><b>${ACT_EMOJI[a.type] || ''} ${esc(a.type)}</b> · ${esc(a.text)}<small>${ago(a.at)}</small></div>`).join('') || '<div class="tl">No activity yet</div>'}</div>
  </div>
  ${r.stage !== RECRUIT_LOST ? `<div class="drawer-foot"><button class="btn sm danger" data-action="recruit-lost" data-id="${esc(r.id)}">Not proceeding</button></div>` : ''}`;
}

/* ---------- saving ---------- */

const recruitEmailOk = v => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
const recruitPhoneOk = v => { const n = digits(v).length; return !v || (n >= 10 && n <= 13); };

// Only the changed fields are sent, plus an optional activity. Resolves to true when the backend accepted it.
async function patchRecruit(r, patch, text, type = 'System') {
  const before = structuredClone(r), act = text ? { id: uid('A'), type, text, at: new Date().toISOString() } : null;
  Object.assign(r, patch);
  if (act) { r.lastActivityAt = act.at; r.activities = [act, ...(r.activities || [])]; }
  render(); refreshDrawer();
  try { await api.saveRecruit(r.id, patch, act); return true; }
  catch (e) { Object.assign(r, before); render(); refreshDrawer(); toast('Save failed: ' + e.message, { error: true }); return false; }
}

async function changeRecruitStage(r, stage) {
  const old = r.stage; if (stage === old) return;
  if (stage === RECRUIT_LOST && !await confirmDialog({ title: `Mark ${r.name} as not proceeding?`, message: 'They leave the active recruitment funnel. You can reopen them later by changing the stage.', confirm: 'Not proceeding', danger: true })) { refreshDrawer(); return; }
  if (await patchRecruit(r, { stage }, `Stage changed from ${old} to ${stage}`)) toast(`${r.name} moved to ${stage}`, { undo: () => patchRecruit(r, { stage: old }, `Stage reverted to ${old}`) });
}

function addRecruitModal() {
  openModal('Add recruit', `
    <div class="field"><label for="nr-name">Full name *</label><input id="nr-name" name="name" maxlength="80" autocomplete="off"><span class="err"></span></div>
    <div class="grid2">
      <div class="field"><label for="nr-phone">Phone</label><input id="nr-phone" name="phone" inputmode="tel" maxlength="30" placeholder="09xx xxx xxxx"><span class="err"></span></div>
      <div class="field"><label for="nr-email">Email</label><input id="nr-email" name="email" type="email" maxlength="120" placeholder="name@email.com"><span class="err"></span></div>
      <div class="field"><label for="nr-exp">Experience</label><select id="nr-exp" name="experience">${opt(RECRUIT_EXPERIENCE)}</select></div>
      <div class="field"><label for="nr-area">Area</label><input id="nr-area" name="area" maxlength="80" placeholder="e.g. Imus, Cavite"></div>
      <div class="field"><label for="nr-source">Source</label><select id="nr-source" name="source">${opt(RECRUIT_SOURCES)}</select></div>
      <div class="field"><label for="nr-stage">Stage</label><select id="nr-stage" name="stage">${opt(RECRUIT_STAGES)}</select></div>
      <div class="field"><label for="nr-follow">Next follow-up</label><input id="nr-follow" name="followUpDate" type="date" min="${todayISO()}" value="${iso(Date.now() + DAY)}"></div>
      ${IS_ADMIN ? `<div class="field"><label for="nr-rec">Recruiter</label><select id="nr-rec" name="recruiter">${opt([...new Set([S.me.name, ...S.agents.map(a => a.name)])], S.me.name)}</select></div>` : ''}
    </div>
    <div class="field"><label for="nr-notes">Notes</label><textarea id="nr-notes" name="notes" maxlength="2000"></textarea></div>
    <div class="field"><span class="warn" id="recruitDup"></span></div>`, 'Save recruit', form => {
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, x.trim()])), ph = digits(v.phone); v.email = v.email.toLowerCase();
    let ok = fieldErr(form, 'name', v.name ? '' : 'Name is required');
    ok = fieldErr(form, 'phone', !v.phone && !v.email ? 'Add a phone or email' : recruitPhoneOk(v.phone) ? '' : 'Enter a valid phone number') && ok;
    ok = fieldErr(form, 'email', recruitEmailOk(v.email) ? '' : 'Enter a valid email') && ok;
    if (!ok) return false;
    const dup = S.recruits.find(r => (ph && digits(r.phone) === ph) || (v.email && (r.email || '').toLowerCase() === v.email));
    if (dup && !form.dataset.ack) { form.dataset.ack = '1'; $('#recruitDup').textContent = `Possible duplicate: ${dup.name} (${dup.stage}). Press Save again to add anyway.`; return false; }
    const at = new Date().toISOString(), act = { id: uid('A'), type: 'System', text: 'Recruit added', at };
    const r = { id: uid('R'), recruiter: S.me.name, ...v, createdAt: at, lastActivityAt: at, activities: [act] };
    S.recruits.unshift(r); render();
    const { activities, ...body } = r;
    api.saveRecruit(r.id, body, act).then(() => toast(`Added ${r.name}`))
      .catch(e => { S.recruits = S.recruits.filter(x => x !== r); render(); refreshDrawer(); toast('Could not save recruit: ' + e.message, { error: true }); });
  });
}

/* ---------- dashboard funnel ---------- */

function recruitFunnelHTML() {
  const count = Object.fromEntries(ALL_RECRUIT_STAGES.map(s => [s, S.recruits.filter(r => r.stage === s).length]));
  const due = S.recruits.filter(recruitDue).length, week = S.recruits.filter(r => daysSince(r.createdAt) < 7).length;
  const note = S.recruits.length
    ? `<b>${week}</b> added this week · <b>${S.recruits.filter(recruitOpen).length}</b> in progress · <b>${count.Onboarded}</b> onboarded${due ? ` · <button class="linkish" data-action="go" data-to="recruitment?due=1">${plural(due, 'follow-up')} due</button>` : ''}`
    : 'No recruits yet. Add someone who wants to become an agent to start the funnel.';
  return `<section class="card" aria-labelledby="rfh"><div class="card-head"><div><h2 id="rfh">Recruitment funnel</h2><p class="sub">${IS_ADMIN ? 'Everyone applying to join as an agent, by stage.' : 'Your agent recruits by stage.'} Click a stage to see who is in it.</p></div>
    <button class="btn sm" data-action="add-recruit">${ic('plus', 14)} Add recruit</button></div>
    ${funnelHTML({ stages: RECRUIT_STAGES, lost: RECRUIT_LOST, colors: RECRUIT_COLOR, count, noun: 'recruit', to: s => 'recruitment?stage=' + encodeURIComponent(s) })}
    <p class="tip-line">${note}</p></section>`;
}
registerDashWidget({ html: recruitFunnelHTML });

/* ---------- registration and events ---------- */

registerRoute({ id: 'recruitment', label: 'Recruitment', icon: 'user', build: buildRecruitment, render: renderRecruitment, ready: '#rf-results',
  onEnter: p => { if (p.stage || p.due) RF = { ...RF0(), stage: p.stage || '', due: !!p.due, view: 'table' }; },
  badge: () => S.recruits.filter(recruitDue).length, badgeTip: 'Recruit follow-ups due' });
registerDrawer('recruit', d => { const r = findRecruit(d.id); return r ? recruitHTML(r) : null; });

document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.bcard[data-action="open-recruit"]')) { e.preventDefault(); ACTIONS['open-recruit'](e.target); }
});

document.addEventListener('input', e => {
  if (e.target.id === 'rf-q') { clearTimeout(e.target._t); e.target._t = setTimeout(() => { RF.q = e.target.value; RF.limit = 25; if (UI.route === 'recruitment') renderRecruitment(); }, 160); }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'rf-stage' || el.id === 'rf-recruiter') { RF[el.id.slice(3)] = el.value; RF.limit = 25; renderRecruitment(); return; }
  const f = el.dataset.rfield; if (!f || !UI.drawer || UI.drawer.type !== 'recruit') return;
  const r = findRecruit(UI.drawer.id), val = el.value.trim(); if (!r || String(r[f] ?? '') === val) return;
  if (f === 'stage') { changeRecruitStage(r, val); return; }
  const bad = f === 'email' && !recruitEmailOk(val) ? 'Enter a valid email' : f === 'phone' && !recruitPhoneOk(val) ? 'Enter a valid phone number'
    : (f === 'phone' && !val && !r.email) || (f === 'email' && !val && !r.phone) ? 'Keep a phone or an email' : '';
  if (bad) { toast(bad, { error: true }); refreshDrawer(); return; }
  const log = f === 'followUpDate' ? (val ? `Follow-up set for ${fmtDateLong(val)}` : 'Follow-up cleared') : f === 'recruiter' ? `Assigned to ${val} by ${S.me.name}` : '';
  patchRecruit(r, { [f]: val }, log).then(ok => ok && toast('Saved'));
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'recruitActForm') return;
  e.preventDefault();
  const r = findRecruit(e.target.dataset.id), fd = new FormData(e.target), text = String(fd.get('text')).trim();
  if (r && text) patchRecruit(r, {}, text, fd.get('type')).then(ok => ok && toast('Activity logged'));
});

// Dragging a card uses the shared board handlers in leads.js; only the drop is specific to recruits.
document.addEventListener('drop', e => {
  const c = e.target.closest && e.target.closest('[data-recruit-stage]'); if (!c) return;
  const r = findRecruit(e.dataTransfer.getData('text/plain')); if (r) changeRecruitStage(r, c.dataset.recruitStage);
});

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'add-recruit': () => addRecruitModal(),
  'open-recruit': el => openDrawer({ type: 'recruit', id: el.dataset.id }),
  'recruit-lost': el => { const r = findRecruit(el.dataset.id); if (r) changeRecruitStage(r, RECRUIT_LOST); },
  'rf-view': el => { RF.view = el.dataset.k; renderRecruitment(); },
  'rf-due': () => { RF.due = !RF.due; RF.limit = 25; renderRecruitment(); },
  'rf-more': () => { RF.limit += 25; renderRecruitment(); },
  'rf-clear': () => { RF = { ...RF0(), view: RF.view }; $('#rf-q').value = ''; renderRecruitment(); }
});
