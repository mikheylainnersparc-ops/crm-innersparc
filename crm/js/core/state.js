/* ==========================================================
   App state (S), UI state, loading data from the backend
   ========================================================== */
'use strict';

// Everything the screens show lives in S. The backend fills it through api.load().
// Collections are listed once here so a new feature only needs to add its key.
const COLLECTIONS = ['leads', 'unassigned', 'tasks', 'cases', 'posts', 'convos', 'pages', 'emails', 'replies', 'agents', 'agentsDir', 'admins', 'reports', 'recruits'];
const S = { me: { name: 'Agent', role: 'Agent' }, unassignedCount: 0, loaded: false };
COLLECTIONS.forEach(k => { S[k] = []; });
const UI = { route: 'dashboard', drawer: null, lastFocus: null, tip: 0, agendaFilter: 'all', attnFilter: 'all', showAllUpcoming: false };

const findLead = id => S.leads.find(l => l.id === id) || S.unassigned.find(l => l.id === id);
const isMine = l => S.leads.includes(l);

function hideBoot() { const b = document.getElementById('boot'); if (!b) return; b.classList.add('done'); setTimeout(() => b.remove(), 400); }
function showBootError(msg) {
  const b = document.getElementById('boot'); if (!b) return;
  b.classList.add('err'); document.getElementById('bootMsg').textContent = 'Could not load data: ' + msg;
  const r = document.getElementById('bootRetry'); r.hidden = false;
  r.onclick = () => { r.hidden = true; b.classList.remove('err'); document.getElementById('bootMsg').textContent = 'Loading your workspace…'; loadAll(true); };
}
async function loadAll(silent) {
  try {
    const d = await api.load();
    const first = !S.loaded;
    applyLookups(d.lookups);
    COLLECTIONS.forEach(k => { S[k] = d[k] || (k === 'tasks' && d.notes) || []; });
    Object.assign(S, { me: d.me || S.me, unassignedCount: d.unassignedCount ?? S.unassigned.length, loaded: true });
    renderChrome();
    if (first) buildPage();
    render();
    if (!silent) refreshDrawer();
    hideBoot();
  } catch (e) {
    if (!S.loaded) { showBootError(e.message); return; }
    toast('Could not load data: ' + e.message, { error: true });
  }
}

async function patchLead(lead, patch, logText, logType = 'System') {
  const before = structuredClone(lead);
  Object.assign(lead, patch);
  if (logText) {
    lead.lastActivityAt = new Date().toISOString();
    lead.awaitingReply = false;
    lead.activities = lead.activities || [];
    lead.activities.unshift({ id: uid('A'), type: logType, text: logText, at: lead.lastActivityAt });
  }
  render(); refreshDrawer();
  try { await api.saveLead(lead, logText ? lead.activities[0] : null); }
  catch (e) { Object.assign(lead, before); render(); refreshDrawer(); toast('Save failed: ' + e.message, { error: true }); }
}
