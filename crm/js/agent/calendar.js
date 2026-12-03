/* ==========================================================
   AGENT · Calendar (month / week / agenda, drag to reschedule)
   ========================================================== */
'use strict';

const CAL = { view: 'month', cursor: todayISO(), sel: todayISO(), hide: new Set(), showDone: false };

const CAL_TYPES = ['Follow-up', 'Call', 'Message', 'Meeting', 'Viewing', 'Task', 'Reminder'];

const WK_START = 7, WK_END = 20, HOUR_PX = 56;

const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return iso(d); };

const startOfWeek = s => addDays(s, -parseDay(s).getDay());

const monthStart = s => s.slice(0, 8) + '01';

const shiftMonth = (s, n) => { const d = parseDay(monthStart(s)); d.setMonth(d.getMonth() + n); return iso(d); };

const shortTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'a' : 'p'}`; };

const typeColor = t => (TASK_TYPES[t] || TASK_TYPES.Task).color;

function calRange() {
  if (CAL.view === 'month') { const s = startOfWeek(monthStart(CAL.cursor)); return [s, addDays(s, 41)]; }
  if (CAL.view === 'week') { const s = startOfWeek(CAL.cursor); return [s, addDays(s, 6)]; }
  return [CAL.cursor, addDays(CAL.cursor, 29)];
}

function calEvents(from, to) {
  const out = [];
  S.leads.forEach(l => { if (isOpen(l) && l.followUpDate && l.followUpDate >= from && l.followUpDate <= to) out.push(followItem(l)); });
  S.tasks.forEach(t => { if (t.date >= from && t.date <= to && (CAL.showDone || !t.done)) out.push(taskItem(t)); });
  return out.filter(e => !CAL.hide.has(e.type)).sort(byWhen);
}

function buildCalendar() {
  $('#main').innerHTML = `<div class="page">
    ${pageHead('Calendar', 'Calls, meetings, viewings, tasks and lead follow-ups in one place.', `<button class="btn primary" data-action="add-task" data-date="${esc(CAL.sel)}">${ic('plus', 16)} Add event</button>`)}
    <div class="cal-layout">
      <section class="card cal-main" aria-label="Calendar">
        <div class="cal-bar">
          <div class="cal-nav"><button class="btn sm" data-action="cal-today">Today</button>
            <button class="icon-btn" data-action="cal-prev" aria-label="Previous" data-tip="Previous" data-ic="chevL" data-s="18"></button>
            <button class="icon-btn" data-action="cal-next" aria-label="Next" data-tip="Next" data-ic="chevR" data-s="18"></button>
            <h2 id="calTitle" aria-live="polite"></h2></div>
          <div class="seg" id="calSeg" role="group" aria-label="Calendar view"></div>
        </div>
        <div class="cal-filters" id="calFilters" role="group" aria-label="Event types"></div>
        <div id="calBody"></div>
      </section>
      <aside class="card cal-side" id="calSide" aria-label="Selected day"></aside>
    </div></div>`;
  hydrateIcons($('#main'));
  if (!S.loaded) $('#calBody').innerHTML = `<span class="skel" style="height:480px"></span>`;
}

function renderCalendar() {
  const [from, to] = calRange();
  const d = parseDay(CAL.cursor);
  $('#calTitle').textContent = CAL.view === 'month' ? d.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
    : CAL.view === 'week' ? `${fmtDate(from)} – ${fmtDate(to)}, ${parseDay(to).getFullYear()}` : `${fmtDate(from)} – ${fmtDate(to)}`;
  $('#calSeg').innerHTML = [['month', 'Month'], ['week', 'Week'], ['agenda', 'Agenda']].map(([k, l]) => `<button data-action="cal-view" data-k="${k}" aria-pressed="${CAL.view === k}">${l}</button>`).join('');
  $('#calFilters').innerHTML = CAL_TYPES.map(t => `<button class="chip cal-chip" style="--tc:${typeColor(t)}" data-action="cal-filter" data-k="${t}" aria-pressed="${!CAL.hide.has(t)}"><i></i>${t}</button>`).join('') +
    `<button class="chip" data-action="cal-done" aria-pressed="${CAL.showDone}">${ic('tick', 12)} Completed</button>`;
  const evs = calEvents(from, to);
  $('#calBody').innerHTML = CAL.view === 'month' ? monthHTML(evs, from) : CAL.view === 'week' ? weekHTML(evs, from) : agendaHTML(evs);
  renderDayPanel();
  if (CAL.view === 'week') { const g = $('.wk-scroll'); if (g && !g.dataset.s) { g.scrollTop = Math.max(0, (new Date().getHours() - 1 - WK_START)) * HOUR_PX; g.dataset.s = 1; } }
}

const pillHTML = e => `<button class="pill ${e.d < 0 && !e.done ? 'over' : ''} ${e.done ? 'done' : ''}" style="--tc:${typeColor(e.type)}" draggable="${e.done ? 'false' : 'true'}" data-action="cal-event" data-key="${esc(e.key)}" aria-label="${esc(e.type)}: ${esc(e.title)}${e.time ? ' at ' + fmtTime(e.time) : ''}"><span class="pt">${esc(shortTime(e.time))}</span> ${esc(e.title)}</button>`;

function monthHTML(evs, from) {
  const by = {}; evs.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  const cur = CAL.cursor.slice(0, 7), today = todayISO();
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = addDays(from, i), list = by[d] || [], other = d.slice(0, 7) !== cur;
    cells += `<div class="cal-cell ${other ? 'other' : ''} ${d === today ? 'today' : ''} ${d === CAL.sel ? 'sel' : ''}" role="gridcell" tabindex="0" data-action="cal-select" data-date="${d}" aria-label="${esc(fmtDateLong(d))}, ${plural(list.length, 'event')}">
      <div class="cal-num"><span>${parseDay(d).getDate()}</span></div>
      <div class="pills">${list.slice(0, 3).map(pillHTML).join('')}${list.length > 3 ? `<button class="more" data-action="cal-select" data-date="${d}">+${list.length - 3} more</button>` : ''}</div>
      <div class="dots">${list.slice(0, 4).map(e => `<i style="--tc:${typeColor(e.type)}"></i>`).join('')}</div></div>`;
  }
  return `<div class="cal-month" role="grid"><div class="cal-dow" role="row">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div role="columnheader">${d}</div>`).join('')}</div><div class="cal-cells">${cells}</div></div>`;
}

