/* ==========================================================
   Transport: sends every backend request (demo, REST or Apps Script) through one function
   ========================================================== */
'use strict';

// Use:  CRM_TRANSPORT.call('saveLead', { id: 'L1', body: lead })
// Nothing else in the app knows which backend is used. Settings live in js/config.js.
const DEMO_OPS = {};   // demo handlers register here (js/demo/*)

const CRM_TRANSPORT = (() => {
  const cfg = () => window.CRM_CONFIG;
  const inAppsScript = () => typeof google !== 'undefined' && google.script && google.script.run;
  const mode = () => cfg().mode === 'auto' ? (inAppsScript() ? 'appscript' : 'demo') : cfg().mode;

  // Accepts { ok:false, error } or { ok:true, data } or plain data.
  const unwrap = r => {
    if (r && r.ok === false) throw new Error(r.error || r.message || 'Request failed');
    return r && r.ok === true && 'data' in r ? r.data : r;
  };
  const token = () => (typeof CRM_AUTH !== 'undefined' ? CRM_AUTH.token() : '');

  async function rest(op, p) {
    const ep = cfg().endpoints[op];
    if (!ep) throw new Error(`"${op}" has no REST endpoint in js/config.js`);
    const [method, path] = ep, r = cfg().rest, url = new URL(r.baseUrl.replace(/\/$/, '') + path.replace(':id', encodeURIComponent(p.id ?? '')), location.href);
    const init = { method, headers: { Accept: 'application/json', ...(r.headers || {}) } };
    if (token()) init.headers.Authorization = 'Bearer ' + token();
    if (method === 'GET') Object.entries(p.query || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    else if (p.body !== undefined || p.activity !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(p.activity !== undefined ? { ...p.body, activity: p.activity } : p.body); }
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), r.timeoutMs || 20000);
    try {
      const res = await fetch(url, { ...init, signal: ctl.signal });
      const text = await res.text(); let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
      if (!res.ok) { if (res.status === 401 && op !== 'login' && typeof CRM_AUTH !== 'undefined') CRM_AUTH.expire(); throw new Error((json && (json.error || json.message)) || `Request failed (${res.status})`); }
      return unwrap(json);
    } catch (e) { throw e.name === 'AbortError' ? new Error('The server took too long to respond.') : e; }
    finally { clearTimeout(t); }
  }

  function appscript(op, p) {
    const a = cfg().appscript, fn = a.functions[op];
    if (!fn) return Promise.reject(new Error(`"${op}" is not connected to an Apps Script function yet (js/config.js).`));
    const args = a.args && a.args[op] ? a.args[op](p) : [token(), p];
    return new Promise((res, rej) => google.script.run.withSuccessHandler(r => { try { res(unwrap(r)); } catch (e) { rej(e); } }).withFailureHandler(e => rej(new Error(e && e.message || e)))[fn](...args)).then(v => v);
  }

  async function demo(op, p) {
    const h = DEMO_OPS[op];
    if (!h) throw new Error(`The demo has no "${op}" handler.`);
    await new Promise(r => setTimeout(r, 280));
    return structuredClone(await h(p));
  }

  return { mode, call: (op, params = {}) => ({ demo, rest, appscript }[mode()])(op, params) };
})();
