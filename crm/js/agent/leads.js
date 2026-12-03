/* ==========================================================
   AGENT · Leads (table + board, filters, lead panel, pool). Admins see all agents' leads here
   ========================================================== */
'use strict';

const LF0 = () => ({ scope: 'mine', q: '', stage: '', temp: '', source: '', project: '', agent: '', follow: '', idle: '', view: 'table', sortK: 'activity', sortDir: 'desc', page: 1, size: 10, more: false });

let LF = LF0();

const SORT = {
  name: (a, b) => a.name.localeCompare(b.name),
  stage: (a, b) => ALL_STAGES.indexOf(a.stage) - ALL_STAGES.indexOf(b.stage),
  temp: (a, b) => TEMPS.indexOf(a.temperature) - TEMPS.indexOf(b.temperature),
  budget: (a, b) => (+a.budget || 0) - (+b.budget || 0),
  project: (a, b) => (a.project || '').localeCompare(b.project || ''),
  agent: (a, b) => (a.agent || '').localeCompare(b.agent || ''),
  follow: (a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999'),
  activity: (a, b) => new Date(a.lastActivityAt) - new Date(b.lastActivityAt)
};

const COLS = [
  { k: 'name', label: 'Lead' }, { k: 'stage', label: 'Stage' }, { k: 'temp', label: 'Temperature', cls: 'hide-sm' },
  { k: 'budget', label: 'Budget', cls: 'hide-sm' }, { k: 'project', label: 'Project', cls: 'hide-md' },
  ...(IS_ADMIN ? [{ k: 'agent', label: 'Agent', cls: 'hide-md' }] : []), { k: 'follow', label: 'Follow-up', cls: 'hide-md' }, { k: 'activity', label: 'Last activity', cls: 'hide-lg' }
];

function filteredLeads(ignoreStage) {
  const base = LF.scope === 'pool' ? S.unassigned : S.leads, q = LF.q.trim().toLowerCase(), qd = digits(q);
  let out = base.filter(l => {
    if (q && !(l.name.toLowerCase().includes(q) || (l.email || '').toLowerCase().includes(q) || (l.project || '').toLowerCase().includes(q) || (qd.length > 2 && digits(l.phone).includes(qd)))) return false;
    if (!ignoreStage && LF.stage) {
      if (LF.stage === '__open' && !isOpen(l)) return false;
      if (LF.stage === '__active' && l.stage === LOST) return false;
      if (!LF.stage.startsWith('__') && l.stage !== LF.stage) return false;
    }
    if (LF.temp && l.temperature !== LF.temp) return false;
    if (LF.source && l.source !== LF.source) return false;
    if (LF.project && l.project !== LF.project) return false;
    if (LF.agent && l.agent !== LF.agent) return false;
    if (LF.follow) {
      if (!isOpen(l)) return false;
      const d = l.followUpDate ? dayDiff(l.followUpDate) : null;
      if (LF.follow === 'overdue' && !(d !== null && d < 0)) return false;
      if (LF.follow === 'today' && d !== 0) return false;
      if (LF.follow === 'due' && !(d !== null && d <= 0)) return false;
      if (LF.follow === 'upcoming' && !(d !== null && d > 0)) return false;
      if (LF.follow === 'none' && d !== null) return false;
    }
    if (LF.idle && !(isOpen(l) && daysSince(l.lastActivityAt) >= +LF.idle)) return false;
    return true;
  });
  const cmp = SORT[LF.sortK] || SORT.activity, dir = LF.sortDir === 'asc' ? 1 : -1;
  return out.sort((a, b) => cmp(a, b) * dir);
}

const stageLabel = v => v === '__open' ? 'Open leads' : v === '__active' ? 'Active (not lost)' : v;

const followLabel = { overdue: 'Overdue', today: 'Due today', due: 'Due or overdue', upcoming: 'Upcoming', none: 'No follow-up' };

function buildLeads() {
  const projects = [...new Set([...PROJECTS, ...S.leads.map(l => l.project).filter(Boolean)])].sort();
  const sources = [...new Set([...SOURCES, ...S.leads.map(l => l.source).filter(Boolean)])];
  $('#main').innerHTML = `<div class="page">
    ${pageHead('Leads', '<span id="lf-sub">Prospective buyers and inquiries.</span>', `<button class="btn primary" data-action="add-lead">${ic('plus', 16)} Add lead</button>`)}
    <div class="toolbar">
      <div class="search-box">${ic('search', 17)}<input class="input" id="lf-q" type="search" placeholder="Search name, phone, email or project" value="${esc(LF.q)}" aria-label="Search leads"></div>
      <div class="seg" id="lf-scope" role="group" aria-label="Lead scope"></div>
      <select class="select" id="lf-stage" aria-label="Stage"><option value="">All stages</option><option value="__open">Open leads</option><option value="__active">Active (not lost)</option>${ALL_STAGES.map(s => `<option>${esc(s)}</option>`).join('')}</select>
      <select class="select" id="lf-temp" aria-label="Temperature"><option value="">All temperatures</option>${TEMPS.map(t => `<option>${t}</option>`).join('')}</select>
      <div class="push">
        <button class="btn" id="lf-more" data-action="lf-more" aria-expanded="false">${ic('filter', 16)} Filters <span class="badge blue" id="lf-moren" hidden></span></button>
        <div class="seg" id="lf-view" role="group" aria-label="View"></div>
      </div>
    </div>
    <div class="more-panel" id="lf-panel" hidden>
      <div class="field"><label for="lf-source">Source</label><select id="lf-source"><option value="">Any source</option>${sources.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
      ${IS_ADMIN ? `<div class="field"><label for="lf-agent">Agent</label><select id="lf-agent"><option value="">Any agent</option>${S.agents.map(a => `<option>${esc(a.name)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="lf-project">Project</label><select id="lf-project"><option value="">Any project</option>${projects.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
      <div class="field"><label for="lf-follow">Follow-up</label><select id="lf-follow"><option value="">Any</option>${Object.entries(followLabel).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label for="lf-idle">Inactivity</label><select id="lf-idle"><option value="">Any</option><option value="1">1+ days quiet</option><option value="3">3+ days quiet</option><option value="5">5+ days quiet</option></select></div>
    </div>
    <div class="chips-row" id="lf-chips"></div>
    <div id="lf-results"></div></div>`;
  syncLeadControls();
  if (!S.loaded) $('#lf-results').innerHTML = skelTable();
}

function skelTable() {
  return `<div class="table-card" style="padding:14px">${Array(7).fill('<div style="display:flex;gap:14px;padding:10px 0;align-items:center"><span class="skel" style="width:32px;height:32px;border-radius:50%"></span><span class="skel" style="height:14px;flex:1"></span><span class="skel" style="height:14px;width:90px"></span><span class="skel" style="height:14px;width:70px"></span></div>').join('')}</div>`;
}

function syncLeadControls() {
  $('#lf-stage').value = LF.stage; $('#lf-temp').value = LF.temp; $('#lf-source').value = LF.source; $('#lf-project').value = LF.project; if ($('#lf-agent')) $('#lf-agent').value = LF.agent;
  $('#lf-follow').value = LF.follow; $('#lf-idle').value = LF.idle;
  $('#lf-stage').disabled = LF.view === 'board'; $('#lf-stage').title = LF.view === 'board' ? 'The board already shows every stage' : '';
  $('#lf-panel').hidden = !LF.more; $('#lf-more').setAttribute('aria-expanded', String(LF.more));
  $('#lf-scope').innerHTML = [['mine', IS_ADMIN ? 'All leads' : 'My leads'], ['pool', 'Lead pool']].map(([k, l]) => `<button data-action="lf-scope" data-k="${k}" aria-pressed="${LF.scope === k}">${l}</button>`).join('');
  $('#lf-view').innerHTML = [['table', 'table', 'Table'], ['board', 'board', 'Board']].map(([k, i, l]) => `<button data-action="lf-view" data-k="${k}" aria-pressed="${LF.view === k}" aria-label="${l} view" data-tip="${l} view" ${k === 'board' && LF.scope === 'pool' ? 'disabled' : ''}>${ic(i, 15)}<span class="hide-sm">${l}</span></button>`).join('');
  const n = ['source', 'project', 'agent', 'follow', 'idle'].filter(k => LF[k]).length;
  const b = $('#lf-moren'); b.hidden = !n; b.textContent = n;
}

function renderLeads() {
  syncLeadControls();
  const rows = filteredLeads(LF.view === 'board');
  const pool = LF.scope === 'pool';
  $('#lf-sub').innerHTML = pool ? `Organization-wide pool · showing <b>${rows.length}</b> of ${S.unassignedCount.toLocaleString()} unassigned` : `<b>${rows.length}</b> of ${S.leads.length} leads ${IS_ADMIN ? 'in the organization' : 'assigned to you'}`;
  // active filter chips
  const chips = [];
  if (LF.stage) chips.push(['stage', 'Stage: ' + stageLabel(LF.stage)]);
  if (LF.temp) chips.push(['temp', 'Temperature: ' + LF.temp]);
  if (LF.source) chips.push(['source', 'Source: ' + LF.source]);
  if (LF.project) chips.push(['project', LF.project]);
  if (LF.agent) chips.push(['agent', 'Agent: ' + LF.agent]);
  if (LF.follow) chips.push(['follow', 'Follow-up: ' + followLabel[LF.follow]]);
  if (LF.idle) chips.push(['idle', `${LF.idle}+ days quiet`]);
  if (LF.q) chips.push(['q', `“${LF.q}”`]);
  $('#lf-chips').innerHTML = chips.length ? chips.map(([k, t]) => `<button class="chip removable" data-action="lf-clear" data-k="${k}" aria-label="Remove filter ${esc(t)}">${esc(t)} ${ic('x', 12)}</button>`).join('') + `<button class="btn sm ghost" data-action="lf-clear" data-k="all">Clear all</button>` : '';
  const res = $('#lf-results');
  const poolNote = pool ? `<div class="pool-note"><b>These leads are not assigned yet.</b> Claim a lead to add it to your pipeline at Inquiry Stage. Claimed leads are logged and count toward your numbers.</div>` : '';
  if (!rows.length) {
    res.innerHTML = poolNote + `<div class="table-card"><div class="empty"><span class="em-ic">${ic('search', 22)}</span><b>${chips.length ? 'No leads match your filters' : pool ? 'The pool is empty' : 'No leads yet'}</b>${chips.length ? 'Try removing a filter or searching for something else.' : pool ? 'Check back soon for new leads.' : 'Add your first lead to start building your pipeline.'}<br>${chips.length ? '<button class="btn sm" data-action="lf-clear" data-k="all">Clear filters</button>' : pool ? '' : `<button class="btn primary sm" data-action="add-lead">${ic('plus', 14)} Add lead</button>`}</div></div>`;
    return;
  }
  if (LF.view === 'board' && !pool) { res.innerHTML = boardHTML(rows); return; }
  const pages = Math.max(1, Math.ceil(rows.length / LF.size));
  LF.page = Math.min(LF.page, pages);
  const slice = rows.slice((LF.page - 1) * LF.size, LF.page * LF.size);
  res.innerHTML = poolNote + `<div class="table-card"><div class="table-scroll"><table class="tbl"><thead><tr>
    ${COLS.map(c => `<th class="${c.cls || ''}" ${LF.sortK === c.k ? `aria-sort="${LF.sortDir === 'asc' ? 'ascending' : 'descending'}"` : ''}><button data-action="lf-sort" data-k="${c.k}">${c.label}${LF.sortK === c.k ? ic(LF.sortDir === 'asc' ? 'up' : 'down', 13) : ''}</button></th>`).join('')}<th class="nosort" aria-label="Actions"></th></tr></thead>
    <tbody>${slice.map(l => rowHTML(l, pool)).join('')}</tbody></table></div>${pagerHTML(rows.length, pages)}</div>`;
}

function rowHTML(l, pool) {
  return `<tr data-id="${esc(l.id)}" tabindex="0"><td><div class="cell-lead"><span class="avatar">${esc(initials(l.name))}</span><div><b>${esc(l.name)}</b><small>${esc(l.phone || l.email || 'No contact info')}</small></div></div></td>
    <td>${badgeStage(l.stage)}</td><td class="hide-sm">${badgeTemp(l.temperature)}</td><td class="num hide-sm">${peso(l.budget)}</td>
    <td class="hide-md">${esc(l.project || '—')}<small>${esc(l.source || '')}</small></td>${IS_ADMIN ? `<td class="hide-md">${esc(l.agent || 'Unassigned')}</td>` : ''}<td class="hide-md">${follow(l)}</td>
    <td class="hide-lg"><span ${isOpen(l) && daysSince(l.lastActivityAt) >= 3 ? 'style="color:var(--amber);font-weight:600"' : ''}>${ago(l.lastActivityAt)}</span></td>
    <td class="acts">${pool ? `<button class="btn sm primary" data-action="claim" data-id="${esc(l.id)}">${CLAIM}</button>` : `${l.phone ? `<a class="icon-act hide-sm" href="tel:${esc(digits(l.phone))}" aria-label="Call ${esc(l.name)}" data-tip="Call">${ic('phone', 16)}</a><a class="icon-act hide-sm" target="_blank" rel="noopener" href="${esc(waLink(l.phone))}" aria-label="Message ${esc(l.name)}" data-tip="Message">${ic('chat', 16)}</a>` : ''}<button class="icon-act" data-action="lead-menu" data-id="${esc(l.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(l.name)}" data-tip="More actions">${ic('dots', 18)}</button>`}</td></tr>`;
}

function pagerHTML(total, pages) {
  const from = (LF.page - 1) * LF.size + 1, to = Math.min(total, LF.page * LF.size);
  const nums = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - LF.page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
  return `<div class="pager"><div>Showing <b>${from}–${to}</b> of ${total}</div>
    <div class="pg"><button data-action="lf-page" data-p="${LF.page - 1}" ${LF.page === 1 ? 'disabled' : ''} aria-label="Previous page">${ic('chevL', 16)}</button>
    ${nums.map(n => n === '…' ? '<span style="padding:0 4px">…</span>' : `<button data-action="lf-page" data-p="${n}" ${n === LF.page ? 'aria-current="page"' : ''} aria-label="Page ${n}">${n}</button>`).join('')}
    <button data-action="lf-page" data-p="${LF.page + 1}" ${LF.page === pages ? 'disabled' : ''} aria-label="Next page">${ic('chevR', 16)}</button></div>
    <label>Rows <select class="select" id="lf-size" aria-label="Rows per page">${[10, 25, 50].map(n => `<option ${n === LF.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
}

function boardHTML(rows) {
  return `<div class="board">${ALL_STAGES.map(s => {
    const items = rows.filter(l => l.stage === s), val = items.reduce((t, l) => t + (+l.budget || 0), 0);
    return `<div class="col" style="--c:${STAGE_COLOR[s]}" data-stage="${esc(s)}"><div class="col-head"><b>${esc(s.replace(' Stage', ''))}</b><small>${items.length} · ${pesoShort(val)}</small></div>
      ${items.length ? items.map(l => `<div class="bcard" draggable="true" data-id="${esc(l.id)}" tabindex="0"><b>${esc(l.name)}</b><small class="muted" style="font-size:var(--fs-sm)">${esc(l.project || '')}</small><div class="row"><span style="font-weight:600;color:var(--ink-2)">${pesoShort(l.budget)}</span>${badgeTemp(l.temperature)}</div><div class="row"><span>${follow(l)}</span><span>${ago(l.lastActivityAt)}</span></div></div>`).join('') : '<div class="col-empty">Drop a lead here</div>'}</div>`;
  }).join('')}</div>`;
}

function applyParams(p) {
  const keys = ['agent', 'stage', 'temp', 'follow', 'idle', 'scope', 'sort', 'q', 'project', 'source'];
  if (!keys.some(k => k in p)) return;
  LF = { ...LF0(), view: LF.view, size: LF.size };
  if (p.stage) LF.stage = p.stage; if (p.temp) LF.temp = p.temp; if (p.follow) LF.follow = p.follow; if (p.idle) LF.idle = p.idle;
  if (p.scope === 'pool') LF.scope = 'pool'; if (p.q) LF.q = p.q; if (p.project) LF.project = p.project; if (p.agent) LF.agent = p.agent; if (p.source) LF.source = p.source;
  if (p.sort === 'budget') { LF.sortK = 'budget'; LF.sortDir = 'desc'; }
  if (LF.project || LF.source || LF.idle || LF.follow || LF.agent) LF.more = true;
}

function poolHTML() {
  const q = (UI.drawer.q || '').toLowerCase();
  const list = S.unassigned.filter(l => !q || l.name.toLowerCase().includes(q) || (l.project || '').toLowerCase().includes(q));
  return drawerHead('Lead pool', '<span class="scope-tag org" style="margin-left:6px">Organization-wide</span>') + `<div class="drawer-body">
    <p class="muted" style="margin-bottom:14px"><b style="color:var(--ink)">${S.unassignedCount.toLocaleString()}</b> unassigned leads. Claim one to add it to your pipeline at Inquiry Stage. These leads are not part of your dashboard totals until you claim them.</p>
    <div style="display:flex;gap:8px;margin-bottom:8px"><input class="input" id="poolQ" placeholder="Filter by name or project" value="${esc(UI.drawer.q || '')}" aria-label="Filter pool"><button class="btn primary" data-action="claim-next" ${list.length ? '' : 'disabled'}>${IS_ADMIN ? 'Assign next' : 'Claim next'}</button></div>
    ${S.unassignedCount > S.unassigned.length ? `<p class="muted" style="font-size:var(--fs-sm);margin-bottom:6px">Showing the ${S.unassigned.length} newest. More load as you claim.</p>` : ''}
    ${list.length ? list.map(l => `<div class="pool-row"><div class="grow"><button class="linkish" data-action="open-lead" data-id="${esc(l.id)}" data-back="pool">${esc(l.name)}</button><div class="m">${badgeTemp(l.temperature)}<span>${esc(l.project || '')}</span><span>· ${peso(l.budget)}</span><span>· ${ago(l.createdAt)}</span></div></div><button class="btn sm primary" data-action="claim" data-id="${esc(l.id)}">${CLAIM}</button></div>`).join('') : '<div class="empty"><b>No leads match</b></div>'}
    <p style="margin-top:18px"><button class="btn" data-action="go" data-to="leads?scope=pool">Open full pool in Leads ${ic('arrowR', 14)}</button></p></div>`;
}

function leadHTML(l) {
  const mine = isMine(l), dis = mine ? '' : 'disabled';
  const d = l.followUpDate ? dayDiff(l.followUpDate) : null, over = d !== null && d < 0 && isOpen(l);
  const nextTxt = l.followUpDate ? (over ? `Overdue by ${plural(-d, 'day')}` : d === 0 ? 'Due today' : `In ${plural(d, 'day')}`) : 'No follow-up scheduled';
  return drawerHead(esc(l.name), '', UI.drawer.back) + `<div class="drawer-body">
    ${mine ? '' : `<div class="banner"><span><b>Unassigned lead.</b> Claim it to edit and work it.</span><button class="btn sm primary" data-action="claim" data-id="${esc(l.id)}">${CLAIM}</button></div>`}
    <div class="d-title"><span class="avatar">${esc(initials(l.name))}</span><div><div class="d-badges">${badgeStage(l.stage)}${badgeTemp(l.temperature)}${l.awaitingReply ? '<span class="badge red">Waiting for reply</span>' : ''}</div>
      <div class="muted" style="font-size:var(--fs-sm);margin-top:6px">Assigned to <b style="color:var(--ink-2)">${esc(l.agent || 'Nobody yet')}</b> · ${esc(l.source || 'Unknown source')} · added ${ago(l.createdAt)}</div></div></div>
    <div class="quick">
      ${l.phone ? `<a class="btn sm" href="tel:${esc(digits(l.phone))}">${ic('phone', 14)} Call</a><a class="btn sm" target="_blank" rel="noopener" href="${esc(waLink(l.phone))}">${ic('chat', 14)} Message</a>` : ''}
      ${l.email ? `<a class="btn sm" href="mailto:${esc(l.email)}">${ic('mail', 14)} Email</a>` : ''}
      ${IS_ADMIN && mine ? `<button class="btn sm" data-action="assign" data-id="${esc(l.id)}">${ic('swap', 14)} Reassign</button>` : ''}
      ${mine ? `<button class="btn sm" data-action="add-task" data-lead="${esc(l.id)}">${ic('plus', 14)} Add task</button>` : ''}
    </div>
    ${mine && isOpen(l) ? `<div class="next-step ${over ? 'over' : ''}"><div><small>Next follow-up</small><b>${l.followUpDate ? fmtDateLong(l.followUpDate) : '—'}</b> <span class="${over ? '' : 'muted'}" style="${over ? 'color:var(--red);font-weight:600' : ''}">· ${nextTxt}</span></div>
      <div style="display:flex;gap:6px"><button class="btn sm" data-action="reschedule" data-key="f:${esc(l.id)}">${ic('calendar', 14)} ${l.followUpDate ? 'Reschedule' : 'Schedule'}</button>${l.followUpDate ? `<button class="btn sm" data-action="complete" data-key="f:${esc(l.id)}">${ic('tick', 14)} Done</button>` : ''}</div></div>` : ''}
    <div class="section-title">Details</div>
    <div class="grid2">
      <div class="field"><label for="f-stage">Stage</label><select id="f-stage" data-field="stage" ${dis}>${ALL_STAGES.map(s => `<option ${s === l.stage ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      <div class="field"><label for="f-temp">Temperature</label><select id="f-temp" data-field="temperature" ${dis}>${TEMPS.map(s => `<option ${s === l.temperature ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label for="f-budget">Purchase budget (₱)</label><input id="f-budget" type="number" min="0" step="10000" data-field="budget" value="${esc(l.budget || 0)}" ${dis}></div>
      <div class="field"><label>Projected commission</label><input value="${peso((+l.budget || 0) * COMMISSION_RATE)}" readonly></div>
      <div class="field"><label>Phone</label><input value="${esc(l.phone || '')}" readonly></div>
      <div class="field"><label>Email</label><input value="${esc(l.email || '')}" readonly></div>
      <div class="field"><label>Project</label><input value="${esc(l.project || '')}" readonly></div>
      <div class="field"><label>Source</label><input value="${esc(l.source || '')}" readonly></div>
    </div>
    <div class="field"><label for="f-notes">Notes</label><textarea id="f-notes" data-field="notes" ${dis} placeholder="Preferences, objections, next steps…">${esc(l.notes || '')}</textarea></div>
    ${mine ? `<div class="section-title">Log activity</div>
    <form id="actForm" class="inline-form" data-id="${esc(l.id)}"><select name="type" aria-label="Activity type">${ACT_TYPES.map(t => `<option>${t}</option>`).join('')}</select>
      <input name="text" placeholder="What happened?" aria-label="Activity details" required maxlength="300"><button class="btn primary" type="submit">Add</button></form>` : ''}
    <div class="section-title">Activity</div>
    <div class="timeline">${(l.activities || []).length ? l.activities.map(a => `<div class="tl"><b>${ACT_EMOJI[a.type] || ''} ${esc(a.type)}</b> · ${esc(a.text)}<small>${ago(a.at)}</small></div>`).join('') : '<div class="tl">No activity yet</div>'}</div>
  </div>
  ${mine ? `<div class="drawer-foot"><button class="btn sm" data-action="transfer" data-id="${esc(l.id)}">${ic('swap', 14)} Transfer lead</button>${l.stage !== LOST ? `<button class="btn sm danger" data-action="mark-lost" data-id="${esc(l.id)}">Mark as lost</button>` : ''}</div>` : ''}`;
}

function openLead(id, opts = {}) {
  const cur = UI.drawer;
  let back = null;
  if (opts.back === 'pool') back = { type: 'pool', q: cur && cur.q };
  else if (opts.back === 'attn') back = { type: 'attn' };
  openDrawer({ type: 'lead', id, back, focus: opts.focus === 'act' ? '#actForm input[name=text]' : null });
  const l = findLead(id);
  if (l && CRM_TRANSPORT.mode() !== 'demo' && !l._actLoaded) api.activities(id).then(list => { if (list) { l.activities = list; l._actLoaded = true; refreshDrawer(); } }).catch(() => {});
}

async function changeStage(l, stage) {
  if (stage === l.stage) return;
  const old = l.stage;
  if (stage === LOST) {
    if (!await confirmDialog({ title: `Mark ${l.name} as Closed Lost?`, message: 'The lead leaves your active pipeline and projected sales. You can reopen it later by changing the stage.', confirm: 'Mark as lost', danger: true })) { render(); refreshDrawer(); return; }
  } else if (stage === 'Closed Sales') {
    if (!await confirmDialog({ title: `Close the sale for ${l.name}?`, message: `This moves ${peso(l.budget)} to closed sales and ${peso((+l.budget || 0) * COMMISSION_RATE)} to your earned commission.`, confirm: 'Confirm sale' })) { render(); refreshDrawer(); return; }
  }
  await patchLead(l, { stage }, `Stage changed from ${old} to ${stage}`);
  toast(`${l.name} moved to ${stage}`, { undo: () => patchLead(l, { stage: old }, `Stage reverted to ${old}`) });
}

async function claim(id, btn) {
  if (btn) btn.disabled = true;
  try {
    const lead = await api.claimLead(id);
    S.unassigned = S.unassigned.filter(l => l.id !== id); S.unassignedCount = Math.max(0, S.unassignedCount - 1);
    S.leads.unshift(lead); render();
    toast(`Claimed ${lead.name}. It’s now in your pipeline.`);
    if (UI.drawer && UI.drawer.type === 'lead' && UI.drawer.id === id) refreshDrawer();
    else if (UI.drawer && UI.drawer.type === 'pool') refreshDrawer();
  } catch (e) { if (btn) btn.disabled = false; toast(e.message, { error: true }); loadAll(true); }
}

function transferModal(id) {
  const l = findLead(id); if (!l) return;
  const others = S.agents.filter(a => a.name !== S.me.name);
  openModal('Transfer lead', `<p class="muted" style="margin-bottom:14px">Request to move <b style="color:var(--ink)">${esc(l.name)}</b> to another agent. They must approve before the lead changes owner.</p>
    <div class="field"><label for="tr-to">Transfer to</label><select id="tr-to" name="to"><option value="">Choose an agent…</option>${others.map(a => `<option>${esc(a.name)}</option>`).join('')}</select><span class="err"></span></div>
    <div class="field"><label for="tr-why">Reason (optional)</label><textarea id="tr-why" name="why" maxlength="300" placeholder="e.g. Client prefers Cavite projects"></textarea></div>`, 'Send request', form => {
    const v = Object.fromEntries(new FormData(form));
    if (!fieldErr(form, 'to', v.to ? '' : 'Choose an agent')) return false;
    api.requestTransfer(l.id, v.to, v.why).then(() => { patchLead(l, {}, `Transfer to ${v.to} requested`); toast(`Request sent to ${v.to}. Waiting for approval.`); }).catch(e => toast(e.message, { error: true }));
  });
}

function leadMenu(btn) {
  const l = findLead(btn.dataset.id); if (!l) return;
  openMenu(btn, [
    { label: 'View details', icon: 'eye', run: () => openLead(l.id) },
    { label: 'Log activity', icon: 'doc', run: () => openLead(l.id, { focus: 'act' }) },
    { label: l.followUpDate ? 'Reschedule follow-up' : 'Schedule follow-up', icon: 'calendar', run: () => rescheduleModal('f:' + l.id) },
    { label: 'Add task', icon: 'plus', run: () => taskModal(l.id) },
    { label: 'Transfer lead…', icon: 'swap', run: () => transferModal(l.id) },
    '-',
    ...(l.stage !== LOST ? [{ label: 'Mark as lost', icon: 'flag', danger: true, run: () => changeStage(l, LOST) }] : [{ label: 'Reopen lead', icon: 'refresh', run: () => changeStage(l, 'Inquiry Stage') }])
  ]);
}

function addLeadModal() {
  openModal('Add lead', `
    <div class="field"><label for="n-name">Full name *</label><input id="n-name" name="name" maxlength="80" autocomplete="off"><span class="err"></span></div>
    <div class="grid2">
      <div class="field"><label for="n-phone">Phone</label><input id="n-phone" name="phone" inputmode="tel" placeholder="09xx xxx xxxx"><span class="err"></span></div>
      <div class="field"><label for="n-email">Email</label><input id="n-email" name="email" type="email" placeholder="name@email.com"><span class="err"></span></div>
      <div class="field"><label for="n-temp">Temperature</label><select id="n-temp" name="temperature">${opt(TEMPS, 'Warm')}</select></div>
      <div class="field"><label for="n-stage">Stage</label><select id="n-stage" name="stage">${opt(STAGES, STAGES[0])}</select></div>
      <div class="field"><label for="n-budget">Purchase budget (₱)</label><input id="n-budget" name="budget" type="number" min="0" step="10000"><span class="err"></span></div>
      <div class="field"><label for="n-follow">Next follow-up</label><input id="n-follow" name="followUpDate" type="date" min="${todayISO()}" value="${iso(Date.now() + DAY)}"></div>
      <div class="field"><label for="n-source">Source</label><select id="n-source" name="source">${opt(SOURCES, 'Facebook Page')}</select></div>
      <div class="field"><label for="n-project">Project</label><select id="n-project" name="project">${opt(PROJECTS, PROJECTS[0])}</select></div>
    </div>
    <div class="field"><label for="n-notes">Notes</label><textarea id="n-notes" name="notes" maxlength="1000"></textarea></div>
    <div class="field"><span class="warn" id="dupWarn"></span></div>`, 'Save lead', form => {
    const v = Object.fromEntries(new FormData(form));
    const ph = digits(v.phone), em = (v.email || '').trim().toLowerCase();
    let ok = fieldErr(form, 'name', v.name.trim() ? '' : 'Name is required');
    ok = fieldErr(form, 'phone', !v.phone ? (!em ? 'Add a phone or email' : '') : (ph.length >= 10 && ph.length <= 13 ? '' : 'Enter a valid phone number')) && ok;
    ok = fieldErr(form, 'email', !em || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) ? '' : 'Enter a valid email') && ok;
    ok = fieldErr(form, 'budget', +v.budget >= 0 ? '' : 'Budget must be positive') && ok;
    if (!ok) return false;
    const dup = [...S.leads, ...S.unassigned].find(l => (ph && digits(l.phone) === ph) || (em && (l.email || '').toLowerCase() === em));
    if (dup && !form.dataset.ack) { form.dataset.ack = '1'; $('#dupWarn').textContent = `Possible duplicate: ${dup.name} (${dup.stage}). Press Save again to add anyway.`; return false; }
    const nowISO = new Date().toISOString();
    const lead = { id: uid('L'), name: v.name.trim(), email: em, phone: v.phone.trim(), temperature: v.temperature, stage: v.stage, budget: +v.budget || 0, source: v.source, project: v.project, agent: S.me.name, createdAt: nowISO, lastActivityAt: nowISO, followUpDate: v.followUpDate || '', notes: v.notes.trim(), awaitingReply: false, activities: [{ id: uid('A'), type: 'System', text: 'Lead created', at: nowISO }] };
    S.leads.unshift(lead); render();
    // Validation is synchronous so the modal can stay open on errors; saving runs in the background.
    (async () => {
      try { const saved = await api.addLead(lead); if (saved && saved.id) lead.id = saved.id; toast(`Added ${lead.name}`); }
      catch (e) { S.leads = S.leads.filter(x => x !== lead); render(); toast('Could not save lead: ' + e.message, { error: true }); }
    })();
  });
}

registerRoute({ id: 'leads', label: 'Leads', icon: 'users', build: buildLeads, render: renderLeads, ready: '#lf-results', onEnter: applyParams,
  badge: () => metrics().due.length, badgeTip: 'Follow-ups due' });
registerDrawer('lead', d => { const l = findLead(d.id); return l ? leadHTML(l) : null; });
registerDrawer('pool', () => poolHTML());

// Clicking a table row or board card opens that lead.
document.addEventListener('click', e => {
  if (e.target.closest('[data-action]')) return;
  const tr = e.target.closest('tr[data-id]');
  if (tr && !e.target.closest('button, a, input, select')) openLead(tr.dataset.id);
  const bc = e.target.closest('.bcard');
  if (bc && !e.target.closest('button, a')) openLead(bc.dataset.id);
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr[data-id], .bcard') && !e.target.dataset.action) { e.preventDefault(); openLead(e.target.dataset.id); }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'lf-stage' || el.id === 'lf-temp' || el.id === 'lf-source' || el.id === 'lf-project' || el.id === 'lf-agent' || el.id === 'lf-follow' || el.id === 'lf-idle') {
    const map = { 'lf-stage': 'stage', 'lf-temp': 'temp', 'lf-source': 'source', 'lf-project': 'project', 'lf-agent': 'agent', 'lf-follow': 'follow', 'lf-idle': 'idle' };
    LF[map[el.id]] = el.value; LF.page = 1; renderLeads(); return;
  }
  if (el.id === 'lf-size') { LF.size = +el.value; LF.page = 1; renderLeads(); return; }
  if (!el.dataset.field || !UI.drawer || UI.drawer.type !== 'lead') return;
  const l = findLead(UI.drawer.id); if (!l || !isMine(l)) return;
  const f = el.dataset.field; let val = el.value;
  if (f === 'budget') val = Math.max(0, +val || 0);
  if (String(l[f] ?? '') === String(val)) return;
  if (f === 'stage') { changeStage(l, val); return; }
  const msg = { temperature: `Temperature changed from ${l.temperature} to ${val}`, budget: `Budget updated to ${peso(val)}`, notes: null }[f];
  patchLead(l, { [f]: val }, msg); toast('Saved');
});

document.addEventListener('input', e => {
  if (e.target.id === 'lf-q') { clearTimeout(e.target._t); e.target._t = setTimeout(() => { LF.q = e.target.value; LF.page = 1; renderLeads(); }, 160); }
  if (e.target.id === 'poolQ' && UI.drawer && UI.drawer.type === 'pool') { UI.drawer.q = e.target.value; const pos = e.target.selectionStart; refreshDrawer(); const i = $('#poolQ'); i.focus(); i.setSelectionRange(pos, pos); }
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'actForm') return;
  e.preventDefault();
  const l = findLead(e.target.dataset.id), fd = new FormData(e.target), text = String(fd.get('text')).trim();
  if (!l || !text) return;
  patchLead(l, {}, text, fd.get('type')); toast('Activity logged');
});

// Drag a card on the board to change its stage.
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.bcard'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move'; c.classList.add('dragging'); });

document.addEventListener('dragend', e => { $$('.bcard.dragging').forEach(c => c.classList.remove('dragging')); $$('.col.over').forEach(c => c.classList.remove('over')); });

document.addEventListener('dragover', e => { const c = e.target.closest && e.target.closest('.col'); if (!c) return; e.preventDefault(); $$('.col.over').forEach(x => x !== c && x.classList.remove('over')); c.classList.add('over'); });

document.addEventListener('drop', e => {
  const c = e.target.closest && e.target.closest('.col'); if (!c) return; e.preventDefault(); c.classList.remove('over');
  const l = findLead(e.dataTransfer.getData('text/plain')); if (l && isMine(l)) changeStage(l, c.dataset.stage);
});

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'add-lead': () => addLeadModal(),
  'open-lead': el => { $('#searchResults').hidden = true; $('#notifPanel').hidden = true; openLead(el.dataset.id, { back: el.dataset.back, focus: el.dataset.focus }); },
  'open-pool': () => { $('#notifPanel').hidden = true; openDrawer({ type: 'pool' }); },
  'claim': el => IS_ADMIN ? assignModal(el.dataset.id) : claim(el.dataset.id, el),
  'claim-next': () => { const l = S.unassigned.find(x => !(UI.drawer.q) || x.name.toLowerCase().includes(UI.drawer.q.toLowerCase())); if (l) { IS_ADMIN ? assignModal(l.id) : claim(l.id); } },
  'transfer': el => transferModal(el.dataset.id),
  'mark-lost': el => { const l = findLead(el.dataset.id); if (l) changeStage(l, LOST); },
  'lead-menu': el => leadMenu(el),
  'lf-more': () => { LF.more = !LF.more; syncLeadControls(); },
  'lf-scope': el => { LF.scope = el.dataset.k; LF.page = 1; if (LF.scope === 'pool') { LF.view = 'table'; LF.stage = ''; } renderLeads(); },
  'lf-view': el => { LF.view = el.dataset.k; renderLeads(); },
  'lf-sort': el => { const k = el.dataset.k; if (LF.sortK === k) LF.sortDir = LF.sortDir === 'asc' ? 'desc' : 'asc'; else { LF.sortK = k; LF.sortDir = k === 'budget' || k === 'activity' ? 'desc' : 'asc'; } LF.page = 1; renderLeads(); },
  'lf-page': el => { LF.page = +el.dataset.p; renderLeads(); $('.table-card') && $('.table-card').scrollIntoView({ block: 'nearest' }); },
  'lf-clear': el => { const k = el.dataset.k; if (k === 'all') { const keep = { scope: LF.scope, view: LF.view, size: LF.size, more: LF.more }; LF = { ...LF0(), ...keep }; $('#lf-q').value = ''; } else { LF[k] = ''; if (k === 'q') $('#lf-q').value = ''; } LF.page = 1; renderLeads(); }
});
