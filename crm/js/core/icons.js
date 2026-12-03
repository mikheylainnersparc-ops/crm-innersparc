/* ==========================================================
   Icon set and badges
   ========================================================== */
'use strict';

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  users: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  check: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3', tick: 'M5 12l5 5L20 7', calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', mail: 'M3 5h18v14H3zM3 7l9 6 9-6',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', chart: 'M5 21V10M12 21V4M19 21v-8',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10.3 21a2 2 0 0 0 3.4 0', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3',
  plus: 'M12 5v14M5 12h14', refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2',
  x: 'M18 6 6 18M6 6l12 12', back: 'M15 18l-6-6 6-6', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  menu: 'M3 6h18M3 12h18M3 18h18', logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  alert: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 8v4M12 16h.01', clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 6v6l4 2',
  dots: 'M12 5h.01M12 12h.01M12 19h.01', chevD: 'M6 9l6 6 6-6', chevL: 'M15 18l-6-6 6-6', chevR: 'M9 18l6-6-6-6', arrowR: 'M5 12h14M13 6l6 6-6 6',
  filter: 'M4 6h16M7 12h10M10 18h4', sidebar: 'M3 4h18v16H3zM9 4v16', up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7',
  swap: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3', board: 'M3 3h7v18H3zM14 3h7v10h-7z',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14', trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', keyboard: 'M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13l3.5 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z', flag: 'M4 22V4M4 4h13l-2 4 2 4H4', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', undo: 'M3 7v6h6M3 13a9 9 0 1 0 3-7.7L3 8', eye: 'M2 12s4-8 10-8 10 8 10 8-4 8-10 8-10-8-10-8M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6'
};

const ic = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;

const hydrateIcons = (root = document) => $$('[data-ic]', root).forEach(el => { if (!el.dataset.done) { el.insertAdjacentHTML('afterbegin', ic(el.dataset.ic, +el.dataset.s || 20)); el.dataset.done = 1; } });

const badgeTemp = t => `<span class="badge t-${esc(String(t).toLowerCase())}">${esc(t)}</span>`;

const badgeStage = s => `<span class="badge st" style="--c:${STAGE_COLOR[s] || '#6a7096'}">${esc(s)}</span>`;

const follow = l => {
  if (!l.followUpDate) return '<span class="muted">—</span>';
  const d = dayDiff(l.followUpDate);
  if (!isOpen(l)) return `<span class="muted">${fmtDate(l.followUpDate)}</span>`;
  if (d < 0) return `<span class="badge red">Overdue ${Math.abs(d)}d</span>`;
  if (d === 0) return '<span class="badge blue">Today</span>';
  return `<span>${fmtDate(l.followUpDate)}</span>`;
};
