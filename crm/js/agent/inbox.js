/* ==========================================================
   AGENT + ADMIN · Messenger Inbox
   Page conversations, 24-hour reply window, attachments, lead record side panel.
   Data: S.convos (chats) and S.pages (the Facebook Pages you can reply as).
   Backend operations: loadConversations, sendMessage, saveConversation, addLead, saveLead.
   ========================================================== */
'use strict';

const IB = { sel: '', page: '', q: '', within24: false, files: [], emoji: false, info: false, note: '' };
const IB_LIMITS = { chars: 2000, files: 5, fileBytes: 5 * 1024 * 1024, totalBytes: 10 * 1024 * 1024 };
const IB_META_URL = 'https://business.facebook.com/latest/inbox/messenger';   // where read-only chats are answered
const IB_EMOJI = ['😀', '😊', '😍', '👍', '🙏', '🎉', '🏠', '🔑', '📅', '📞', '✅', '❤️', '😅', '👋', '✨', '💬', '📍', '💰', '🤝', '😉', '🙌', '👏', '🔥', '😢'];

const lastMsg = c => c.messages[c.messages.length - 1] || { text: '', at: '', from: 'them' };
const pageName = id => (S.pages.find(p => p.id === id) || {}).name || 'Page';
const lastCustomerAt = c => { if (c.lastCustomerAt) return Date.parse(c.lastCustomerAt) || 0; for (let i = c.messages.length - 1; i >= 0; i--) if (c.messages[i].from === 'them') return new Date(c.messages[i].at).getTime(); return 0; };
// Meta's rules: 24 hours to reply after the customer's last message, then 7 days for a human agent to answer support questions.
const WEEK = 7 * DAY;
const winState = c => { const t = lastCustomerAt(c); if (!t) return { mode: 'closed' }; const age = Date.now() - t; return age < DAY ? { mode: 'open', left: DAY - age } : age < WEEK ? { mode: 'agent', left: WEEK - age } : { mode: 'closed' }; };
const pad2 = n => String(n).padStart(2, '0');
const leftText = ms => ms >= DAY ? `${Math.floor(ms / DAY)}d ${Math.floor(ms % DAY / 36e5)}h ${pad2(Math.floor(ms % 36e5 / 6e4))}m` : `${Math.floor(ms / 36e5)}h ${pad2(Math.floor(ms % 36e5 / 6e4))}m ${pad2(Math.floor(ms % 6e4 / 1e3))}s`;
const within24 = c => winState(c).mode === 'open';
const IB_REAL = () => !window.CRM_CONFIG || window.CRM_CONFIG.mode !== 'demo';   // attachments are only simulated in demo mode
const winLabel = (c, short) => { const w = winState(c); return w.mode === 'open' ? (short ? `${leftText(w.left)} left` : `Reply window · ${leftText(w.left)} left`) : w.mode === 'agent' ? (short ? `Agent · ${leftText(w.left)}` : `Human agent window · ${leftText(w.left)} left`) : (short ? 'Closed' : 'Reply window closed'); };
const winCls = c => ({ open: 'green', agent: 'amber', closed: 'red' })[winState(c).mode];
const winPill = c => `<span class="badge ${winCls(c)}" data-win="${esc(c.id)}" data-mode="${winState(c).mode}">${winLabel(c)}</span>`;
const stamp = ts => { const d = new Date(ts); return `${d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })} · ${d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}`; };
const shortDate = ts => new Date(ts).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

const okUrl = u => /^https?:\/\//i.test(u || '');
function attHTML(a) {
  const nm = esc(a.name || (a.type ? a.type[0].toUpperCase() + a.type.slice(1) : 'Attachment')), sz = a.size ? ` <small>${kb(a.size)}</small>` : '';
  if (okUrl(a.url) && a.type === 'image') return `<a class="ib-img" href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="${nm}" loading="lazy"></a>`;
  if (okUrl(a.url)) return `<a class="ib-att" href="${esc(a.url)}" target="_blank" rel="noopener">${ic('doc', 13)} ${nm}${sz}</a>`;
  return `<span class="ib-att">${ic('doc', 13)} ${nm}${sz}</span>`;
}

