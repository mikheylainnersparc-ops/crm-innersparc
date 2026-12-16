/* ==========================================================
   BACKEND SETTINGS: the only file you edit to connect a backend
   ----------------------------------------------------------
   1. Pick a mode.
        'demo'      sample data saved in the browser (no backend needed)
        'rest'      your own API over HTTPS (Node, PHP, Supabase, Firebase functions, ...)
        'appscript' Google Apps Script (google.script.run)
        'auto'      'appscript' when running inside Apps Script, otherwise 'demo'
   2. Fill in the matching section below.
   3. Remove the <script src="js/demo/..."> lines in index.html and login.html when you no longer want demo data.
   Request and response shapes for every operation are in API_CONTRACT.md.
   ========================================================== */
window.CRM_CONFIG = {
  mode: 'rest',   // 'demo' for sample data without a backend

  /* ---------- REST ---------- */
  rest: {
    baseUrl: 'https://vrghumdniniprisqrvan.supabase.co/functions/v1/crm-api',   // Supabase Edge Function (no trailing slash)
    headers: {},                               // extra headers, e.g. { 'X-Api-Key': '...' }
    timeoutMs: 20000
    // Every request sends:  Authorization: Bearer <token from login>
  },

  /* [method, path] for every operation. ":id" is replaced with the record id. */
  endpoints: {
    // Agent workspace
    loadWorkspace:      ['GET',    '/workspace'],
    saveLead:           ['PUT',    '/leads/:id'],
    addLead:            ['POST',   '/leads'],
    getLeadActivities:  ['GET',    '/leads/:id/activities'],
    claimLead:          ['POST',   '/leads/:id/claim'],
    requestTransfer:    ['POST',   '/leads/:id/transfer'],
    saveRecruit:        ['PUT',    '/recruits/:id'],              // create, or change only the fields sent
    saveTask:           ['PUT',    '/tasks/:id'],
    deleteTask:         ['DELETE', '/tasks/:id'],
    saveCase:           ['PUT',    '/aftersales/:id'],
    savePost:           ['PUT',    '/posts/:id'],
    deletePost:         ['DELETE', '/posts/:id'],
    loadConversations:  ['GET',    '/conversations'],            // query: { page, within24h }
    saveConversation:   ['PUT',    '/conversations/:id'],         // unread flag, profile link
    sendMessage:        ['POST',   '/conversations/:id/messages'],
    saveEmail:          ['PUT',    '/emails/:id'],               // send, draft or edit
    deleteEmail:        ['DELETE', '/emails/:id'],
    loadEmailReplies:   ['GET',    '/emails/replies'],
    loadDataTables:     ['GET',    '/admin/data/tables'],         // query: { days? }  (admin only, read-only)
    loadData:           ['GET',    '/admin/data'],                // query: { table, page, q, col, days? }
    loadStorage:        ['GET',    '/admin/storage'],             // database size + table breakdown (admin only)
    previewArchive:     ['GET',    '/admin/storage/preview'],     // query: { months }
    transferArchive:    ['POST',   '/admin/storage/transfer'],    // body: { table, months, confirm: 'TRANSFER' } -> { moved, remaining }
    loadSparky:         ['GET',    '/sparky'],                     // help answers for the Sparky chat
    saveReport:         ['PUT',    '/support-reports/:id'],
    // Profile (agents and admins)
    saveProfile:        ['PUT',    '/profile'],
    changePassword:     ['POST',   '/profile/password'],
    // Admin only
    loadAdminData:      ['GET',    '/admin/overview'],
    saveAgent:          ['PUT',    '/admin/agents/:id'],
    saveAdmin:          ['PUT',    '/admin/admins/:id'],
    deleteAdmin:        ['DELETE', '/admin/admins/:id'],
    // Sign in / help (also used by login.html)
    login:              ['POST',   '/auth/login'],
    logout:             ['POST',   '/auth/logout'],
    requestPasswordReset: ['POST', '/auth/forgot-password'],
    sendSupportMessage:   ['POST', '/support/messages']
  },

  /* ---------- Google Apps Script ---------- */
  appscript: {
    // Server function name for each operation. Defaults call fn(token, params).
    functions: {
      loadWorkspace: 'crm3GetWorkspace', saveLead: 'crm3SaveLead', addLead: 'crm3AddLead', getLeadActivities: 'crm3GetLeadActivities',
      saveTask: 'crm3CalendarSave', deleteTask: 'crm3CalendarDelete',
      login: 'loginWithPin'
      // Add the rest as you write them, e.g. claimLead: 'crm3ClaimLead'
    },
    // Custom arguments for functions that do not take (token, params):
    args: {
      login: p => [p.body.username, p.body.password]
    }
  },

  /* ---------- Sign in ---------- */
  auth: {
    // Turn the login response into { token, name, email, role: 'Agent' | 'Admin' }. The server decides the role.
    mapLoginResponse: r => {
      const d = (r && r.data) || r || {};
      const u = d.user || d;
      return { token: d.token || d.calendarToken || '', name: u.name || u.displayName || '', email: u.email || '', role: u.role };
    }
  }
};
