/* ==========================================================
   Sign in / sign out / session (shared by login.html and index.html)
   ========================================================== */
'use strict';

const CRM_AUTH = {
  KEY: 'innersparc.session',
  get() { try { return JSON.parse(sessionStorage.getItem(this.KEY) || 'null'); } catch { return null; } },
  token() { const s = this.get(); return (s && s.token) || window.CRM_TOKEN || ''; },
  set(s) { try { sessionStorage.setItem(this.KEY, JSON.stringify(s)); } catch { /* storage blocked */ } },
  clear() { try { sessionStorage.removeItem(this.KEY); } catch { /* ignore */ } },
  // Signs in through the backend. Throws a readable Error when the credentials are wrong.
  async signIn(username, password) {
    const r = await CRM_TRANSPORT.call('login', { body: { username, password } });
    const m = window.CRM_CONFIG.auth.mapLoginResponse(r);
    if (!m || !m.role) throw new Error('Sign in failed. Please try again.');   // the server decides Agent or Admin
    const session = { ...m, at: Date.now() };
    this.set(session);
    return session;
  },
  signOut() { CRM_TRANSPORT.call('logout').catch(() => {}); this.clear(); location.href = 'login.html'; },
  // The server said the token is no longer valid.
  expire() { this.clear(); location.replace('login.html?expired=1'); },
  // Call at the top of index.html. Sends signed-out visitors to the login page.
  require() { if (!this.get()) location.replace('login.html'); }
};