function weekHTML(evs, from) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), today = todayISO();
  const hours = Array.from({ length: WK_END - WK_START }, (_, i) => WK_START + i);
  const head = days.map(d => `<button class="wk-dh ${d === today ? 'today' : ''} ${d === CAL.sel ? 'sel' : ''}" data-action="cal-select" data-date="${d}"><small>${parseDay(d).toLocaleDateString('en-PH', { weekday: 'short' })}</small><b>${parseDay(d).getDate()}</b></button>`).join('');
  const allDay = days.map(d => `<div class="wk-ad">${evs.filter(e => e.date === d && !e.time).map(pillHTML).join('')}</div>`).join('');
  const cols = days.map(d => {
    const timed = evs.filter(e => e.date === d && e.time);
    // lane assignment so overlapping events sit side by side
    const lanes = []; const placed = timed.map(e => {
      const [h, m] = e.time.split(':').map(Number), start = h * 60 + m;
      let lane = lanes.findIndex(end => end <= start); if (lane < 0) { lane = lanes.length; lanes.push(0); }
      lanes[lane] = start + 45; return { e, start, lane };
    });
    const n = Math.max(1, lanes.length), now = new Date();
    const nowLine = d === today && now.getHours() >= WK_START && now.getHours() < WK_END ? `<div class="wk-now" style="top:${((now.getHours() - WK_START) * 60 + now.getMinutes()) / 60 * HOUR_PX}px"></div>` : '';
    return `<div class="wk-col ${d === today ? 'today' : ''}" data-date="${d}">${hours.map(h => `<button class="wk-slot" data-action="cal-slot" data-date="${d}" data-hour="${h}" aria-label="Add event ${esc(fmtDateLong(d))} ${fmtTime(pad(h) + ':00')}"></button>`).join('')}
      ${placed.map(({ e, start, lane }) => { const top = Math.max(0, (start - WK_START * 60) / 60 * HOUR_PX); return `<button class="wk-ev ${e.d < 0 && !e.done ? 'over' : ''} ${e.done ? 'done' : ''}" style="--tc:${typeColor(e.type)};top:${top}px;height:${HOUR_PX * .78}px;left:calc(${lane / n * 100}% + 2px);width:calc(${100 / n}% - 4px)" draggable="${e.done ? 'false' : 'true'}" data-action="cal-event" data-key="${esc(e.key)}"><b>${esc(shortTime(e.time))}</b> ${esc(e.title)}</button>`; }).join('')}${nowLine}</div>`;
  }).join('');
  return `<div class="wk-scroll"><div class="wk" style="--hp:${HOUR_PX}px">
    <div class="wk-corner"></div>${head}
    <div class="wk-gut ad">All day</div>${allDay}
    <div class="wk-hours">${hours.map(h => `<span style="height:${HOUR_PX}px">${fmtTime(pad(h) + ':00')}</span>`).join('')}</div>${cols}</div></div>`;
}

