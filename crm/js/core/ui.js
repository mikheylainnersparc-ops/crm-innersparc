/* ==========================================================
   UI kit: toasts, tooltips, menus, confirm dialog, modal, drawer, page header
   ========================================================== */
'use strict';

function toast(msg, opts = {}) {
  const el = document.createElement('div');
  el.className = 'toast' + (opts.error ? ' err' : '');
  el.innerHTML = `<span class="t-ic2">${opts.error ? '!' : '✓'}</span><span>${esc(msg)}</span>`;
  if (opts.undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.onclick = () => { opts.undo(); el.remove(); };
    el.appendChild(b);
  }
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), opts.undo ? 6000 : 3200);
}

const tipEl = document.createElement('div');
tipEl.className = 'tooltip'; tipEl.setAttribute('role', 'tooltip');
document.body.appendChild(tipEl);

function showTip(el) {
  if (el.dataset.tipCollapsed !== undefined && !document.body.classList.contains('nav-collapsed')) return;
  const text = el.dataset.tip; if (!text) return;
  tipEl.textContent = text;
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  let left, top;
  if (el.dataset.tipPos === 'right') { left = r.right + 10; top = r.top + r.height / 2 - th / 2; }
  else { left = r.left + r.width / 2 - tw / 2; top = r.top - th - 8; if (top < 8) top = r.bottom + 8; }
  tipEl.style.left = Math.max(8, Math.min(left, innerWidth - tw - 8)) + 'px';
  tipEl.style.top = top + 'px';
  tipEl.classList.add('on');
}

const hideTip = () => tipEl.classList.remove('on');

document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el); });

document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('[data-tip]')) hideTip(); });

document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && e.target.matches(':focus-visible')) showTip(el); });

document.addEventListener('focusout', hideTip);

window.addEventListener('scroll', hideTip, true);

let openMenuState = null;

function closeMenu() {
  if (!openMenuState) return;
  openMenuState.el.remove();
  openMenuState.anchor.setAttribute('aria-expanded', 'false');
  openMenuState = null;
}

function openMenu(anchor, items, align = 'right') {
  closeMenu(); hideTip();
  const m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="menu-sep"></div>'
    : it.label && it.header ? `<div class="menu-label">${esc(it.label)}</div>`
      : `<button role="menuitem" class="menu-item ${it.danger ? 'danger' : ''}" data-i="${i}">${it.icon ? ic(it.icon, 16) : ''}<span>${esc(it.label)}</span>${it.hint ? `<kbd>${esc(it.hint)}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  let left = align === 'right' ? r.right - mw : r.left;
  let top = r.bottom + 6;
  if (top + mh > innerHeight - 8) top = Math.max(8, r.top - mh - 6);
  m.style.left = Math.max(8, Math.min(left, innerWidth - mw - 8)) + 'px';
  m.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');
  openMenuState = { el: m, anchor };
  m.addEventListener('click', e => {
    const b = e.target.closest('.menu-item'); if (!b) return;
    const it = items[+b.dataset.i]; closeMenu(); it.run();
  });
  const first = $('.menu-item', m); first && first.focus();
}

function confirmDialog({ title, message, confirm = 'Confirm', danger = false }) {
  return new Promise(res => {
    const d = $('#confirm');
    d.innerHTML = `<form method="dialog"><div class="confirm-body"><h2 id="cfTitle">${esc(title)}</h2><p>${esc(message)}</p></div>
      <div class="modal-foot"><button class="btn" value="cancel">Cancel</button><button class="btn ${danger ? 'danger-solid' : 'primary'}" value="ok" id="cfOk">${esc(confirm)}</button></div></form>`;
    d.returnValue = 'cancel';
    d.onclose = () => res(d.returnValue === 'ok');
    d.showModal();
    $('#cfOk').focus();
  });
}

const pageHead = (title, sub, actions = '') => `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div><div class="head-actions">${actions}</div></div>`;

