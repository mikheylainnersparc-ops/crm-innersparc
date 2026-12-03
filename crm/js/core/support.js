/* ==========================================================
   Help for everyone: Sparky helper, keyboard shortcuts, "Report a problem"
   ========================================================== */
'use strict';

/* ---------- Sparky: a help chat that answers from your knowledge base (Sparky Knowledge table) ---------- */
const SP = { msgs: [], kb: null, loading: false };
const SP_STOP = new Set('a an the is are do does did i me my we you your to of in on for and or how what why when can it this that with be at as from by if so there their about'.split(' '));
const SP_SYN = { create: 'add', new: 'add', make: 'add', remove: 'delete', erase: 'delete', change: 'edit', update: 'edit', modify: 'edit', password: 'pin', login: 'sign', log: 'sign', signin: 'sign', leads: 'lead', tasks: 'task', emails: 'email', agents: 'agent', stages: 'stage', commission: 'commission', followup: 'follow', 'follow-up': 'follow', reminders: 'reminder' };
const spWords = t => String(t || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(w => w && !SP_STOP.has(w)).map(w => SP_SYN[w] || (w.length > 3 ? w.replace(/s$/, '') : w));
async function spLoad() {
  if (SP.kb || SP.loading) return;
  SP.loading = true;
  let rows = [];
  try { const r = await api.loadSparky(); rows = (Array.isArray(r) ? r : (r && r.items) || []); } catch { /* fall back to the built-in answers */ }
  const seen = new Set();
  SP.kb = [...rows, ...SPARKY].filter(x => x && x.q && x.a && !seen.has(x.q.toLowerCase()) && seen.add(x.q.toLowerCase()))
    .map(x => ({ q: x.q, a: x.a, cat: x.cat || '', words: new Set(spWords(x.q + ' ' + x.q + ' ' + (x.cat || ''))), body: new Set(spWords(x.a)) }));
  SP.loading = false;
}
function spAnswer(text) {
  const w = [...new Set(spWords(text))];
  if (!w.length) return { none: true };
  const scored = SP.kb.map(k => { let sc = 0; w.forEach(x => { if (k.words.has(x)) sc += 3; else if (k.body.has(x)) sc += 1; }); return { k, sc: sc / Math.sqrt(k.words.size + 2) }; }).filter(x => x.sc > 0.5).sort((a, b) => b.sc - a.sc);
  return scored.length ? { best: scored[0].k, more: scored.slice(1, 4).filter(x => x.sc >= scored[0].sc * 0.5).map(x => x.k) } : { none: true };
}
function spSay(from, text, extra) { SP.msgs.push({ from, text, ...extra }); renderSparky(); }
async function spAsk(text) {
  text = text.trim(); if (!text) return;
  SP.msgs.push({ from: 'me', text }); renderSparky(true);
  await spLoad();
  setTimeout(() => {
    const r = spAnswer(text);
    if (r.best) spSay('bot', r.best.a, { title: r.best.q, more: r.more.map(x => x.q) });
    else spSay('bot', 'I could not find an answer to that in the help topics. Try different words, pick one of the suggestions, or send a report so your admin can help.', { actions: true });
  }, 350);
}
function renderSparky(keepScroll) {
  const el = $('#sparky'), top = SP.kb ? SP.kb.slice(0, 4).map(x => x.q) : [];
  const typing = SP.msgs.length && SP.msgs[SP.msgs.length - 1].from === 'me';
  el.innerHTML = `<header><div><b>Sparky</b><small>Your CRM helper</small></div><button class="icon-btn" style="width:30px;height:30px;background:rgba(255,255,255,.14);color:#fff" data-action="toggle-sparky" aria-label="Close help" data-ic="x" data-s="16"></button></header>
    <div class="sp-chat" id="spChat" role="log" aria-live="polite">
      <div class="sp-msg bot"><p>Hi ${esc((S.me && S.me.name || '').split(' ')[0] || 'there')}! I am Sparky. Ask me anything about using the CRM.</p></div>
      ${SP.msgs.length ? '' : `<div class="sp-chips">${(top.length ? top : SPARKY.map(x => x.q).slice(0, 4)).map(q => `<button type="button" data-sp-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>`}
      ${SP.msgs.map(m => m.from === 'me' ? `<div class="sp-msg me"><p>${esc(m.text)}</p></div>` : `<div class="sp-msg bot">${m.title ? `<b>${esc(m.title)}</b>` : ''}<p>${esc(m.text)}</p>${m.more && m.more.length ? `<div class="sp-chips"><small>Related</small>${m.more.map(q => `<button type="button" data-sp-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}${m.actions ? '<div class="sp-chips"><button type="button" data-action="sp-report">Report a problem</button></div>' : ''}</div>`).join('')}
      ${typing ? '<div class="sp-msg bot"><p class="sp-dots"><i></i><i></i><i></i></p></div>' : ''}
    </div>
    <form class="sp-form" id="spForm" autocomplete="off"><input class="input" id="spInput" placeholder="Type your question…" aria-label="Ask Sparky" maxlength="200"><button class="btn primary" type="submit" aria-label="Send">Send</button></form>`;
  hydrateIcons(el);
  const c = $('#spChat'); if (c) c.scrollTop = c.scrollHeight;
  if (keepScroll) { const i = $('#spInput'); if (i) i.focus(); }
}

function toggleSparky(force) { const s = $('#sparky'), show = force ?? s.hidden; s.hidden = !show; if (show) { renderSparky(); spLoad().then(() => { if (!SP.msgs.length && !s.hidden) renderSparky(); $('#spInput') && $('#spInput').focus(); }); } }

function reportModal() {
  const ws = ROUTES.find(r => r.id === UI.route).label;
  openModal('Report a problem', `<div class="grid2"><div class="field"><label for="rp-ws">Where did it happen?</label><select id="rp-ws" name="workspace">${opt(ROUTES.filter(r => !r.admin).map(r => r.label), ws)}</select></div>
    <div class="field"><label for="rp-pri">Priority</label><select id="rp-pri" name="priority">${opt(['Low', 'Medium', 'High'], 'Medium')}</select></div></div>
    <div class="field"><label for="rp-is">What kind of problem?</label><select id="rp-is" name="issue">${opt(['Layout or display issue', 'Schedule not working', 'Cannot sign in', 'Data looks wrong', 'Something else'], 'Something else')}</select></div>
    <div class="field"><label for="rp">What went wrong? *</label><textarea id="rp" name="text" placeholder="Describe the issue and what you expected."></textarea></div>`, 'Send report', form => {
    if (!fieldErr(form, 'text', $('[name=text]', form).value.trim() ? '' : 'Please describe the problem')) return false;
    const v = Object.fromEntries(new FormData(form)), r = { id: 'R' + Date.now(), reporter: S.me.name, workspace: v.workspace, issue: v.issue, priority: v.priority, status: 'New', at: new Date().toISOString(), details: v.text.trim(), note: '' };
    S.reports.unshift(r); render();
    api.saveReport(r).then(() => toast('Thanks, your report was sent.')).catch(e => { S.reports = S.reports.filter(x => x !== r); render(); toast('Could not send: ' + e.message, { error: true }); });
  });
}

function shortcutsModal() {
  openModal('Keyboard shortcuts', `<div class="shortcuts"><kbd>/</kbd><span>Focus search</span><kbd>N</kbd><span>Add a lead</span><kbd>Esc</kbd><span>Close panel or dialog</span><kbd>?</kbd><span>Show this list</span></div>`, '');
}

$('#helpBtn').addEventListener('click', () => toggleSparky(true));
$('#reportBtn').addEventListener('click', reportModal);
$('#fab').addEventListener('click', () => toggleSparky());
document.addEventListener('submit', e => {
  if (e.target.id !== 'spForm') return;
  e.preventDefault(); const i = $('#spInput'), v = i.value; i.value = ''; spAsk(v);
});
document.addEventListener('click', e => { const b = e.target.closest('[data-sp-q]'); if (b) spAsk(b.dataset.spQ); });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'toggle-sparky': () => toggleSparky(),
  'sp-report': () => { toggleSparky(false); reportModal(); }
});