function buildInbox() {
  $('#main').innerHTML = `<div class="page ib-page">
    <div class="ib-head">
      <div class="ib-title"><span class="ib-ic">${ic('mail', 22)}</span><div><h1>Messenger Inbox</h1><p>Stay close to every customer.</p></div></div>
      <div class="ib-tools">
        <label class="chk"><input type="checkbox" id="ibW"> <span>Within 24 hours (loaded chats)</span></label>
        <select class="select" id="ibPage" aria-label="Facebook Page"></select>
        <button class="btn" data-action="ib-refresh" id="ibRefresh">${ic('refresh', 15)} Refresh</button>
      </div>
    </div>
    <p class="ib-status" id="ibStatus" role="status" aria-live="polite"></p>
    <div class="ib3 card" id="ibWrap">
      <aside class="ib-list"><div class="ib-list-head"><h2>Conversations</h2><span class="badge blue" id="ibCount">0</span></div>
        <div class="ib-search"><input class="input" id="ibQ" type="search" placeholder="Search loaded conversations" aria-label="Search loaded conversations"></div>
        <div class="ib-scroll" id="ibList"></div></aside>
      <section class="ib-chat" id="ibChat"></section>
      <aside class="ib-info" id="ibInfo"></aside>
    </div></div>`;
}

function ibVisible() {
  const q = IB.q.trim().toLowerCase();
  return S.convos.filter(c => (!IB.page || c.pageId === IB.page) && (!IB.within24 || within24(c)) && (!q || c.name.toLowerCase().includes(q) || lastMsg(c).text.toLowerCase().includes(q)))
    .sort((a, b) => lastMsg(b).at.localeCompare(lastMsg(a).at));
}

