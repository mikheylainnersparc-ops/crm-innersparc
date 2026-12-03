/* ==========================================================
   AGENT · Aftersales (buyer cases from requirements to turnover)
   ========================================================== */
'use strict';

const AS_STEPS = ['Requirement Stage', 'Downpayment Stage', 'Housing Loan Application', 'Loan Take Out', 'House Inspection', 'House Turn Over'];

const AS_REQ = ['Initial documents: valid ID, payslip, marriage contract', 'Receipts of payment', 'Loan documents (bank or Pag-IBIG)', 'Loan document from bank or Pag-IBIG', 'Photo of house inspection with agent', 'Photo of house turnover with agent'];

const AS_STATUS = ['Pending', 'In Progress', 'Done', 'Blocked'];

const AF = { q: '', f: 'all' };

const caseDone = c => c.steps.filter(s => s.status === 'Done').length;

const caseCur = c => { const i = c.steps.findIndex(s => s.status !== 'Done'); return i < 0 ? 5 : i; };

const caseState = c => caseDone(c) === 6 ? 'complete' : c.steps.some(s => s.status === 'Blocked') ? 'blocked' : daysSince(c.updatedAt) >= 14 ? 'stalled' : 'active';

const STATE_BADGE = { complete: '<span class="badge green">Turned over</span>', blocked: '<span class="badge red">Blocked</span>', stalled: '<span class="badge amber">No update 14d+</span>', active: '<span class="badge blue">On track</span>' };

const newSteps = () => AS_STEPS.map((_, i) => ({ status: i === 0 ? 'In Progress' : 'Pending', notes: '', files: [], doneAt: '' }));

function filteredCases() {
  const q = AF.q.trim().toLowerCase();
  return S.cases.filter(c => (AF.f === 'all' || caseState(c) === AF.f) && (!q || (c.buyer + ' ' + c.project + ' ' + c.unit).toLowerCase().includes(q)))
    .sort((a, b) => (caseState(a) === 'complete') - (caseState(b) === 'complete') || b.updatedAt.localeCompare(a.updatedAt));
}

function buildAftersales() {
  $('#main').innerHTML = `<div class="page">
    ${pageHead('Aftersales', 'Follow each buyer from requirements to house turnover.', `<button class="btn primary" data-action="as-start">${ic('plus', 16)} Start case</button>`)}
    <section class="kpis" id="asKpis" aria-label="Aftersales summary"></section>
    <div class="card" style="margin-top:16px;padding:0">
      <div class="as-bar"><div class="search-box">${ic('search', 17)}<input class="input" id="asQ" type="search" placeholder="Search buyer, project or unit" value="${esc(AF.q)}" aria-label="Search cases"></div>
        <div class="seg" id="asSeg" role="group" aria-label="Filter cases"></div></div>
      <div id="asList"></div>
    </div></div>`;
  if (!S.loaded) $('#asList').innerHTML = `<div style="padding:16px"><span class="skel" style="height:90px"></span></div>`;
}

function renderAftersales() {
  const all = S.cases, cnt = k => all.filter(c => caseState(c) === k).length;
  const kpi = (label, v, sub, f) => `<button class="card kpi" data-action="as-filter" data-k="${f}"><div class="label">${label}</div><div class="value">${v}</div><div class="note">${sub}</div></button>`;
  $('#asKpis').innerHTML = kpi('Active cases', cnt('active') + cnt('stalled') + cnt('blocked'), 'Not yet turned over', 'all') + kpi('Blocked', cnt('blocked'), 'Waiting on documents or approval', 'blocked') +
    kpi('Needs an update', cnt('stalled'), 'No change in 14+ days', 'stalled') + kpi('Turned over', cnt('complete'), 'Completed cases', 'complete');
  $('#asSeg').innerHTML = [['all', 'All'], ['active', 'On track'], ['blocked', 'Blocked'], ['stalled', 'Needs update'], ['complete', 'Turned over']].map(([k, l]) => `<button data-action="as-filter" data-k="${k}" aria-pressed="${AF.f === k}">${l}</button>`).join('');
  const list = filteredCases();
  $('#asList').innerHTML = list.length ? list.map(caseRow).join('') : `<div class="empty"><span class="em-ic">${ic('check', 22)}</span><b>${all.length ? 'No cases match' : 'No aftersales cases yet'}</b>${all.length ? 'Try another filter.' : 'Start a case when a lead reaches Closed Sales.'}<br><button class="btn sm" data-action="as-start">${ic('plus', 14)} Start case</button></div>`;
}

