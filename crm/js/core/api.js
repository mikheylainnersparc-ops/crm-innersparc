/* ==========================================================
   API: one function per thing the app saves or loads
   ========================================================== */
'use strict';

// Screens only call these functions. Each maps to a backend operation named in js/config.js,
// so connecting a backend never means editing a screen.
const call = (op, params) => CRM_TRANSPORT.call(op, params);

const api = {
  // Loads everything the screens need. Admins also load the admin collections.
  async load() {
    const w = await call('loadWorkspace');
    // Ignore obviously mistyped budgets (over PHP 1 billion) so totals stay meaningful.
    const sane = l => (l && l.budget > 1e9 ? { ...l, budget: 0 } : l);
    ['leads', 'unassigned'].forEach(k => { if (Array.isArray(w[k])) w[k] = w[k].map(sane); });
    return IS_ADMIN ? { ...w, ...(await call('loadAdminData')) } : w;
  },
  // Leads
  saveLead: (lead, activity) => call('saveLead', { id: lead.id, body: lead, activity: activity || undefined }),
  addLead: lead => call('addLead', { body: lead }),
  activities: id => call('getLeadActivities', { id }),
  claimLead: id => call('claimLead', { id }),
  requestTransfer: (id, to, reason) => call('requestTransfer', { id, body: { to, reason } }),
  // Recruitment: creates the recruit when the id is new, otherwise changes only the fields sent
  saveRecruit: (id, fields, activity) => call('saveRecruit', { id, body: fields, activity: activity || undefined }),
  // Calendar and aftersales
  saveTask: t => call('saveTask', { id: t.id, body: t }),
  deleteTask: id => call('deleteTask', { id }),
  saveCase: c => call('saveCase', { id: c.id, body: c }),
  // Post, inbox, emails
  savePost: p => call('savePost', { id: p.id, body: p }),
  deletePost: id => call('deletePost', { id }),
  loadConvos: query => call('loadConversations', { query }),
  saveConvo: c => call('saveConversation', { id: c.id, body: c }),
  sendMessage: (c, msg) => call('sendMessage', { id: c.id, body: msg }),
  saveEmail: e => call('saveEmail', { id: e.id, body: e }),
  deleteEmail: id => call('deleteEmail', { id }),
  loadReplies: () => call('loadEmailReplies'),
  loadSparky: () => call('loadSparky'),
  loadStorage: () => call('loadStorage'),
  previewArchive: months => call('previewArchive', { query: { months } }),
  transferArchive: body => call('transferArchive', { body }),
  loadDataTables: days => call('loadDataTables', { query: days ? { days } : {} }),
  loadData: p => call('loadData', { query: Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '')) }),
  // Profile
  saveProfile: p => call('saveProfile', { body: p }),
  changePassword: (current, next) => call('changePassword', { body: { current, next } }),
  // Support (agents and admins)
  saveReport: r => call('saveReport', { id: r.id, body: r }),
  // Admin only
  saveDir: (key, rec) => call(key === 'admins' ? 'saveAdmin' : 'saveAgent', { id: rec.id, body: rec }),
  deleteDir: (key, id) => call('deleteAdmin', { id })
};
