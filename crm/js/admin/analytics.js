/* ==========================================================
   ADMIN · Google Analytics (sample numbers until GA4 is connected)
   ========================================================== */
'use strict';

const GA = { days: 28 };

function buildAnalytics() {
  $('#main').innerHTML = `<div class="page">${pageHead('Google Analytics', 'CRM usage from GA4', `<select class="select" id="gaR" aria-label="Date range" style="width:auto">${[7, 28, 90].map(d => `<option value="${d}" ${d === GA.days ? 'selected' : ''}>Last ${d} days</option>`).join('')}</select><button class="btn" data-action="refresh">${ic('refresh', 16)} Refresh</button>`)}
    <div class="pool-note" style="margin-bottom:16px"><b>Sample numbers.</b> Connect the GA4 Data API with your property ID to show live usage here.</div>
    <section class="kpis" id="gaKpis"></section><div class="rp-grid" id="gaCharts"></div></div>`;
}

function renderAnalytics() {
  const d = GA.days, k = d / 28, f = n => Math.round(n * k).toLocaleString();
  const kp = (l, v, n) => `<div class="card kpi"><div class="label">${l}</div><div class="value">${v}</div><div class="note">${n}</div></div>`;
  $('#gaKpis').innerHTML = kp('Active users', f(86), `Last ${d} days`) + kp('Sessions', f(1240), 'Across all roles') + kp('Page views', f(9860), 'Screens opened') + kp('Avg. engagement', '6m 42s', 'Per active user');
  const days = Math.min(d, 14), vals = Array.from({ length: days }, (_, i) => 30 + ((i * 37) % 23) + (i % 7 < 5 ? 20 : 0)), mx = Math.max(...vals), W = 440, H = 140, bw = W / days;
  const svg = `<svg viewBox="0 0 ${W} ${H + 8}" class="rp-svg" role="img" aria-label="Daily active users">${vals.map((v, i) => `<rect x="${i * bw + 4}" y="${H - v / mx * H}" width="${bw - 8}" height="${v / mx * H}" rx="4" fill="var(--navy)" opacity=".8"/>`).join('')}</svg>`;
  const pages = [['Dashboard', 3120], ['Leads', 2740], ['Calendar', 1460], ['Aftersales', 980], ['Messenger Inbox', 760], ['Reports', 520]].map(([l, n]) => [l, Math.round(n * k)]);
  $('#gaCharts').innerHTML = `<section class="card"><div class="card-head"><div><h2>Daily active users</h2><p class="sub">Last ${days} days</p></div></div>${svg}</section>
    <section class="card"><div class="card-head"><div><h2>Top pages</h2><p class="sub">Page views</p></div></div>${barRows(pages, 'var(--orange)')}</section>
    <section class="card"><div class="card-head"><div><h2>Users by role</h2></div></div>${barRows([['Agents', Math.round(72 * k)], ['Admins', Math.round(14 * k)]], 'var(--navy)')}</section>
    <section class="card"><div class="card-head"><div><h2>Devices</h2></div></div>${barRows([['Desktop', 64], ['Mobile', 31], ['Tablet', 5]].map(([l, n]) => [l, n]), 'var(--green)')}</section>`;
}

registerRoute({ id: 'analytics', label: 'Google Analytics', icon: 'trend', admin: true, build: buildAnalytics, render: renderAnalytics, ready: '#gaKpis' });

document.addEventListener('change', e => { if (e.target.id === 'gaR') { GA.days = +e.target.value; renderAnalytics(); } });