const caseRow = c => {
  const cur = caseCur(c), st = caseState(c);
  return `<button class="as-row" data-action="open-case" data-id="${esc(c.id)}"><span class="avatar">${esc(initials(c.buyer))}</span>
    <div class="as-main"><b>${esc(c.buyer)}</b><small>${esc(c.project)}${c.unit ? ' · ' + esc(c.unit) : ''} · ${peso(c.tcp)}</small></div>
    <div class="as-prog" role="img" aria-label="${caseDone(c)} of 6 steps done"><div class="segs">${c.steps.map(s => `<i class="${s.status === 'Done' ? 'd' : s.status === 'Blocked' ? 'b' : s.status === 'In Progress' ? 'p' : ''}"></i>`).join('')}</div>
      <small>${st === 'complete' ? 'All steps complete' : `Step ${cur + 1} of 6 · ${esc(AS_STEPS[cur])}`}</small></div>
    <div class="as-state">${STATE_BADGE[st]}<small>Updated ${ago(c.updatedAt)}</small></div></button>`;
};

function caseDrawerHTML(c) {
  const st = caseState(c), cur = caseCur(c);
  return drawerHead(esc(c.buyer), STATE_BADGE[st]) + `<div class="drawer-body">
    <div class="as-sum"><div><small>Project</small><b>${esc(c.project)}</b></div><div><small>Unit</small><b>${esc(c.unit || '—')}</b></div><div><small>Contract price</small><b>${peso(c.tcp)}</b></div><div><small>Started</small><b>${fmtDate(c.startedAt.slice(0, 10))}</b></div></div>
    <div class="as-steps">${c.steps.map((s, i) => `<form class="as-step ${s.status.replace(' ', '')} ${i === cur && st !== 'complete' ? 'cur' : ''}" data-case="${esc(c.id)}" data-i="${i}">
      <div class="as-dot">${s.status === 'Done' ? ic('tick', 14) : i + 1}</div>
      <div class="as-body"><div class="as-t"><b>${esc(AS_STEPS[i])}</b><select class="select" name="status" aria-label="Status of ${esc(AS_STEPS[i])}">${opt(AS_STATUS, s.status)}</select></div>
        <p class="muted">Needed: ${esc(AS_REQ[i])}</p>
        ${s.files.length ? `<ul class="as-files">${s.files.map((f, k) => `<li>${ic('doc', 14)}<span>${esc(f.name)}</span><button type="button" class="icon-act" data-action="as-rmfile" data-case="${esc(c.id)}" data-i="${i}" data-k="${k}" aria-label="Remove ${esc(f.name)}">${ic('x', 14)}</button></li>`).join('')}</ul>` : ''}
        <textarea class="input" name="notes" rows="2" placeholder="Notes for this step" aria-label="Notes">${esc(s.notes)}</textarea>
        <div class="as-act"><label class="btn sm">${ic('plus', 14)} Attach file<input type="file" name="files" multiple hidden></label><button class="btn sm primary" type="submit">Save step</button>${s.doneAt ? `<small class="muted">Done ${fmtDate(s.doneAt.slice(0, 10))}</small>` : ''}</div></div></form>`).join('')}</div>
    <p class="muted" style="font-size:var(--fs-sm);margin-top:14px">Files are recorded by name here. Wire the upload to Google Drive when you connect the backend.</p></div>`;
}

async function saveCase(c, prev, msg) {
  c.updatedAt = new Date().toISOString(); render(); refreshDrawer();
  try { await api.saveCase(c); if (msg) toast(msg); }
  catch (e) { Object.assign(c, prev); render(); refreshDrawer(); toast('Could not save: ' + e.message, { error: true }); }
}