function agendaHTML(evs) {
  if (!evs.length) return `<div class="empty"><span class="em-ic">${ic('calendar', 22)}</span><b>Nothing scheduled</b>No events in this period.<br><button class="btn sm" data-action="add-task" data-date="${esc(CAL.cursor)}">${ic('plus', 14)} Add event</button></div>`;
  const by = {}; evs.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  return Object.keys(by).sort().map(d => `<div class="divider-h ${dayDiff(d) < 0 ? 'red' : ''}">${dayDiff(d) === 0 ? 'Today · ' : dayDiff(d) === 1 ? 'Tomorrow · ' : ''}${esc(fmtDateLong(d))}<span class="n">${by[d].length}</span></div>${by[d].map(taskRowHTML).join('')}`).join('');
}

function renderDayPanel() {
  const all = calEvents(CAL.sel, CAL.sel), dd = dayDiff(CAL.sel);
  $('#calSide').innerHTML = `<div class="card-head"><div><h2>${dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : esc(parseDay(CAL.sel).toLocaleDateString('en-PH', { weekday: 'long' }))}</h2><p class="sub">${esc(parseDay(CAL.sel).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' }))} · ${plural(all.length, 'event')}</p></div>
    <button class="btn sm primary" data-action="add-task" data-date="${esc(CAL.sel)}">${ic('plus', 14)} Add</button></div>
    ${all.length ? all.map(taskRowHTML).join('') : `<div class="empty"><span class="em-ic">${ic('calendar', 22)}</span><b>Nothing scheduled</b>${dd < 0 ? 'No events on this day.' : 'A free day. Plan a call or a site tour.'}</div>`}`;
}

function calMove(dir) {
  if (CAL.view === 'month') { CAL.cursor = shiftMonth(CAL.cursor, dir); CAL.sel = CAL.cursor === monthStart(todayISO()) ? todayISO() : CAL.cursor; if (CAL.cursor.slice(0, 7) === todayISO().slice(0, 7)) CAL.sel = todayISO(); }
  else if (CAL.view === 'week') { CAL.cursor = addDays(CAL.cursor, 7 * dir); CAL.sel = CAL.cursor; }
  else { CAL.cursor = addDays(CAL.cursor, 30 * dir); CAL.sel = CAL.cursor; }
  renderCalendar();
}

// Move an event to another day by dragging it. Past days are blocked.

function calReschedule(key, date, time) {
  const it = findItem(key); if (!it) return;
  if (date < todayISO()) { toast('Pick today or a later date', { error: true }); return; }
  if (it.kind === 'follow') {
    const l = it.lead, old = l.followUpDate; if (old === date) return;
    patchLead(l, { followUpDate: date }, `Follow-up moved to ${fmtDate(date)}`);
    toast(`Follow-up set for ${fmtDate(date)}`, { undo: () => patchLead(l, { followUpDate: old }, 'Follow-up restored') });
  } else {
    const t = it.task, old = { date: t.date, time: t.time }; if (old.date === date && (time === undefined || old.time === time)) return;
    t.date = date; if (time !== undefined) t.time = time; CAL.sel = date; render();
    api.saveTask(t).then(() => toast(`Moved to ${fmtDateLong(date)}`, { undo: () => { Object.assign(t, old); render(); api.saveTask(t); } })).catch(e => { Object.assign(t, old); render(); toast('Could not move: ' + e.message, { error: true }); });
  }
}

