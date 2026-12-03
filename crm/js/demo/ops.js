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
  loadSparky() { return typeof SPARKY !== 'undefined' ? SPARKY : []; },
  loadWorkspace() {
    const d = demoDb(), me = demoMe(d);
    return { me, leads: IS_ADMIN ? d.leads.concat(d.orgLeads) : d.leads, unassigned: d.unassigned, unassignedCount: d.unassignedCount, tasks: d.tasks, cases: d.cases, posts: d.posts, convos: d.convos, pages: d.pages, emails: d.emails, replies: d.replies, agents: d.agents };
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
  saveTask: demoSave('tasks', false), deleteTask: demoDelete('tasks'),
  saveCase: demoSave('cases'),
  savePost: demoSave('posts'), deletePost: demoDelete('posts'),
  saveConversation: demoSave('convos'),
  saveEmail: demoSave('emails'), deleteEmail: demoDelete('emails'),
  saveReport: demoSave('reports'),
  saveAgent: demoSave('agentsDir'), saveAdmin: demoSave('admins'), deleteAdmin: demoDelete('admins')
});