function renderInbox() {
  const sel = $('#ibPage'); if (!sel) return;
  sel.innerHTML = `<option value="">All pages</option>` + S.pages.map(p => `<option value="${esc(p.id)}" ${p.id === IB.page ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  $('#ibW').checked = IB.within24;
  $('#ibStatus').textContent = IB.note;
  const list = ibVisible();
  $('#ibCount').textContent = list.length;
  $('#ibList').innerHTML = list.length ? list.map(c => {
    const m = lastMsg(c);
    return `<button class="ib-item ${c.id === IB.sel ? 'on' : ''} ${c.unread ? 'unread' : ''}" data-action="ib-open" data-id="${esc(c.id)}">
      <span class="avatar">${esc(initials(c.name))}</span>
      <span class="ib-item-body"><span class="ib-item-top"><b>${esc(c.name)}</b><small>${esc(shortDate(m.at))}</small></span>
        <span class="ib-prev">${m.from === 'me' ? 'You: ' : ''}${esc(m.text || (m.attachments && m.attachments.length ? 'Attachment' : ''))}</span>
        <span class="ib-pg">${IB.page ? '' : esc(pageName(c.pageId)) + ' · '}<span class="ib-wl ${winCls(c)}" data-win="${esc(c.id)}" data-short="1" data-mode="${winState(c).mode}">${winLabel(c, true)}</span></span></span>${c.unread ? '<i class="ib-dot" aria-label="Unread"></i>' : ''}</button>`;
  }).join('') : `<div class="empty"><span class="em-ic">${ic('chat', 22)}</span><b>No conversations</b>${IB.within24 || IB.q ? 'Try clearing the filters.' : 'Messages from your Pages will appear here.'}</div>`;
  renderChat();
}

function renderChat() {
  const c = S.convos.find(x => x.id === IB.sel);
  $('#ibWrap').classList.toggle('show-pane', !!c);
  $('#ibWrap').classList.toggle('show-info', !!c && IB.info);
  if (!c) {
    $('#ibChat').innerHTML = `<div class="empty ib-empty"><span class="em-ic">${ic('chat', 22)}</span><b>Select a conversation</b>Choose a chat on the left to read and reply.</div>`;
    $('#ibInfo').innerHTML = ''; return;
  }
  const pg = pageName(c.pageId), win = winState(c);
  const body = c.messages.map(m => `<div class="ib-msg ${m.from}"><span class="ib-who">${esc(m.from === 'me' ? (m.page || pg) : c.name)}</span>
    <div class="ib-bub">${m.text ? `<p>${esc(m.text)}</p>` : ''}${(m.attachments || []).map(attHTML).join('')}</div>
    <small class="ib-time">${esc(stamp(m.at))}</small></div>`).join('');
  const prevScroll = $('#ibThread');
  const keepText = $('#ibText') ? $('#ibText').value : '';
  $('#ibChat').innerHTML = `<div class="ib-chat-head"><button class="icon-btn only-sm" data-action="ib-back" aria-label="Back to conversations" data-ic="chevL" data-s="18"></button>
      <span class="avatar">${esc(initials(c.name))}</span><div><b>${esc(c.name)}</b><small class="muted">${esc(pg)} · ${winPill(c)}</small></div>
      <button class="btn sm ib-info-btn" data-action="ib-info">Details</button></div>
    <div class="ib-thread" id="ibThread" tabindex="0" aria-label="Messages">${body}</div>
    ${win.mode === 'closed' ? `<div class="ib-ro"><div class="ib-ro-msg">The 7-day reply window has closed${lastCustomerAt(c) ? ' (the customer last wrote on ' + esc(shortDate(lastCustomerAt(c))) + ')' : ''}. This chat stays here to read, but Facebook does not allow more replies. Contact the customer by phone or email from the lead record, or wait for them to message again.</div></div>`
      : (win.mode === 'agent' ? `<div class="ib-ro"><div class="ib-ro-msg ib-agent">It has been more than 24 hours since the customer wrote. You can still send a support reply for <b data-wl="${esc(c.id)}">${leftText(win.left)}</b>. Facebook only allows personal replies here, not promotions or automated messages.</div></div>` : '') + composerHTML(c, pg)}`;
  hydrateIcons($('#ibChat'));
  if ($('#ibText') && keepText) $('#ibText').value = keepText;
  const th = $('#ibThread'); th.scrollTop = th.scrollHeight;
  renderInfo(c); updateCounter();
}

function composerHTML(c, pg) {
  return `<form class="ib-composer" id="ibForm" data-id="${esc(c.id)}" novalidate>
    ${IB.files.length ? `<div class="ib-files">${IB.files.map((f, i) => `<span class="chip">${esc(f.name)} <small>${kb(f.size)}</small><button type="button" data-action="ib-file-x" data-i="${i}" aria-label="Remove ${esc(f.name)}">×</button></span>`).join('')}</div>` : ''}
    <textarea id="ibText" class="input" name="text" rows="2" maxlength="${IB_LIMITS.chars}" placeholder="Reply as ${esc(pg)}" aria-label="Reply as ${esc(pg)}"></textarea>
    <div class="ib-bar"><button type="button" class="icon-btn" data-action="ib-attach" aria-label="Attach files" data-tip="Attach files" data-ic="plus" data-s="18"></button>
      <span class="ib-emoji-wrap"><button type="button" class="icon-btn" data-action="ib-emoji" aria-label="Insert emoji" aria-expanded="${IB.emoji}">😊</button>
      ${IB.emoji ? `<div class="ib-emoji" role="listbox">${IB_EMOJI.map(e => `<button type="button" data-action="ib-pick" data-e="${e}" aria-label="${e}">${e}</button>`).join('')}</div>` : ''}</span>
      <input type="file" id="ibFileIn" multiple hidden>
      <span class="grow"></span><button class="icon-btn ib-send" type="submit" aria-label="Send reply" data-ic="send" data-s="18"></button></div>
    <div class="ib-foot"><small class="muted">Up to ${IB_LIMITS.files} files · ${IB_LIMITS.fileBytes / 1048576} MB each, ${IB_LIMITS.totalBytes / 1048576} MB total · Shift+Enter for a new line.</small><small class="muted" id="ibCtr">0 / 2,000</small></div></form>`;
}

function updateCounter() { const t = $('#ibText'), c = $('#ibCtr'); if (t && c) c.textContent = `${t.value.length.toLocaleString()} / ${IB_LIMITS.chars.toLocaleString()}`; }

function renderInfo(c) {
  const lead = c.leadId && findLead(c.leadId), fb = 'https://www.facebook.com/search/people/?q=' + encodeURIComponent(c.name);
  const dis = lead ? '' : 'disabled';
  $('#ibInfo').innerHTML = `<div class="ib-prof"><span class="avatar big">${esc(initials(c.name))}</span><h3>${esc(c.name)}</h3><span class="badge">${esc(c.channel || 'Messenger')}</span>
      ${c.profileLink ? `<a class="btn sm" href="${esc(c.profileLink)}" target="_blank" rel="noopener">Open Facebook profile ↗</a>` : `<a class="btn sm" href="${fb}" target="_blank" rel="noopener">Search on Facebook ↗</a>`}
      <p class="muted sm">${c.profileLink ? 'Confirmed profile link saved.' : 'Add a confirmed profile link below for direct access. Profile photo unavailable.'}</p>
      <details class="ib-link"><summary>Edit customer name</summary>
        <form id="ibNameForm" data-id="${esc(c.id)}" novalidate><input class="input" name="name" maxlength="80" placeholder="Customer's full name" value="${esc(c.name)}" aria-label="Customer name"><span class="err"></span><button class="btn sm" type="submit">Save name</button></form></details>
      <details class="ib-link"><summary>Add or update profile link</summary>
        <form id="ibLinkForm" data-id="${esc(c.id)}" novalidate><input class="input" name="link" type="url" placeholder="https://facebook.com/…" value="${esc(c.profileLink || '')}" aria-label="Facebook profile link"><span class="err"></span><button class="btn sm" type="submit">Save link</button></form></details></div>
    <div class="ib-lead"><div class="ib-lead-head"><b>Lead record</b><span>${lead ? `<button class="icon-btn" data-action="open-lead" data-id="${esc(lead.id)}" aria-label="View lead" data-tip="View lead" data-ic="eye" data-s="16"></button>` : `<button class="btn sm primary" data-action="ib-claim" data-id="${esc(c.id)}">${IS_ADMIN ? 'Create lead' : 'Claim'}</button>`}</span></div>
      <p class="ib-lead-note">${lead ? `Lead saved · <b>${esc(lead.id)}</b> · Owner: ${esc(lead.agent || 'Unassigned')}` : `Automatically saved · <b>PM-${esc(String(c.id).replace(/\D/g, '').slice(-6) || c.id)}</b> · Unassigned. ${IS_ADMIN ? 'Create a lead to edit these details.' : 'The first agent to reply will own this lead.'}`}</p>
      <form id="ibLeadForm" data-id="${esc(c.id)}" novalidate>
        <div class="field"><label for="ib-stage">Stage</label><select id="ib-stage" name="stage" ${dis}>${opt(ALL_STAGES, lead ? lead.stage : 'Inquiry Stage')}</select></div>
        <div class="field"><label for="ib-phone">Contact No.</label><input id="ib-phone" name="phone" class="input" inputmode="tel" placeholder="09XX XXX XXXX" value="${esc(lead ? lead.phone : '')}" ${dis}></div>
        <div class="field"><label for="ib-email">Email</label><input id="ib-email" name="email" type="email" class="input" placeholder="name@example.com" value="${esc(lead ? lead.email : '')}" ${dis}><span class="err"></span></div>
      </form>${lead ? '' : '<p class="muted sm">Reply to this customer to claim the lead, then you can edit these details.</p>'}</div>`;
  hydrateIcons($('#ibInfo'));
}

function openConv(id) {
  IB.sel = id; IB.files = []; IB.emoji = false; IB.info = false;
  const c = S.convos.find(x => x.id === id);
  if (c && c.unread) { c.unread = 0; api.saveConvo(c).catch(() => {}); }
  renderInbox(); renderChrome();
}

const ibSig = list => list.map(c => c.id + ':' + c.unread + ':' + (c.messages.length ? c.messages[c.messages.length - 1].id : '')).join('|');
async function ibRefresh(silent) {
  const b = $('#ibRefresh'); if (!b || b.disabled) return;
  if (silent === true) {   // background check: only redraw when something changed, and never while someone is typing
    try {
      const r = await api.loadConvos({}), list = Array.isArray(r) ? r : (r && r.convos) || [];
      if (UI.route === 'inbox' && ibSig(list) !== ibSig(S.convos) && !(document.activeElement && document.activeElement.id === 'ibText' && $('#ibText').value)) {
        S.convos = list; if (r && r.pages) S.pages = r.pages; renderInbox(); renderChrome();
      }
    } catch { /* try again next time */ }
    return;
  }
  b.disabled = true; IB.note = 'Refreshing messages…'; $('#ibStatus').textContent = IB.note;
  try {
    const r = await api.loadConvos(IB.page ? { page: IB.page } : {});
    const list = Array.isArray(r) ? r : (r && r.convos) || [];
    if (!IB.page) S.convos = list; else S.convos = S.convos.filter(c => c.pageId !== IB.page).concat(list);
    if (r && r.pages) S.pages = r.pages;
    IB.note = 'Messages refreshed.';
  } catch (e) { IB.note = ''; toast('Could not refresh: ' + e.message, { error: true }); }
  b.disabled = false; if (UI.route === 'inbox') renderInbox();
}

async function convoToLead(id, silent) {
  const c = S.convos.find(x => x.id === id); if (!c || c.leadId) return;
  const lead = { id: uid('L'), name: c.name, email: '', phone: '', temperature: 'Warm', stage: 'Inquiry Stage', budget: 0, source: 'Facebook Page', project: '', agent: S.me.name, createdAt: new Date().toISOString(), lastActivityAt: new Date().toISOString(), followUpDate: '', notes: '', awaitingReply: false, activities: [{ id: uid('A'), type: 'System', text: 'Lead created from ' + pageName(c.pageId), at: new Date().toISOString() }] };
  S.leads.unshift(lead); c.leadId = lead.id; render();
  try {
    const saved = await api.addLead(lead); if (saved && saved.id) { lead.id = saved.id; c.leadId = saved.id; }
    await api.saveConvo(c); if (!silent) toast(`${c.name} is now your lead`); render();
  } catch (e) { S.leads = S.leads.filter(l => l !== lead); c.leadId = ''; render(); toast('Could not create lead: ' + e.message, { error: true }); throw e; }
}

function ibValidateFiles(files) {
  if (files.length > IB_LIMITS.files) return `You can attach up to ${IB_LIMITS.files} files.`;
  const big = files.find(f => f.size > IB_LIMITS.fileBytes); if (big) return `${big.name} is larger than ${IB_LIMITS.fileBytes / 1048576} MB.`;
  if (files.reduce((s, f) => s + f.size, 0) > IB_LIMITS.totalBytes) return `Attachments are over ${IB_LIMITS.totalBytes / 1048576} MB in total.`;
  return '';
}

const readB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Could not read ' + f.name)); r.readAsDataURL(f); });

async function sendReply(form) {
  const c = S.convos.find(x => x.id === form.dataset.id); if (!c) return;
  const text = form.elements.text.value.trim(), files = IB.files.slice();
  if (!text && !files.length) return;
  if (winState(c).mode === 'closed') { toast('This chat is read-only: the 7-day reply window has closed.', { error: true }); return; }
  const btn = $('.ib-send', form); btn.disabled = true;
  try {
    if (!c.leadId && !IS_ADMIN) await convoToLead(c.id, true).catch(() => { throw new Error('Could not claim the lead.'); });
    const msg = { id: uid('M'), from: 'me', text, at: new Date().toISOString(), page: pageName(c.pageId), attachments: files.map(f => ({ name: f.name, size: f.size, type: /^image\//.test(f.type) ? 'image' : 'file' })) };
    const payload = { pageId: c.pageId, text, attachments: IB_REAL() ? await Promise.all(files.map(async f => ({ name: f.name, type: f.type || 'application/octet-stream', data: await readB64(f) }))) : msg.attachments };
    c.messages.push(msg); IB.files = []; IB.emoji = false; $('#ibText').value = ''; renderInbox();
    const lead = c.leadId && findLead(c.leadId); if (lead) { lead.lastActivityAt = msg.at; lead.awaitingReply = false; }
    try { await api.sendMessage(c, payload); if (IB_REAL()) ibRefresh(true); }
    catch (e) { c.messages = c.messages.filter(m => m !== msg); renderInbox(); $('#ibText') && ($('#ibText').value = text); toast('Message not sent: ' + e.message, { error: true }); if (IB_REAL()) ibRefresh(true); }
  } catch (e) { toast(e.message, { error: true }); }
  const b2 = $('.ib-send'); if (b2) b2.disabled = false;
}

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'ibForm') { e.preventDefault(); sendReply(f); }
  if (f.id === 'ibNameForm') {
    e.preventDefault(); const c = S.convos.find(x => x.id === f.dataset.id), v = f.elements.name.value.trim().replace(/\s+/g, ' ');
    if (!v) return fieldErr(f, 'name', 'Enter a name');
    if (v === c.name) return;
    const old = c.name; c.name = v; renderInbox();
    try { await api.saveConvo(c); const l = c.leadId && findLead(c.leadId); if (l && /^Messenger user/.test(l.name)) patchLead(l, { name: v }, 'Name updated'); toast('Name saved'); } catch (err) { c.name = old; renderInbox(); toast(err.message, { error: true }); }
  }
  if (f.id === 'ibLinkForm') {
    e.preventDefault(); const c = S.convos.find(x => x.id === f.dataset.id), v = f.elements.link.value.trim();
    if (v && !/^https?:\/\/\S+\.\S+/.test(v)) return fieldErr(f, 'link', 'Enter a full link starting with https://');
    const old = c.profileLink; c.profileLink = v; renderInfo(c);
    try { await api.saveConvo(c); toast(v ? 'Profile link saved' : 'Profile link removed'); } catch (err) { c.profileLink = old; renderInfo(c); toast(err.message, { error: true }); }
  }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'ibW') { IB.within24 = t.checked; renderInbox(); }
  if (t.id === 'ibPage') { IB.page = t.value; if (IB.sel && !ibVisible().some(c => c.id === IB.sel)) IB.sel = ''; renderInbox(); }
  if (t.id === 'ibFileIn') {
    const next = IB.files.concat([...t.files]), err = ibValidateFiles(next); t.value = '';
    if (err) return toast(err, { error: true });
    IB.files = next; const c = S.convos.find(x => x.id === IB.sel); renderChat(); $('#ibText') && $('#ibText').focus();
  }
  if (t.closest && t.closest('#ibLeadForm')) {
    const c = S.convos.find(x => x.id === t.closest('form').dataset.id), l = c && c.leadId && findLead(c.leadId); if (!l) return;
    if (t.name === 'stage') patchLead(l, { stage: t.value }, `Stage changed to ${t.value}`);
    if (t.name === 'phone') patchLead(l, { phone: t.value.trim() }, 'Contact number updated');
    if (t.name === 'email') { if (t.value && !/^\S+@\S+\.\S+$/.test(t.value)) return fieldErr(t.form, 'email', 'Enter a valid email'); fieldErr(t.form, 'email', ''); patchLead(l, { email: t.value.trim() }, 'Email updated'); }
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'ibQ') { IB.q = e.target.value; const keep = e.target.selectionStart; renderInbox(); const i = $('#ibQ'); i.focus(); i.setSelectionRange(keep, keep); }
  if (e.target.id === 'ibText') updateCounter();
});

document.addEventListener('keydown', e => {
  if (e.target.id === 'ibText' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#ibForm').requestSubmit(); }
  if (e.key === 'Escape' && IB.emoji) { IB.emoji = false; renderChat(); }
});
document.addEventListener('click', e => { if (IB.emoji && !e.target.closest('.ib-emoji-wrap')) { IB.emoji = false; if (UI.route === 'inbox') renderChat(); } });

registerRoute({ id: 'inbox', label: 'Messenger Inbox', icon: 'chat', build: buildInbox, render: renderInbox, ready: '#ibList', onEnter: () => { IB.sel = ''; IB.files = []; IB.emoji = false; IB.note = ''; },
  badge: () => S.convos.filter(c => c.unread).length, badgeTip: 'Unread chats' });

// Live countdown: every second the timers update in place; when a window changes (24 hours over, 7 days over) the chat redraws so the reply box locks or switches mode.
function ibTick() {
  if (UI.route !== 'inbox') return;
  for (const el of document.querySelectorAll('[data-win]')) {
    const c = S.convos.find(x => x.id === el.dataset.win); if (!c) continue;
    if (winState(c).mode !== el.dataset.mode) { renderInbox(); return; }
    const t = winLabel(c, !!el.dataset.short); if (el.textContent !== t) el.textContent = t;
  }
  for (const el of document.querySelectorAll('[data-wl]')) { const c = S.convos.find(x => x.id === el.dataset.wl), w = c && winState(c); if (w && w.left) el.textContent = leftText(w.left); }
}
setInterval(ibTick, 1000);

// New messages arrive without pressing Refresh: check every 15 seconds while this screen is open.
setInterval(() => { if (UI.route === 'inbox' && !document.hidden) ibRefresh(true); }, 15000);

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'ib-open': el => openConv(el.dataset.id),
  'ib-back': () => { IB.sel = ''; renderInbox(); },
  'ib-info': () => { IB.info = !IB.info; $('#ibWrap').classList.toggle('show-info', IB.info); },
  'ib-refresh': () => ibRefresh(false),
  'ib-attach': () => $('#ibFileIn').click(),
  'ib-file-x': el => { IB.files.splice(+el.dataset.i, 1); renderChat(); },
  'ib-emoji': () => { IB.emoji = !IB.emoji; renderChat(); },
  'ib-pick': el => { const t = $('#ibText'), s = t.selectionStart || t.value.length; t.value = t.value.slice(0, s) + el.dataset.e + t.value.slice(t.selectionEnd || s); IB.emoji = false; const v = t.value; renderChat(); const n = $('#ibText'); n.value = v; n.focus(); updateCounter(); },
  'ib-claim': el => convoToLead(el.dataset.id).catch(() => {})
});
