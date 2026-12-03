/* ==========================================================
   Global events: click actions, keyboard shortcuts
   ========================================================== */
'use strict';

// Feature files add their own actions with Object.assign(ACTIONS, { 'my-action': el => ... }).
const ACTIONS = {};


// Click actions: any element with data-action="<key>" calls the matching function.

Object.assign(ACTIONS, {
  'go': el => go(el.dataset.to),
  'user-menu': () => userMenu(),
  'refresh': async el => { el.classList.add('spin'); await loadAll(); el.classList.remove('spin'); UI.tip++; render(); toast('Up to date'); },
  'back': () => { const b = UI.drawer && UI.drawer.back; if (b) { UI.drawer = b; refreshDrawer(); } else closeDrawer(); },
  'close-drawer': () => closeDrawer(),
  'close-modal': () => $('#modal').close()
});

document.addEventListener('click', e => {
  if (openMenuState && !e.target.closest('.menu')) { const same = openMenuState.anchor.contains(e.target); closeMenu(); if (same) return; }
  const el = e.target.closest('[data-action]');
  if (el && ACTIONS[el.dataset.action]) {
    if (el.matches('input.check')) ACTIONS[el.dataset.action](el);
    else { e.preventDefault(); ACTIONS[el.dataset.action](el); }
  }
  if (!e.target.closest('.pop-wrap')) { $('#notifPanel').hidden = true; $('#bellBtn').setAttribute('aria-expanded', 'false'); }
  if (!e.target.closest('.search')) $('#searchResults').hidden = true;
});

document.addEventListener('keydown', e => {
  if (openMenuState) {
    const items = $$('.menu-item', openMenuState.el), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); return; }
    if (e.key === 'Escape' || e.key === 'Tab') { const a = openMenuState.anchor; closeMenu(); if (e.key === 'Escape') { e.preventDefault(); a.focus(); } return; }
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr.frow, tr[data-action]')) {
    e.preventDefault(); if (e.target.dataset.action && ACTIONS[e.target.dataset.action]) ACTIONS[e.target.dataset.action](e.target); return;
  }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || $('#modal').open || $('#confirm').open;
  if (e.key === 'Escape') {
    if ($('#modal').open || $('#confirm').open) return;
    if (!$('#notifPanel').hidden) { $('#notifPanel').hidden = true; return; }
    if (!$('#sparky').hidden) { toggleSparky(false); return; }
    if (UI.drawer) closeDrawer();
    return;
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); $('#globalSearch').focus(); }
  else if (e.key.toLowerCase() === 'n') { e.preventDefault(); addLeadModal(); }
  else if (e.key === '?') { e.preventDefault(); shortcutsModal(); }
});
