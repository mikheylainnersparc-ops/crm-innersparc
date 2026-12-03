/* ==========================================================
   Small helpers: DOM, formatting, dates
   ========================================================== */
'use strict';

const $ = (s, r = document) => r.querySelector(s);

const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const peso = n => '₱' + Math.round(+n || 0).toLocaleString('en-PH');

const pesoShort = n => { n = +n || 0; return n >= 1e6 ? '₱' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? '₱' + Math.round(n / 1e3) + 'K' : '₱' + n; };

const pad = n => String(n).padStart(2, '0');

const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };

const todayISO = () => iso(new Date());

const parseDay = s => new Date(s + 'T00:00:00');

const dayDiff = s => Math.round((parseDay(s) - parseDay(todayISO())) / DAY); // negative = overdue

const daysSince = ts => Math.floor((Date.now() - new Date(ts)) / DAY);

const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const digits = s => String(s || '').replace(/\D/g, '');

const waLink = p => 'https://wa.me/' + digits(p).replace(/^0/, '63');

const debounce = (fn, ms = 160) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const fmtDate = s => parseDay(s).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });

const fmtDateLong = s => parseDay(s).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });

const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const ago = ts => {
  const m = Math.floor((Date.now() - new Date(ts)) / 6e4);
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h ago';
  const d = Math.floor(h / 24);
  return d < 30 ? d + 'd ago' : fmtDate(iso(ts));
};

const isOpen = l => l.stage !== 'Closed Sales' && l.stage !== LOST;

const timeAgoShort = ts => ago(ts).replace(' ago', '');
