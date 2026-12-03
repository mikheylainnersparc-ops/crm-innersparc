/* ==========================================================
   AGENT + ADMIN · Reports
   Agents report on their own leads. Admins report on every agent's leads and get an Agent filter.
   Works only from S.leads, so it needs no backend operation of its own.
   ========================================================== */
'use strict';

const RP = { from: '', to: '', basis: 'created', temp: '', stage: '', status: '', source: '', agent: '', limit: 25 };
const RP_BASIS = { created: 'Lead creation date', contacted: 'Last contacted date', followup: 'Follow-up date' };
const RP_STATUSES = ['Ongoing', 'Won', 'Lost', 'Unknown'];
const RP_TEMP_COLOR = { Hot: 'var(--hot)', Warm: 'var(--warm)', Cold: 'var(--cold)', Unknown: 'var(--line-strong)' };

const rpStatus = l => l.stage === 'Closed Sales' ? 'Won' : l.stage === LOST ? 'Lost' : STAGES.includes(l.stage) ? 'Ongoing' : 'Unknown';
const rpTemp = l => TEMPS.includes(l.temperature) ? l.temperature : 'Unknown';
const rpDay = ts => (ts ? iso(ts) : '');
const rpDate = (l, basis = RP.basis) => basis === 'followup' ? l.followUpDate || '' : rpDay(basis === 'contacted' ? l.lastActivityAt : l.createdAt);
const pct = (n, t) => t ? Math.round(n / t * 100) : 0;

function rpDefaults() { const t = new Date(); RP.from = iso(new Date(t.getFullYear(), t.getMonth(), 1)); RP.to = todayISO(); }
rpDefaults();

const rpMatches = (l, skip = '') => {
  const d = rpDate(l);
  return (!RP.from || (d && d >= RP.from)) && (!RP.to || (d && d <= RP.to)) &&
    (skip === 'temp' || !RP.temp || rpTemp(l) === RP.temp) && (skip === 'stage' || !RP.stage || l.stage === RP.stage) &&
    (skip === 'status' || !RP.status || rpStatus(l) === RP.status) && (skip === 'source' || !RP.source || (l.source || 'Unspecified') === RP.source) &&
    (!RP.agent || l.agent === RP.agent);
};

function buildReports() {
  $('#main').innerHTML = `<div class="page">${pageHead('Reports', 'Lead totals, sources, stages, and outcomes by date range', `<button class="btn" data-action="rp-csv">${ic('inbox', 16)} Export CSV</button><button class="btn" data-action="rp-refresh">${ic('refresh', 15)} Refresh</button>`)}
    <section class="card rp-filters" id="rpFilters"></section><div id="rpBody"></div></div>`;
}