function saveStep(form) {
  const c = S.cases.find(x => x.id === form.dataset.case), i = +form.dataset.i; if (!c) return;
  const prev = structuredClone(c), s = c.steps[i], fd = new FormData(form), status = fd.get('status');
  s.notes = String(fd.get('notes') || '').trim();
  fd.getAll('files').forEach(f => { if (f && f.name) s.files.push({ name: f.name, size: f.size }); });
  const wasDone = s.status === 'Done'; s.status = status;
  if (status === 'Done' && !wasDone) {
    s.doneAt = new Date().toISOString();
    if (i < 5 && c.steps[i + 1].status === 'Pending') c.steps[i + 1].status = 'In Progress';
  }
  if (status !== 'Done') s.doneAt = '';
  const msg = status === 'Done' && !wasDone ? (i === 5 ? 'Case complete. House turned over.' : `${AS_STEPS[i]} done. Next: ${AS_STEPS[i + 1]}`) : 'Step saved';
  saveCase(c, prev, msg);
}

function startCaseModal() {
  const used = new Set(S.cases.map(c => c.leadId));
  const eligible = S.leads.filter(l => l.stage === 'Closed Sales' && !used.has(l.id));
  if (!eligible.length) { toast('No Closed Sales leads without a case yet.'); return; }
  openModal('Start aftersales case', `
    <div class="field"><label for="sc-lead">Closed sale *</label><select id="sc-lead" name="leadId">${eligible.map(l => `<option value="${esc(l.id)}">${esc(l.name)} · ${esc(l.project || '')}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="sc-unit">Unit / block and lot</label><input id="sc-unit" name="unit" maxlength="60" placeholder="e.g. Block 4 Lot 12"></div>
    <div class="field"><label for="sc-tcp">Contract price (₱)</label><input id="sc-tcp" name="tcp" type="number" min="0" value="${eligible[0].budget}"></div></div>`, 'Start case', form => {
    const v = Object.fromEntries(new FormData(form)), l = findLead(v.leadId); if (!l) return false;
    const c = { id: uid('AS'), leadId: l.id, buyer: l.name, phone: l.phone, project: l.project, unit: v.unit.trim(), tcp: +v.tcp || l.budget, agent: S.me.name, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), steps: newSteps() };
    S.cases.unshift(c); render(); openDrawer({ type: 'case', id: c.id });
    api.saveCase(c).then(() => toast('Case started')).catch(e => { S.cases = S.cases.filter(x => x !== c); render(); closeDrawer(); toast('Could not start case: ' + e.message, { error: true }); });
  });
}

registerRoute({ id: 'aftersales', label: 'Aftersales', icon: 'check', build: buildAftersales, render: renderAftersales, ready: '#asList' });
registerDrawer('case', d => { const c = S.cases.find(x => x.id === d.id); return c ? caseDrawerHTML(c) : null; });

document.addEventListener('submit', e => { if (e.target.classList && e.target.classList.contains('as-step')) { e.preventDefault(); saveStep(e.target); } });

document.addEventListener('input', e => { if (e.target.id === 'asQ') { AF.q = e.target.value; renderAftersales(); const i = $('#asQ'); i.focus(); i.setSelectionRange(AF.q.length, AF.q.length); } });

document.addEventListener('change', e => { if (e.target.type === 'file' && e.target.closest('.as-step')) toast(`${e.target.files.length} file(s) ready. Click Save step to attach.`); });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'as-start': () => startCaseModal(),
  'as-filter': el => { AF.f = el.dataset.k; if (UI.route !== 'aftersales') go('aftersales'); else renderAftersales(); },
  'open-case': el => openDrawer({ type: 'case', id: el.dataset.id }),
  'as-rmfile': el => { const c = S.cases.find(x => x.id === el.dataset.case); if (!c) return; const prev = structuredClone(c); c.steps[+el.dataset.i].files.splice(+el.dataset.k, 1); saveCase(c, prev, 'File removed'); }
});
