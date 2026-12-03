/**
 * AgentWorkspaceApi.gs  ·  EXAMPLE Apps Script backend for the Inner Sparc CRM front end.
 * Every function receives (token, params). params = { id, body, activity, query }; see API_CONTRACT.md.
 * Operations not written yet can be added the same way, then listed in js/config.js > appscript.functions.
 * Add this file to the same Apps Script project as Code.gs. Every function
 * here is new and uniquely prefixed `crm3`, so nothing in Code.gs is changed.
 *
 * Security: every call starts with crm3User_(token), which reuses the existing
 * postSession_(token) from Code.gs. Agents only ever read or write their own
 * leads (through the existing, already-guarded functions) and their own events.
 *
 * ASSUMPTIONS TO CHECK (the supplied Code.gs does not contain these definitions):
 *  1. postSession_(token) returns { email, admin }  (used the same way in Code.gs).
 *  2. Lead objects from getLeadsPageDataForRole_ use the property names in
 *     CRM3_LEAD_MAP below. Edit the map if your sheet headers differ.
 *  3. Calendar events are stored in a NEW sheet "CRM3_Events" that this file
 *     creates on first use, so it cannot clash with Agent_Calendar_Notes.
 */

var CRM3_EVENTS_SHEET = 'CRM3_Events';
var CRM3_EVENT_HEADERS = ['id', 'agentEmail', 'type', 'leadId', 'title', 'date', 'time', 'priority', 'done', 'updatedAt'];

// front-end field  ->  server lead property. Change the right-hand side if needed.
var CRM3_LEAD_MAP = {
  id: 'id', name: 'name', email: 'email', phone: 'phone',
  temperature: 'temperature', stage: 'stage', budget: 'budget', source: 'source',
  project: 'project', agent: 'agent', createdAt: 'createdAt',
  followUpDate: 'followUpDate', notes: 'notes'
};

function crm3User_(token) {
  var user = postSession_(token);                       // throws when the session is invalid
  if (!user || (!user.admin && !isAgent_(user.email))) throw new Error('Not authorized.');
  return user;
}