registerRoute({ id: 'calendar', label: 'Calendar', icon: 'calendar', build: buildCalendar, render: renderCalendar, ready: '#calBody',
  onEnter: params => { if (/^\d{4}-\d{2}-\d{2}$/.test(params.date || '')) { CAL.cursor = params.date; CAL.sel = params.date; } if (['month', 'week', 'agenda'].includes(params.view)) CAL.view = params.view; } });

// Drag events on the calendar
document.addEventListener('dragstart', e => { const p = e.target.closest && e.target.closest('[data-action="cal-event"]'); if (!p) return; e.dataTransfer.setData('text/plain', 'ev:' + p.dataset.key); e.dataTransfer.effectAllowed = 'move'; });

const calDrop = e => e.target.closest && e.target.closest('.cal-cell, .wk-col');

document.addEventListener('dragover', e => { const c = calDrop(e); if (!c) return; e.preventDefault(); $$('.cal-cell.drop, .wk-col.drop').forEach(x => x !== c && x.classList.remove('drop')); c.classList.add('drop'); });

document.addEventListener('dragleave', e => { const c = calDrop(e); if (c && !c.contains(e.relatedTarget)) c.classList.remove('drop'); });

document.addEventListener('drop', e => {
  const c = calDrop(e); if (!c) return; e.preventDefault(); c.classList.remove('drop');
  const raw = e.dataTransfer.getData('text/plain'); if (!raw.startsWith('ev:')) return;
  const date = c.dataset.date || c.dataset.action === 'cal-select' && c.dataset.date; let time;
  if (c.classList.contains('wk-col')) { const y = e.clientY - c.getBoundingClientRect().top; const h = Math.min(WK_END - 1, WK_START + Math.floor(y / HOUR_PX)); time = pad(h) + ':00'; }
  calReschedule(raw.slice(3), date, time);
});

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'cal-today': () => { CAL.cursor = todayISO(); CAL.sel = todayISO(); renderCalendar(); },
  'cal-prev': () => calMove(-1),
  'cal-next': () => calMove(1),
  'cal-view': el => { CAL.view = el.dataset.k; if (CAL.view === 'week') CAL.cursor = CAL.sel; if (CAL.view === 'agenda') CAL.cursor = todayISO() > CAL.sel ? CAL.sel : CAL.sel; renderCalendar(); },
  'cal-filter': el => { const k = el.dataset.k; CAL.hide.has(k) ? CAL.hide.delete(k) : CAL.hide.add(k); renderCalendar(); },
  'cal-done': () => { CAL.showDone = !CAL.showDone; renderCalendar(); },
  'cal-select': el => { CAL.sel = el.dataset.date; if (CAL.view === 'month' && CAL.sel.slice(0, 7) !== CAL.cursor.slice(0, 7)) CAL.cursor = CAL.sel; renderCalendar(); },
  'cal-event': el => eventModal(el.dataset.key),
  'cal-slot': el => taskModal(null, null, el.dataset.date, pad(+el.dataset.hour) + ':00'),
  'ev-done': el => { $('#modal').close(); completeItem(el.dataset.key); },
  'ev-reopen': el => { $('#modal').close(); reopenItem(el.dataset.key); },
  'ev-resched': el => { $('#modal').close(); setTimeout(() => rescheduleModal(el.dataset.key), 30); },
  'ev-edit': el => { const t = S.tasks.find(x => x.id === el.dataset.id); $('#modal').close(); if (t) setTimeout(() => taskModal(null, t), 30); },
  'ev-delete': el => { $('#modal').close(); deleteTask(el.dataset.id); },
  'ev-open': el => { $('#modal').close(); openLead(el.dataset.id); }
});