function openModal(title, bodyHTML, submitLabel, onSubmit) {
  const m = $('#modal'); delete m.dataset.wide;
  m.innerHTML = `<form novalidate><div class="modal-head"><h2 id="modalTitle">${esc(title)}</h2><button type="button" class="icon-btn" data-action="close-modal" aria-label="Close" data-ic="x" data-s="18"></button></div>
    <div class="modal-body">${bodyHTML}</div>
    <div class="modal-foot"><button type="button" class="btn" data-action="close-modal">Cancel</button>${submitLabel ? `<button class="btn primary" type="submit">${esc(submitLabel)}</button>` : ''}</div></form>`;
  hydrateIcons(m);
  const form = $('form', m);
  form.onsubmit = e => { e.preventDefault(); if (onSubmit && onSubmit(form) !== false) m.close(); };
  if (!m.open) m.showModal();
  const first = $('input:not([type=hidden]):not([type=date]), select, textarea', $('.modal-body', m)); first && first.focus();
}

const fieldErr = (form, name, msg) => {
  const f = $(`[name="${name}"]`, form).closest('.field'); let e = $('.err', f);
  if (!e) { e = document.createElement('span'); e.className = 'err'; f.appendChild(e); }
  f.classList.toggle('invalid', !!msg); e.textContent = msg || '';
  return !msg;
};

const opt = (arr, sel) => arr.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');

/* ---------- Drawer (side panel) ----------
   Each feature registers how to draw its own drawer:  registerDrawer('lead', d => html | null)
   Returning null closes the drawer (for example when the record no longer exists). */
const DRAWERS = {};
const registerDrawer = (type, fn) => { DRAWERS[type] = fn; };
function openDrawer(spec) {
  if (!UI.drawer) UI.lastFocus = document.activeElement;
  UI.drawer = spec;
  $('#drawer').hidden = false; $('#drawerScrim').hidden = false;
  refreshDrawer();
  document.body.style.overflow = 'hidden';
  setTimeout(() => { const f = spec.focus && $(spec.focus, $('#drawer')) || $('#drawerClose'); f && f.focus(); }, 30);
}

function closeDrawer(silent) {
  if (!UI.drawer && $('#drawer').hidden) return;
  UI.drawer = null;
  $('#drawer').hidden = true; $('#drawerScrim').hidden = true; document.body.style.overflow = '';
  if (!silent && UI.lastFocus && UI.lastFocus.focus && document.contains(UI.lastFocus)) UI.lastFocus.focus();
}

function refreshDrawer() {
  const d = UI.drawer; if (!d) return;
  const dr = $('#drawer'), body = $('.drawer-body', dr), keep = body ? body.scrollTop : 0;
  const html = DRAWERS[d.type] ? DRAWERS[d.type](d) : null;
  if (html == null) return closeDrawer();
  dr.innerHTML = html;
  hydrateIcons(dr);
  const b = $('.drawer-body', dr); if (b) b.scrollTop = keep;
}
const drawerHead = (title, sub, back) => `<div class="drawer-head">${back ? `<button class="icon-btn" data-action="back" aria-label="Back" data-ic="chevL" data-s="18"></button>` : ''}<h2 id="drawerTitle">${title}${sub ? ` <span class="sub">${sub}</span>` : ''}</h2><button class="icon-btn" id="drawerClose" data-action="close-drawer" aria-label="Close panel" data-ic="x" data-s="18"></button></div>`;

/* ---------- Modal / drawer / confirm: shared listeners ---------- */
$('#drawerScrim').addEventListener('click', () => closeDrawer());
$('#modal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#modal').addEventListener('close', () => { $('#modal').innerHTML = ''; });
$('#confirm').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close('cancel'); });
$('#drawer').addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const f = $$('button:not([disabled]), a[href], input:not([readonly]):not([disabled]), select:not([disabled]), textarea:not([disabled])', $('#drawer'));
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* Shrink big numbers so they stay inside their card (KPI tiles, admin stats). */
(function () {
  const SEL = '.kpi .value, .stat .value, .stat-card .value';
  function fit(el) {
    el.style.fontSize = '';
    const max = parseFloat(getComputedStyle(el).fontSize), box = el.parentElement;
    if (!box || !box.clientWidth) return;
    const pad = parseFloat(getComputedStyle(box).paddingLeft) + parseFloat(getComputedStyle(box).paddingRight);
    const room = box.clientWidth - pad;
    if (el.scrollWidth <= room) return;
    el.style.fontSize = Math.max(11, Math.floor(max * room / el.scrollWidth * 0.97)) + 'px';
  }
  let queued = false;
  function run() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; document.querySelectorAll(SEL).forEach(fit); }); }
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', run); addEventListener('load', run);
})();
