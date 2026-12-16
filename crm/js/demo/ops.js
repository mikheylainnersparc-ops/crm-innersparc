/* ==========================================================
   DEMO ONLY · fake backend: same operations as js/config.js, saved in the browser
   ========================================================== */
'use strict';

const upsert = (list, rec, front) => { const i = list.findIndex(x => x.id === rec.id); if (i >= 0) list[i] = rec; else front ? list.unshift(rec) : list.push(rec); return rec; };
const demoSave = (key, front = true) => ({ body }) => { const d = demoDb(); d[key] = d[key] || []; const r = upsert(d[key], body, front); store.write(d); return r; };
const demoDelete = key => ({ id }) => { const d = demoDb(); d[key] = (d[key] || []).filter(x => x.id !== id); store.write(d); return { id }; };

// The signed-in person's profile: name and role come from the account, the rest is editable and saved.
const demoMe = d => {
  const base = IS_ADMIN ? { name: SESSION.name || 'Bea Sarong', email: SESSION.email || 'admin@example.com', role: 'Admin', username: 'admin' } : { ...d.me, username: 'agent' };
  return { ...base, ...(d.profiles[base.role] || {}) };
};

Object.assign(DEMO_OPS, {
  saveProfile({ body }) {
    const d = demoDb(), role = IS_ADMIN ? 'Admin' : 'Agent', cur = d.profiles[role] || {};
    if (body.username && /[^A-Za-z0-9._-]/.test(body.username)) throw new Error('Username can use letters, numbers, dots, underscores and hyphens only.');
    d.profiles[role] = { ...cur, ...['email', 'username', 'avatar', 'cover'].reduce((o, k) => (k in body ? { ...o, [k]: body[k] } : o), {}) };
    store.write(d); return demoMe(d);
  },
  changePassword({ body }) { return demoChangePassword(IS_ADMIN ? 'Admin' : 'Agent', body.current, body.next); },
  loadConversations({ query }) {
    const d = demoDb(); let list = d.convos;
    if (query && query.page) list = list.filter(c => c.pageId === query.page);
    return { convos: list, pages: d.pages };
  },
  sendMessage({ id, body }) {
    const d = demoDb(), c = d.convos.find(x => x.id === id); if (!c) throw new Error('Conversation not found.');
    const m = { id: uid('M'), from: 'me', text: body.text, at: new Date().toISOString(), attachments: body.attachments || [] };
    c.messages.push(m); store.write(d); return m;
  },
  loadEmailReplies() { return demoDb().replies; },
  // Data Browser / Archive: every list in the demo database shown as a table.
  loadDataTables({ query }) {
    const d = demoDb(), days = Number(query && query.days) || 0;
    return Object.keys(d).filter(k => Array.isArray(d[k]) && d[k].length && typeof d[k][0] === 'object').map(name => {
      const rows = d[name], dc = ['createdAt', 'at', 'lastActivityAt', 'date'].find(c => c in rows[0]);
      const cut = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
      return { name, rows: rows.length, dated: !!dc, old: days && dc ? rows.filter(r => String(r[dc] || '') >= '2000' && String(r[dc]) < cut).length : null };
    });
  },
  loadData({ query }) {
    const d = demoDb(), q = query || {}, rows0 = d[q.table];
    if (!Array.isArray(rows0)) throw new Error('Unknown table.');
    const cols = [...new Set(rows0.flatMap(r => Object.keys(r)))].filter(c => !/pin|password|token/i.test(c) && typeof rows0[0][c] !== 'object');
    const days = Number(q.days) || 0, dc = ['createdAt', 'at', 'lastActivityAt', 'date'].find(c => cols.includes(c)), cut = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
    let rows = rows0;
    if (days) rows = dc ? rows.filter(r => String(r[dc] || '') >= '2000' && String(r[dc]) < cut) : [];
    const t = String(q.q || '').toLowerCase();
    if (t) rows = rows.filter(r => (q.col ? [q.col] : cols).some(c => String(r[c] ?? '').toLowerCase().includes(t)));
    const page = Number(q.page) || 0;
    return { table: q.table, columns: cols, page, pageSize: 50, total: rows.length, rows: rows.slice(page * 50, page * 50 + 50).map(r => Object.fromEntries(cols.map(c => [c, r[c]]))) };
  },
  // Database & Storage (demo): sample numbers, and a transfer that only pretends.
  loadStorage() { return { dbBytes: 44.37 * 1048576, quotaMB: 500, archive: { configured: true, sheetUrl: '' }, log: [], tables: [['GMerged_Leads', 13889, 15.1], ['Page_Message_Leads', 13400, 11.5], ['Leads', 1449, .88], ['Chat_Leads', 462, .14]].map(([name, rows, mb]) => ({ name, rows, bytes: mb * 1048576, archivable: name !== 'GMerged_Leads' })) }; },
  previewArchive() { return [['Chat_Leads', 462, 120], ['Leads', 1449, 800], ['Page_Message_Leads', 13400, 9000]].map(([name, rows, eligible]) => ({ name, rows, eligible })); },
  transferArchive() { return { moved: 0, remaining: 0 }; },
  loadSparky() { return typeof SPARKY !== 'undefined' ? SPARKY : []; },
  loadWorkspace() {
    const d = demoDb(), me = demoMe(d);
    return { me, leads: IS_ADMIN ? d.leads.concat(d.orgLeads) : d.leads, unassigned: d.unassigned, unassignedCount: d.unassignedCount, tasks: d.tasks, cases: d.cases, posts: d.posts, convos: d.convos, pages: d.pages, emails: d.emails, replies: d.replies, agents: d.agents, recruits: d.recruits.filter(r => IS_ADMIN || r.recruiter === d.me.name) };
  },
  loadAdminData() { const d = demoDb(); return { agentsDir: d.agentsDir, admins: d.admins, reports: d.reports }; },
  saveLead({ body: lead }) {
    const d = demoDb(), i = d.leads.findIndex(l => l.id === lead.id), k = d.orgLeads.findIndex(l => l.id === lead.id);
    if (i >= 0) d.leads[i] = lead; else if (k >= 0) d.orgLeads[k] = lead; else if (IS_ADMIN && lead.agent !== d.me.name) d.orgLeads.unshift(lead); else d.leads.unshift(lead);
    store.write(d); return lead;
  },
  addLead(p) { return DEMO_OPS.saveLead(p); },
  getLeadActivities() { return null; },       // the demo keeps activities inside each lead
  claimLead({ id }) {
    const d = demoDb(), i = d.unassigned.findIndex(l => l.id === id);
    if (i < 0) throw new Error('Lead was already claimed by someone else.');
    const [lead] = d.unassigned.splice(i, 1);
    lead.agent = d.me.name; lead.lastActivityAt = new Date().toISOString();
    lead.activities.unshift({ id: uid('A'), type: 'System', text: 'Claimed by ' + d.me.name, at: lead.lastActivityAt });
    d.leads.unshift(lead); d.unassignedCount = Math.max(0, d.unassignedCount - 1);
    store.write(d); return lead;
  },
  requestTransfer() { return { status: 'PENDING' }; },
  saveRecruit({ id, body, activity }) {
    const d = demoDb(), cur = d.recruits.find(r => r.id === id) || { activities: [] };
    const r = { ...cur, ...body, id, activities: activity ? [activity, ...cur.activities] : cur.activities, lastActivityAt: activity ? activity.at : cur.lastActivityAt };
    upsert(d.recruits, r, true); store.write(d); return r;
  },
  saveTask: demoSave('tasks', false), deleteTask: demoDelete('tasks'),
  saveCase: demoSave('cases'),
  savePost: demoSave('posts'), deletePost: demoDelete('posts'),
  saveConversation: demoSave('convos'),
  saveEmail: demoSave('emails'), deleteEmail: demoDelete('emails'),
  saveReport: demoSave('reports'),
  saveAgent: demoSave('agentsDir'), saveAdmin: demoSave('admins'), deleteAdmin: demoDelete('admins')
});