function renderReports() {
  const f = $('#rpFilters'); if (!f) return;
  const sources = [...new Set(S.leads.map(l => l.source || 'Unspecified'))].sort(), agents = [...new Set(S.leads.map(l => l.agent).filter(Boolean))].sort();
  const sel = (id, key, all, items) => `<div class="field"><label for="${id}">${all.label}</label><select id="${id}" data-rp="${key}"><option value="">${all.text}</option>${items.map(v => `<option ${v === RP[key] ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>`;
  // Re-draw the filter bar only when it is empty or its option lists changed, so typing in date boxes is not interrupted.
  const sig = sources.join('|') + '#' + agents.join('|');
  if (f.dataset.sig !== sig) {
    f.dataset.sig = sig;
    f.innerHTML = `<div class="rp-fgrid"><div class="field"><label for="rp-from">From</label><input id="rp-from" type="date" data-rp="from" value="${esc(RP.from)}"><small class="hint">Clear both dates for all dates.</small></div>
      <div class="field"><label for="rp-to">To</label><input id="rp-to" type="date" data-rp="to" value="${esc(RP.to)}"><small class="hint">Includes the full end date.</small></div>
      <div class="field"><label for="rp-basis">Date basis</label><select id="rp-basis" data-rp="basis">${Object.entries(RP_BASIS).map(([k, v]) => `<option value="${k}" ${k === RP.basis ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      ${sel('rp-temp', 'temp', { label: 'Temperature', text: 'All temperatures' }, TEMPS)}${sel('rp-stage', 'stage', { label: 'Stage', text: 'All stages' }, ALL_STAGES)}
      ${sel('rp-status', 'status', { label: 'Status', text: 'All statuses' }, RP_STATUSES)}${sel('rp-source', 'source', { label: 'Source', text: 'All sources' }, sources)}
      ${IS_ADMIN ? sel('rp-agent', 'agent', { label: 'Agent', text: 'All agents' }, agents) : ''}</div>`;
  } else $$('[data-rp]', f).forEach(el => { if (el !== document.activeElement) el.value = RP[el.dataset.rp]; });

  const list = S.leads.filter(l => rpMatches(l)).sort((a, b) => rpDate(b).localeCompare(rpDate(a)));
  const total = list.length, by = (fn, order) => { const m = new Map((order || []).map(k => [k, 0])); list.forEach(l => m.set(fn(l), (m.get(fn(l)) || 0) + 1)); return [...m.entries()]; };
  // Chart counts ignore their own filter so the other bars stay visible when one is selected.
  const bySkip = (fn, order, skip) => { const m = new Map((order || []).map(k => [k, 0])); S.leads.filter(l => rpMatches(l, skip)).forEach(l => m.set(fn(l), (m.get(fn(l)) || 0) + 1)); return [...m.entries()]; };
  const st = by(rpStatus, RP_STATUSES), stN = k => (st.find(x => x[0] === k) || [0, 0])[1];
  const temps = bySkip(rpTemp, ['Hot', 'Warm', 'Cold', 'Unknown'], 'temp'), tTotal = temps.reduce((s, x) => s + x[1], 0);
  const stages = bySkip(l => STAGES.concat(LOST).includes(l.stage) ? l.stage : 'Unknown', ALL_STAGES.concat('Unknown'), 'stage'), sTotal = stages.reduce((s, x) => s + x[1], 0);
  const srcs = bySkip(l => l.source || 'Unspecified', [], 'source').sort((a, b) => b[1] - a[1]), srcTotal = srcs.reduce((s, x) => s + x[1], 0);

  const range = RP.from || RP.to ? `${RP.from || '…'} → ${RP.to || '…'}` : 'All dates';
  const k = (label, v, color) => `<div class="card kpi rp-kpi"><div class="label">${label}<i style="background:${color}"></i></div><div class="value">${v}</div></div>`;
  let acc = 0; const stops = tTotal ? temps.filter(x => x[1]).map(([n, c]) => { const a = acc / tTotal * 360; acc += c; return `${RP_TEMP_COLOR[n]} ${a}deg ${acc / tTotal * 360}deg`; }).join(',') : 'var(--line) 0 360deg';
  const row = (key, label, n, tot, color) => `<button class="rp-row ${RP[key] === label ? 'on' : ''}" data-action="rp-set" data-k="${key}" data-v="${esc(label)}" aria-pressed="${RP[key] === label}"><span class="rp-row-top"><span>${color ? `<i class="rp-dot" style="background:${color}"></i>` : ''}${esc(label)}</span><span><b>${n}</b> <small>${pct(n, tot)}%</small></span></span></button>`;

  $('#rpBody').innerHTML = `
    <p class="rp-sum"><b>${IS_ADMIN ? 'All agents’ leads · Admin view' : 'Your assigned leads · Agent view'}</b> · ${plural(total, 'matching lead')} · ${esc(range)}</p>
    <p class="muted sm">Stages and statuses reflect the lead's current state, not its historical state in the selected date range. Ongoing includes ${STAGES.filter(s => s !== 'Closed Sales').join(', ')}; Won means Closed Sales; Lost means ${esc(LOST)}.</p>
    <div class="rp-kpis">${k('Total leads', total, 'var(--navy)')}${k('Ongoing', stN('Ongoing'), 'var(--blue)')}${k('Won', stN('Won'), 'var(--green)')}${k('Lost', stN('Lost'), 'var(--red)')}</div>
    <section class="card rp-trio">
      <div class="rp-col"><h3>Temperature mix</h3><p class="muted sm">Share of matching leads · select a temperature to filter</p><div class="rp-pie" style="background:conic-gradient(${stops})" role="img" aria-label="Temperature mix"></div>
        ${temps.map(([n, c]) => row('temp', n, c, tTotal, RP_TEMP_COLOR[n])).join('')}</div>
      <div class="rp-col"><h3>Stage distribution</h3><p class="muted sm">Current stage of matching leads · click a bar to filter</p>
        ${stages.filter(([n, c]) => n !== 'Unknown' || c).map(([n, c]) => `<button class="rp-bar ${RP.stage === n ? 'on' : ''}" data-action="rp-set" data-k="stage" data-v="${esc(n)}" aria-pressed="${RP.stage === n}"><span class="rp-row-top"><span>${esc(n)}</span><span><b>${c}</b> <small>${pct(c, sTotal)}%</small></span></span><span class="rp-track"><i style="width:${pct(c, sTotal)}%;background:${STAGE_COLOR[n] || 'var(--muted)'}"></i></span></button>`).join('')}</div>
      <div class="rp-col"><h3>Lead sources</h3><p class="muted sm">Where matching leads come from</p>
        ${srcs.length ? srcs.map(([n, c]) => `<button class="rp-bar slim ${RP.source === n ? 'on' : ''}" data-action="rp-set" data-k="source" data-v="${esc(n)}" aria-pressed="${RP.source === n}"><span class="rp-row-top"><span>${esc(n)}</span><span><b>${c}</b> <small>${pct(c, srcTotal)}%</small></span></span><span class="rp-track"><i style="width:${pct(c, srcTotal)}%"></i><u style="left:${pct(c, srcTotal)}%"></u></span></button>`).join('') : '<p class="muted">No leads in this range.</p>'}</div>
    </section>
    ${IS_ADMIN ? agentCard() : ''}
    <section class="card rp-out"><h3>Outcomes at a glance</h3><div class="rp-out-body"><p class="muted sm">Current status of matching leads</p>
      <div class="rp-stack" role="img" aria-label="Outcome split">${[['Ongoing', 'var(--blue)'], ['Won', 'var(--green)'], ['Lost', 'var(--red)'], ['Unknown', 'var(--line-strong)']].map(([n, c]) => `<i style="width:${pct(stN(n), total)}%;background:${c}"></i>`).join('')}</div>
      <div class="rp-out-grid">${[['Ongoing', 'var(--blue)'], ['Won', 'var(--green)'], ['Lost', 'var(--red)'], ['Unknown', 'var(--line-strong)']].map(([n, c]) => `<div style="--c:${c}"><span>${n}</span><b>${stN(n)}</b><small>${pct(stN(n), total)}% of leads</small></div>`).join('')}</div></div></section>
    <section class="card table-card">${list.length ? `<div class="table-scroll"><table class="tbl rp-tbl"><thead><tr><th>Lead</th><th>Agent</th><th>Temperature</th><th>Stage</th><th>Status</th><th>Source</th><th>Project</th><th>Created</th><th>Last contacted</th><th class="nosort">Actions</th></tr></thead><tbody>
      ${list.slice(0, RP.limit).map(l => `<tr data-id="${esc(l.id)}"><td><b>${esc(l.name)}</b></td><td>${esc(l.agent || 'Unassigned')}</td><td>${badgeTemp(rpTemp(l))}</td><td>${badgeStage(l.stage)}</td><td>${rpBadge(rpStatus(l))}</td><td>${esc(l.source || '—')}</td><td>${esc(l.project || '—')}</td><td>${esc(rpDay(l.createdAt))}</td><td>${esc(rpDay(l.lastActivityAt))}</td>
        <td class="acts"><button class="icon-btn" data-action="open-lead" data-id="${esc(l.id)}" aria-label="View ${esc(l.name)}" data-tip="View lead" data-ic="eye" data-s="16"></button>
        <button class="icon-btn" data-action="${IS_ADMIN ? 'assign' : 'transfer'}" data-id="${esc(l.id)}" aria-label="${IS_ADMIN ? 'Reassign' : 'Transfer'} ${esc(l.name)}" data-tip="${IS_ADMIN ? 'Reassign lead' : 'Transfer lead'}" data-ic="swap" data-s="16"></button></td></tr>`).join('')}</tbody></table></div>
      ${list.length > RP.limit ? `<div class="rp-more"><button class="btn sm" data-action="rp-more">Show ${Math.min(25, list.length - RP.limit)} more <small>(${list.length - RP.limit} left)</small></button></div>` : ''}`
      : `<div class="empty"><span class="em-ic">${ic('chart', 22)}</span><b>No leads match</b>Try widening the dates or clearing a filter.<br><button class="btn sm" style="margin-top:10px" data-action="rp-clear">Clear filters</button></div>`}</section>`;
  hydrateIcons($('#rpBody'));
}

const rpBadge = s => `<span class="badge ${{ Won: 'green', Lost: 'red', Ongoing: 'blue' }[s] || ''}">${s}</span>`;

// Admin only: how each agent's leads break down in the selected range.
function agentCard() {
  const m = {}; S.leads.filter(l => rpMatches(l)).forEach(l => { const a = l.agent || 'Unassigned', r = m[a] = m[a] || { n: 0, won: 0, lost: 0, open: 0 }; r.n++; const s = rpStatus(l); if (s === 'Won') r.won++; else if (s === 'Lost') r.lost++; else r.open++; });
  const rows = Object.entries(m).sort((a, b) => b[1].n - a[1].n);
  return `<section class="card pad"><h3>Leads by agent</h3><p class="muted sm">Click an agent to filter the report</p>${rows.length ? `<div class="table-scroll"><table class="tbl"><thead><tr><th>Agent</th><th class="num">Leads</th><th class="num">Ongoing</th><th class="num">Won</th><th class="num">Lost</th><th class="num">Win rate</th></tr></thead><tbody>
    ${rows.map(([a, r]) => `<tr data-action="rp-set" data-k="agent" data-v="${esc(a)}" class="${RP.agent === a ? 'on' : ''}"><td><b>${esc(a)}</b></td><td class="num">${r.n}</td><td class="num">${r.open}</td><td class="num">${r.won}</td><td class="num">${r.lost}</td><td class="num">${pct(r.won, r.won + r.lost)}%</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No leads in this range.</p>'}</section>`;
}

function exportCSV() {
  const list = S.leads.filter(l => rpMatches(l));
  const rows = [['Lead', 'Agent', 'Temperature', 'Stage', 'Status', 'Source', 'Project', 'Budget', 'Created', 'Last contacted', 'Follow-up'], ...list.map(l => [l.name, l.agent, rpTemp(l), l.stage, rpStatus(l), l.source, l.project, l.budget, rpDay(l.createdAt), rpDay(l.lastActivityAt), l.followUpDate])];
  const csv = rows.map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `leads-${todayISO()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Report downloaded (${plural(list.length, 'lead')})`);
}

registerRoute({ id: 'reports', label: 'Reports', icon: 'chart', build: buildReports, render: renderReports, ready: '#rpBody', onEnter: () => { RP.limit = 25; } });

document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.rp; if (!k) return; RP[k] = e.target.value; RP.limit = 25; renderReports(); });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'rp-set': el => { const k = el.dataset.k; RP[k] = RP[k] === el.dataset.v ? '' : el.dataset.v; RP.limit = 25; renderReports(); },
  'rp-clear': () => { Object.assign(RP, { temp: '', stage: '', status: '', source: '', agent: '', basis: 'created', limit: 25 }); rpDefaults(); $('#rpFilters').dataset.sig = ''; renderReports(); },
  'rp-more': () => { RP.limit += 25; renderReports(); },
  'rp-refresh': async () => { await loadAll(true); toast('Report refreshed'); },
  'rp-csv': () => exportCSV()
});