function crm3Wrap_(fn) {
  try { return { ok: true, data: fn() }; }
  catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

function crm3ToLead_(s) {
  var l = {};
  Object.keys(CRM3_LEAD_MAP).forEach(function (k) { l[k] = s[CRM3_LEAD_MAP[k]]; });
  l.budget = Number(String(l.budget || 0).replace(/[^0-9.]/g, '')) || 0;
  l.followUpDate = crm3Day_(l.followUpDate);
  l.createdAt = l.createdAt ? new Date(l.createdAt).toISOString() : '';
  l.lastActivityAt = s.lastActivityAt || s.updatedAt || l.createdAt;
  l.awaitingReply = !!s.awaitingReply;
  l.activities = [];
  return l;
}

function crm3FromLead_(l) {
  var d = {};
  Object.keys(CRM3_LEAD_MAP).forEach(function (k) {
    if (l[k] !== undefined && k !== 'id' && k !== 'agent' && k !== 'createdAt') d[CRM3_LEAD_MAP[k]] = l[k];
  });
  return d;
}

function crm3Day_(v) {
  if (!v) return '';
  var d = (v instanceof Date) ? v : new Date(v);
  return isNaN(d) ? '' : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/* ---------- workspace ---------- */
function crm3GetWorkspace(token, p) {
  return crm3Wrap_(function () {
    var user = crm3User_(token);
    var page = getLeadsPageDataForRole_(user.email, user.admin);
    if (!page.ok) throw new Error(page.error);
    var name = user.admin ? 'Admin' : resolveDisplayName_(user.email);
    return {
      me: { name: name, email: user.email, role: user.admin ? 'Admin' : 'Agent' },
      leads: page.data.leads.map(crm3ToLead_),          // already limited to the caller's own leads
      unassigned: [],                                    // pool listing: see getUnassignedLeadsForSession
      unassignedCount: page.data.unassignedCount,
      tasks: crm3ListEvents_(user.email),
      agents: (page.data.agents || [])
    };
  });
}

/* ---------- leads (delegates to the existing guarded functions) ---------- */
function crm3SaveLead(token, p) {
  return crm3Wrap_(function () {
    var lead = p.body, activity = p.activity;
    var user = crm3User_(token);
    var res = updateLead(user.email, lead.id, crm3FromLead_(lead), undefined);
    if (!res.ok) throw new Error(res.error || 'Could not save the lead.');
    if (activity && activity.text) addLeadActivity(user.email, lead.id, activity.type, activity.text);
    return lead;
  });
}

function crm3AddLead(token, p) {
  return crm3Wrap_(function () {
    var lead = p.body;
    var user = crm3User_(token);
    var res = addLeadForSession(token, crm3FromLead_(lead));
    if (!res.ok) throw new Error(res.error || 'Could not add the lead.');
    return { id: (res.data && res.data.id) || lead.id };
  });
}

function crm3GetLeadActivities(token, p) {
  return crm3Wrap_(function () {
    var leadId = p.id;
    var user = crm3User_(token);
    var page = getLeadsPageDataForRole_(user.email, user.admin);
    var own = page.ok && page.data.leads.some(function (l) { return String(l.id) === String(leadId); });
    if (!own && !user.admin) throw new Error('Not authorized.');
    var r = getLeadActivities(user.email, leadId);
    if (!r.ok) throw new Error(r.error);
    return r.data.map(function (a) { return { id: a.id || a.activityId, type: a.type, text: a.description, at: a.createdAt }; });
  });
}

/* ---------- calendar events ---------- */
function crm3EventsSheet_() {
  var ss = getSpreadsheet(), sh = ss.getSheetByName(CRM3_EVENTS_SHEET);
  if (!sh) { sh = ss.insertSheet(CRM3_EVENTS_SHEET); sh.appendRow(CRM3_EVENT_HEADERS); sh.setFrozenRows(1); }
  return sh;
}

function crm3ListEvents_(email) {
  var sh = crm3EventsSheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  var me = String(email).toLowerCase();
  return sh.getRange(2, 1, last - 1, CRM3_EVENT_HEADERS.length).getValues()
    .filter(function (r) { return String(r[1]).toLowerCase() === me; })
    .map(function (r) {
      return { id: r[0], type: r[2], leadId: r[3], title: r[4], date: crm3Day_(r[5]),
               time: r[6] instanceof Date ? Utilities.formatDate(r[6], Session.getScriptTimeZone(), 'HH:mm') : String(r[6] || ''),
               priority: r[7] || 'Normal', done: r[8] === true || String(r[8]).toUpperCase() === 'TRUE' };
    });
}

function crm3FindEventRow_(sh, id, email) {
  var last = sh.getLastRow(); if (last < 2) return 0;
  var rows = sh.getRange(2, 1, last - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id)) {
      if (String(rows[i][1]).toLowerCase() !== String(email).toLowerCase()) throw new Error('Not authorized.');
      return i + 2;
    }
  }
  return 0;
}

function crm3CalendarSave(token, p) {
  return crm3Wrap_(function () {
    var t = p.body;
    var user = crm3User_(token);
    if (!t || !String(t.title || '').trim()) throw new Error('Title is required.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ''))) throw new Error('Invalid date.');
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      var sh = crm3EventsSheet_(), row = t.id ? crm3FindEventRow_(sh, t.id, user.email) : 0;
      var id = row ? t.id : 'EV-' + Utilities.getUuid().slice(0, 8);
      var vals = [id, user.email, String(t.type || 'Task'), String(t.leadId || ''), String(t.title).trim().slice(0, 140),
                  t.date, String(t.time || ''), String(t.priority || 'Normal'), !!t.done, new Date().toISOString()];
      if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]); else sh.appendRow(vals);
      return { id: id };
    } finally { lock.releaseLock(); }
  });
}

function crm3CalendarDelete(token, p) {
  return crm3Wrap_(function () {
    var id = p.id;
    var user = crm3User_(token);
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      var sh = crm3EventsSheet_(), row = crm3FindEventRow_(sh, id, user.email);
      if (row) sh.deleteRow(row);
      return { id: id };
    } finally { lock.releaseLock(); }
  });
}
