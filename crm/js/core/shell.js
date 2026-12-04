/* ==========================================================
   App shell: route registry, router, sidebar, theme, user menu
   ========================================================== */
'use strict';

/* ---------- Route registry ----------
   Every page registers itself in its own file:
     registerRoute({ id, label, icon, admin?, hidden?, build, render, ready, onEnter?, badge?, badgeTip? })
   (hidden: true = reachable by link only, not listed in the sidebar)
   build()  draws the empty page, render() fills it, ready is a selector that proves build() ran.
   The sidebar order is the order the script files are loaded in index.html. */
const ROUTES = [];
const registerRoute = def => { ROUTES.push(def); };
const routeDef = () => ROUTES.find(r => r.id === UI.route) || ROUTES[0];

function parseHash() {
  const [p, q = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { id: p || 'dashboard', params: Object.fromEntries(new URLSearchParams(q)) };
}

const go = path => { location.hash = '#/' + path; };

function route() {
  const { id, params } = parseHash();
  UI.route = ROUTES.some(r => r.id === id && (!r.admin || IS_ADMIN)) ? id : 'dashboard';
  closeDrawer(true); closeMenu();
  $('#sidebar').classList.remove('open'); $('#navScrim').hidden = true;
  if (routeDef().onEnter) routeDef().onEnter(params);
  renderNav();
  buildPage();
  if (S.loaded) render();
  document.title = `${routeDef().label} · Inner Sparc CRM`;
  window.scrollTo({ top: 0 });
}
function buildPage() { routeDef().build(); }
function render() {
  renderChrome();
  if (!S.loaded) return;
  const r = routeDef();
  if (r.ready && $(r.ready)) r.render();
}

// Shows the profile photo when there is one, otherwise the initials.
function setAvatar(el, p) {
  if (!el) return;
  el.textContent = p.avatar ? '' : initials(p.name);
  el.style.backgroundImage = p.avatar ? `url("${p.avatar}")` : '';
  el.classList.toggle('has-img', !!p.avatar);
}

function renderChrome() {
  $('#meName').textContent = S.me.name; $('#meRole').textContent = S.me.role || 'Agent'; setAvatar($('#meAvatar'), S.me);
  renderNav(); renderBell();
}

function renderNav() {
  let html = '', sec = '';
  ROUTES.filter(r => !r.hidden && (!r.admin || IS_ADMIN)).forEach(r => {
    const s = r.admin ? 'Admin only' : 'Workspace';
    if (IS_ADMIN && s !== sec) { sec = s; html += `<div class="nav-sec">${s}</div>`; }
    const cnt = S.loaded && r.badge ? r.badge() : 0;
    html += `<a class="nav-link ${cnt ? 'has-count' : ''}" href="#/${r.id}" data-tip="${esc(r.label)}" data-tip-pos="right" data-tip-collapsed ${UI.route === r.id ? 'aria-current="page"' : ''}>${ic(r.icon, 19)}<span class="nl-text">${r.label}</span>${cnt ? `<span class="count" title="${esc(r.badgeTip || '')}">${cnt}</span>` : ''}</a>`;
  });
  $('#nav').innerHTML = html;
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('innersparc.theme', t); } catch { /* ignore */ }
}

function setNavCollapsed(c) {
  document.body.classList.toggle('nav-collapsed', c);
  $('#collapseBtn').setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar');
  $('#collapseBtn').dataset.tip = c ? 'Expand sidebar' : 'Collapse sidebar';
  try { localStorage.setItem('innersparc.nav', c ? '1' : '0'); } catch { /* ignore */ }
}

async function signOut() {
  const ok = await confirmDialog({ title: 'Log out of Inner SPARC?', message: 'You will be signed out of this device and will need to sign in again to continue.', confirm: 'Log out', danger: true });
  if (ok) CRM_AUTH.signOut();
}
function userMenu() {
  const dark = document.documentElement.dataset.theme === 'dark';
  openMenu($('#userBtn'), [
    { header: true, label: S.me.name },
    { label: 'My profile', icon: 'users', run: () => go('profile') },
    { label: dark ? 'Switch to light mode' : 'Switch to dark mode', icon: dark ? 'sun' : 'moon', run: () => setTheme(dark ? 'light' : 'dark') },
    { label: 'Keyboard shortcuts', icon: 'keyboard', hint: '?', run: shortcutsModal },
    { label: 'Help & support', icon: 'help', run: () => toggleSparky(true) },
    '-',
    { label: 'Log out', icon: 'logout', danger: true, run: signOut }
  ]);
}

$('#collapseBtn').addEventListener('click', () => setNavCollapsed(!document.body.classList.contains('nav-collapsed')));
$('#menuBtn').addEventListener('click', () => { const o = $('#sidebar').classList.toggle('open'); $('#navScrim').hidden = !o; });
$('#navScrim').addEventListener('click', () => { $('#sidebar').classList.remove('open'); $('#navScrim').hidden = true; });
