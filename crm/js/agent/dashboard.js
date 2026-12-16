/* ==========================================================
   AGENT · Dashboard (KPIs, agenda, needs attention, funnel). Admins see the same page plus widgets
   ========================================================== */
'use strict';

// Other files can add cards to the bottom of the dashboard:  registerDashWidget({ admin: true, html: () => '<section class="card">…</section>' })
const DASH_WIDGETS = [];
const registerDashWidget = w => { DASH_WIDGETS.push(w); };
function renderDashWidgets() {
  const box = $('#dashWidgets'); if (!box) return;
  box.innerHTML = DASH_WIDGETS.filter(w => !w.admin || IS_ADMIN).map(w => w.html()).join('');
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

function buildDashboard() {
  const first = (S.me.name || 'there').split(' ')[0];
  $('#main').innerHTML = `<div class="page dash">
    <div class="page-head" style="margin:0"><div><h1>${greeting()}, ${esc(first)}!</h1>
      <p class="muted" style="margin-top:4px">${new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
      <p id="dashSummary" style="margin-top:6px"><span class="skel" style="height:14px;width:340px;max-width:80vw"></span></p></div>
      <div class="head-actions"><button class="btn" data-action="refresh" id="refreshBtn">${ic('refresh', 16)} Refresh</button><button class="btn primary" data-action="add-lead">${ic('plus', 16)} Add lead</button></div></div>
    <section class="kpis" id="kpis" aria-label="Key numbers"></section>
    <div class="cols">
      <section class="card" aria-labelledby="ah"><div class="card-head"><div><h2 id="ah">Today’s agenda</h2><p class="sub" id="agendaSub">Calls, meetings, viewings and tasks.</p></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div class="seg" id="agendaSeg" role="group" aria-label="Agenda filter"></div><button class="btn sm" data-action="add-task">${ic('plus', 14)} Add task</button></div></div><div id="agenda"></div></section>
      <section class="card" aria-labelledby="nh"><div class="card-head"><div><h2 id="nh">Needs attention</h2><p class="sub">Leads that could slip away, and why.</p></div>
        <div class="seg" id="attnSeg" role="group" aria-label="Attention filter"></div></div><div id="attn"></div></section>
    </div>
    <div class="cols pipeline">
      <section class="card" aria-labelledby="fh"><div class="card-head"><div><h2 id="fh">Sales funnel</h2><p class="sub">${IS_ADMIN ? 'All leads in the organization by stage.' : 'Your assigned leads by stage.'} Click a stage to see its leads.</p></div><span class="scope-tag">My leads</span></div><div id="funnel"></div></section>
      <div class="stack">
        <section class="card" aria-labelledby="th"><div class="card-head" style="margin-bottom:10px"><div><h2 id="th">${IS_ADMIN ? 'Pipeline by temperature' : 'My pipeline by temperature'}</h2><p class="sub" id="tempSub"></p></div><span class="scope-tag">My leads</span></div><div id="temps"></div></section>
        <section class="card" aria-labelledby="ph"><div class="card-head" style="margin-bottom:10px"><div><h2 id="ph">Lead pool</h2><p class="sub">Not included in your totals.</p></div><span class="scope-tag org">Organization-wide</span></div><div id="pool"></div></section>
      </div>
    </div>
    <div class="dash" id="dashWidgets"></div>
    <section class="card" aria-labelledby="rh"><div class="card-head"><div><h2 id="rh">Recent activity</h2><p class="sub">Latest actions across your leads.</p></div></div><div class="feed feed-cols" id="feed"></div></section>
  </div>`;
  if (!S.loaded) skelDash();
}

function skelDash() {
  const sk = (h, w = '100%') => `<span class="skel" style="height:${h}px;width:${w};margin-bottom:10px"></span>`;
  $('#kpis').innerHTML = Array(4).fill(`<div class="card kpi">${sk(12, '45%')}${sk(30, '65%')}${sk(12, '55%')}</div>`).join('');
  ['agenda', 'attn'].forEach(id => $('#' + id).innerHTML = Array(4).fill(`<div style="display:flex;gap:12px;padding:10px 0">${sk(32, '32px')}<div style="flex:1">${sk(14, '60%')}${sk(11, '35%')}</div></div>`).join(''));
  $('#funnel').innerHTML = sk(220); $('#temps').innerHTML = sk(70); $('#pool').innerHTML = sk(40); $('#feed').innerHTML = sk(120);
}

function renderDashboard() {
  const m = metrics(), att = attention().filter(x => !(x.reasons.length === 1 && x.reasons[0].k === 'nofollow'));
  const hot = m.temp.Hot;
  $('#dashSummary').innerHTML = m.due.length || att.length
    ? `You have <b>${plural(m.due.length, 'follow-up')} due</b>${m.overdue.length ? ` (${m.overdue.length} overdue)` : ''}, <b>${plural(hot, 'hot lead')}</b> to work and <b>${plural(att.length, 'lead')}</b> that need attention.`
    : `You’re all caught up. A good time to prospect or claim leads from the pool.`;
  renderKPIs(m); renderAgenda(); renderAttention(att); renderFunnel(m); renderTemps(m); renderPool(); renderFeed(); renderDashWidgets();
}

function renderKPIs(m) {
  const kpi = (label, value, note, to, alert) => `<button class="card kpi ${alert ? 'is-alert' : ''}" data-action="go" data-to="${esc(to)}"><div class="label">${label}${ic('arrowR', 14)}</div><div class="value">${value}</div><div class="note">${note}</div></button>`;
  $('#kpis').innerHTML =
    kpi(IS_ADMIN ? 'Total leads' : 'My total leads', m.total, `<span class="up">+${m.week}</span> this week · <b>${m.conv}%</b> closed`, 'leads') +
    kpi('Projected sales', peso(m.projected), `<b>${peso(m.wonValue)}</b> already closed`, 'leads?stage=__active&sort=budget') +
    kpi('Projected commission', peso(m.projectedComm), `${COMMISSION_RATE * 100}% of budget · <b>${peso(m.wonComm)}</b> earned`, 'leads?stage=__active&sort=budget') +
    kpi('Follow-ups due', m.due.length, m.overdue.length ? `<b style="color:var(--red)">${m.overdue.length} overdue</b> · act now` : m.due.length ? 'Due today' : 'You’re all caught up', 'leads?follow=due', m.overdue.length > 0);
}

/* agenda */

const AGENDA_FILTERS = [['all', 'All'], ['calls', 'Calls'], ['meetings', 'Meetings'], ['tasks', 'Tasks']];

function renderAgenda() {
  $('#agendaSeg').innerHTML = AGENDA_FILTERS.map(([k, l]) => `<button data-action="agenda-filter" data-k="${k}" aria-pressed="${UI.agendaFilter === k}">${l}</button>`).join('');
  const all = agendaItems();
  const items = all.filter(it => UI.agendaFilter === 'all' || (TASK_TYPES[it.type] || {}).group === UI.agendaFilter);
  const over = items.filter(i => i.d < 0), today = items.filter(i => i.d === 0), up = items.filter(i => i.d > 0);
  const dueN = all.filter(i => i.d <= 0).length;
  $('#agendaSub').textContent = dueN ? `${plural(dueN, 'item')} to do today or overdue` : 'Nothing due today. Next up is below.';
  const section = (cls, label, arr, rows) => arr.length ? `<div class="divider-h ${cls}">${label}<span class="n">${arr.length}</span></div>${rows.map(taskRowHTML).join('')}` : '';
  // Keep the card compact: 6 due items (overdue first) and 3 upcoming, with one toggle to expand everything.
  const dueAll = [...over, ...today], dueShown = UI.showAllUpcoming ? dueAll : dueAll.slice(0, 6);
  const upShown = UI.showAllUpcoming ? up : up.slice(0, 3);
  let html = section('red', 'Overdue', over, dueShown.filter(i => i.d < 0)) + section('', 'Today', today, dueShown.filter(i => i.d === 0)) + section('', 'Upcoming · next 7 days', up, upShown);
  const hidden = (dueAll.length - dueShown.length) + (up.length - upShown.length);
  if (hidden > 0 || UI.showAllUpcoming) html += `<div class="list-more"><button class="btn sm ghost" data-action="toggle-upcoming">${UI.showAllUpcoming ? 'Show less' : `Show ${hidden} more`}</button></div>`;
  if (!items.length) html = `<div class="empty"><span class="em-ic">${ic('check', 22)}</span><b>${all.length ? 'Nothing in this filter' : 'You’re all caught up'}</b>${all.length ? 'Try another filter.' : 'Add a task or schedule a follow-up to plan your day.'}<br><button class="btn sm" data-action="add-task">${ic('plus', 14)} Add task</button></div>`;
  $('#agenda').innerHTML = html;
}

/* needs attention */

const ATTN_FILTERS = [['all', 'All'], ['overdue', 'Overdue'], ['inactive', 'Inactive'], ['hot', 'Hot'], ['awaiting', 'Waiting']];

function attnRowHTML(x) {
  const l = x.lead;
  return `<div class="attn"><span class="avatar" style="width:36px;height:36px">${esc(initials(l.name))}</span>
    <div style="min-width:0"><button class="linkish" data-action="open-lead" data-id="${esc(l.id)}">${esc(l.name)}</button> <span class="muted" style="font-size:var(--fs-sm)">· ${esc(l.stage)}</span>
      <div class="reasons">${x.reasons.slice(0, 2).map(r => `<span class="reason ${r.c}">${esc(r.t)}</span>`).join('')}</div></div>
    <div class="tools">${l.phone ? `<a class="icon-act" href="tel:${esc(digits(l.phone))}" aria-label="Call ${esc(l.name)}" data-tip="Call">${ic('phone', 16)}</a><a class="icon-act" target="_blank" rel="noopener" href="${esc(waLink(l.phone))}" aria-label="Message ${esc(l.name)}" data-tip="Message">${ic('chat', 16)}</a>` : ''}
      <button class="btn sm" data-action="open-lead" data-id="${esc(l.id)}" data-focus="act">Log</button></div></div>`;
}

function renderAttention(all) {
  $('#attnSeg').innerHTML = ATTN_FILTERS.map(([k, l]) => `<button data-action="attn-filter" data-k="${k}" aria-pressed="${UI.attnFilter === k}">${l}</button>`).join('');
  const list = all.filter(x => UI.attnFilter === 'all' || x.reasons.some(r => r.k === UI.attnFilter));
  $('#attn').innerHTML = list.length
    ? list.slice(0, 5).map(attnRowHTML).join('') + (list.length > 5 ? `<div class="list-more"><button class="btn sm ghost" data-action="open-attn">View all ${list.length} ${ic('arrowR', 14)}</button></div>` : '')
    : `<div class="empty"><span class="em-ic">${ic('check', 22)}</span><b>Great follow-through</b>No leads match this filter right now.</div>`;
}

/* funnel + temperature + pool */

// Draws a funnel with its table. Used for sales and recruitment. `value` (pesos per stage) is optional.
function funnelHTML({ stages, lost, colors, count, value, noun, to }) {
  const widths = [100, 88, 76, 64, 52];
  // "reached" = in this stage or any later active stage. Drives conversion %.
  const reached = stages.map((s, i) => stages.slice(i).reduce((t, x) => t + count[x], 0));
  const conv = i => i && reached[i - 1] ? Math.round(reached[i] / reached[i - 1] * 100) + '%' : '—';
  const row = (s, cv, cls = '') => `<tr class="frow ${cls}" style="--c:${colors[s]}" data-action="go" data-to="${esc(to(s))}" tabindex="0"><td>${esc(s)}</td><td>${count[s]}</td>${value ? `<td>${pesoShort(value[s])}</td>` : ''}<td class="conv">${cv}</td></tr>`;
  return `<div class="funnel-grid">
    <div class="funnel">${stages.map((s, i) => `<button class="f-stage" style="--w:${widths[i]}%;--c:${colors[s]};--i:${i}" data-action="go" data-to="${esc(to(s))}" aria-label="${esc(s)}: ${plural(count[s], noun)}. View ${noun}s"><span>${esc(s.replace(' Stage', ''))}</span><b>${count[s]}</b></button>`).join('')}</div>
    <table class="ftable"><thead><tr><th>Stage</th><th>${noun[0].toUpperCase() + noun.slice(1)}s</th>${value ? '<th>Value</th>' : ''}<th><span data-tip="Share of ${noun}s that reached this stage compared with the previous one">Conv.</span></th></tr></thead><tbody>
      ${stages.map((s, i) => row(s, conv(i))).join('')}
      ${row(lost, '—', 'lost')}
    </tbody></table></div>`;
}

function renderFunnel(m) {
  $('#funnel').innerHTML = funnelHTML({ stages: STAGES, lost: LOST, colors: STAGE_COLOR, count: m.count, value: m.value, noun: 'lead', to: s => 'leads?stage=' + encodeURIComponent(s) })
    + `<p class="tip-line"><b>Tip:</b> ${esc(TIPS[UI.tip % TIPS.length])}</p>`;
}

function renderTemps(m) {
  const tot = Math.max(1, m.temp.Hot + m.temp.Warm + m.temp.Cold);
  $('#tempSub').textContent = `${plural(m.openCount, 'open lead')} assigned to you`;
  $('#temps').innerHTML = `<div class="temp-bar" aria-hidden="true">${TEMPS.map(t => `<i style="width:${m.temp[t] / tot * 100}%;background:${TEMP_COLOR[t]}"></i>`).join('')}</div>
    <div class="temps">${TEMPS.map(t => `<button class="temp" style="--tc:${TEMP_COLOR[t]}" data-action="go" data-to="leads?temp=${t}&stage=__open"><span class="tl">${t}</span><div class="tn">${m.temp[t]}</div></button>`).join('')}</div>`;
}

function renderPool() {
  $('#pool').innerHTML = `<div class="pool"><div><div class="big">${S.unassignedCount.toLocaleString()}</div><div class="muted" style="font-size:var(--fs-sm)">unassigned leads waiting for an agent</div></div>
    <button class="btn primary" data-action="open-pool">Claim leads</button></div>`;
}

function renderFeed() {
  const acts = S.leads.flatMap(l => (l.activities || []).map(a => ({ ...a, lead: l }))).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
  $('#feed').innerHTML = acts.length ? acts.map(a => `<div class="item"><span class="ai">${ACT_EMOJI[a.type] || '📝'}</span><div class="grow"><button class="linkish" data-action="open-lead" data-id="${esc(a.lead.id)}">${esc(a.lead.name)}</button><div class="meta">${esc(a.type)} · ${esc(a.text)}</div></div><span class="when">${ago(a.at)}</span></div>`).join('')
    : `<div class="empty" style="grid-column:1/-1"><b>No activity yet</b>Log a call or message from any lead.</div>`;
}

function metrics() {
  const L = S.leads, live = L.filter(l => l.stage !== LOST), won = L.filter(l => l.stage === 'Closed Sales');
  const sum = a => a.reduce((t, l) => t + (+l.budget || 0), 0);
  const due = L.filter(l => isOpen(l) && l.followUpDate && dayDiff(l.followUpDate) <= 0);
  const overdue = due.filter(l => dayDiff(l.followUpDate) < 0);
  const count = Object.fromEntries(ALL_STAGES.map(s => [s, L.filter(l => l.stage === s).length]));
  return {
    total: L.length, week: L.filter(l => daysSince(l.createdAt) < 7).length,
    projected: sum(live), projectedComm: sum(live) * COMMISSION_RATE, wonValue: sum(won), wonComm: sum(won) * COMMISSION_RATE,
    due, overdue, conv: L.length ? Math.round(won.length / L.length * 100) : 0, count,
    value: Object.fromEntries(ALL_STAGES.map(s => [s, sum(L.filter(l => l.stage === s))])),
    temp: Object.fromEntries(TEMPS.map(t => [t, L.filter(l => isOpen(l) && l.temperature === t).length])),
    openCount: L.filter(isOpen).length
  };
}

function attention() {
  return S.leads.filter(isOpen).map(l => {
    const reasons = []; let score = 0; const idle = daysSince(l.lastActivityAt);
    if (l.awaitingReply) { reasons.push({ k: 'awaiting', t: 'Client replied · waiting for you', c: 'red' }); score += 70; }
    if (l.followUpDate && dayDiff(l.followUpDate) < 0) { const n = -dayDiff(l.followUpDate); reasons.push({ k: 'overdue', t: `Follow-up overdue by ${plural(n, 'day')}`, c: 'red' }); score += 60 + Math.min(n, 10); }
    if (idle >= 3) { reasons.push({ k: 'inactive', t: `No activity for ${plural(idle, 'day')}`, c: idle >= 5 ? 'red' : 'amber' }); score += idle >= 5 ? 40 : 25; }
    else if (l.temperature === 'Hot' && idle >= 1) { reasons.push({ k: 'hot', t: `Hot lead untouched for ${plural(idle, 'day')}`, c: 'amber' }); score += 30; }
    if (!reasons.length && !l.followUpDate && l.temperature !== 'Cold') { reasons.push({ k: 'nofollow', t: 'No follow-up scheduled', c: 'blue' }); score += 5; }
    return { lead: l, reasons, score };
  }).filter(x => x.reasons.length).sort((a, b) => b.score - a.score);
}

function attnDrawerHTML() {
  const list = attention();
  return drawerHead('Needs attention', `(${list.length})`, UI.drawer.back) + `<div class="drawer-body">${list.length ? list.map(attnRowHTML).join('') : '<div class="empty"><b>All clear</b>Nothing needs attention.</div>'}</div>`;
}

registerRoute({ id: 'dashboard', label: 'Dashboard', icon: 'home', build: buildDashboard, render: renderDashboard, ready: '#kpis' });
registerDrawer('attn', () => attnDrawerHTML());


// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'open-attn': () => openDrawer({ type: 'attn' }),
  'agenda-filter': el => { UI.agendaFilter = el.dataset.k; renderAgenda(); },
  'attn-filter': el => { UI.attnFilter = el.dataset.k; renderAttention(attention().filter(x => !(x.reasons.length === 1 && x.reasons[0].k === 'nofollow'))); },
  'toggle-upcoming': () => { UI.showAllUpcoming = !UI.showAllUpcoming; renderAgenda(); }
});
