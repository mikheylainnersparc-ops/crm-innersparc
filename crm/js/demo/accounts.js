/* ==========================================================
   DEMO ONLY · sign-in accounts and help requests (delete when you connect a real backend)
   ========================================================== */
'use strict';

// These accounts exist only in the browser for trying the app. Never put real passwords in front-end code.
const DEMO_ACCOUNTS = {
  Agent: { username: 'agent', password: 'agent123', name: 'Mikheyla Mago', email: 'mikheyla@example.com' },
  Admin: { username: 'admin', password: 'admin123', name: 'Bea Sarong', email: 'admin@example.com' }
};
// Password changes are kept in the browser so the demo login follows them.
const DEMO_PW_KEY = 'innersparc.demo.pw';
const demoPw = role => { try { return (JSON.parse(localStorage.getItem(DEMO_PW_KEY)) || {})[role]; } catch { return null; } };
const demoChangePassword = (role, current, next) => {
  if ((demoPw(role) || DEMO_ACCOUNTS[role].password) !== current) throw new Error('Your current password is not correct.');
  if (String(next).length < 6) throw new Error('Use at least 6 characters.');
  try { const all = JSON.parse(localStorage.getItem(DEMO_PW_KEY)) || {}; all[role] = next; localStorage.setItem(DEMO_PW_KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
  return { ok: true };
};

Object.assign(DEMO_OPS, {
  login({ body }) {
    const u = String(body.username).trim().toLowerCase();
    const role = Object.keys(DEMO_ACCOUNTS).find(r => DEMO_ACCOUNTS[r].username === u && (demoPw(r) || DEMO_ACCOUNTS[r].password) === body.password);
    if (!role) throw new Error('Invalid username or password.');
    const a = DEMO_ACCOUNTS[role];
    return { token: 'demo-token-' + role.toLowerCase(), user: { name: a.name, email: a.email, role } };
  },
  logout() { return null; },
  requestPasswordReset() { return { ok: true }; },
  sendSupportMessage() { return { ok: true }; }
});
