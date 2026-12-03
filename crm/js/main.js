/* ==========================================================
   Start the app
   ========================================================== */
'use strict';

let t = null, c = null;
try { t = localStorage.getItem('innersparc.theme'); c = localStorage.getItem('innersparc.nav'); } catch { /* ignore */ }
setTheme(t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
if (c === '1' && innerWidth > 900) setNavCollapsed(true);
hydrateIcons();
window.addEventListener('hashchange', route);
route();
loadAll(true);
