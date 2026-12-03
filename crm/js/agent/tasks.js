/* ==========================================================
   AGENT · Tasks and follow-ups (shared by the dashboard agenda and the Calendar)
   ========================================================== */
'use strict';

// One shape for every dated item (dashboard agenda + calendar).

const followItem = l => { const d = dayDiff(l.followUpDate); return { key: 'f:' + l.id, kind: 'follow', type: 'Follow-up', lead: l, title: 'Follow up with ' + l.name, date: l.followUpDate, time: '', priority: d < 0 || l.temperature === 'Hot' ? 'High' : 'Normal', d, done: false }; };

const taskItem = t => ({ key: 't:' + t.id, kind: 'task', type: t.type, task: t, lead: t.leadId ? findLead(t.leadId) : null, title: t.title, date: t.date, time: t.time, priority: t.priority, d: dayDiff(t.date), done: !!t.done });

const byWhen = (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '');

function agendaItems() {
  const items = [];
  S.leads.filter(isOpen).forEach(l => { if (l.followUpDate && dayDiff(l.followUpDate) <= 7) items.push(followItem(l)); });
  S.tasks.filter(t => !t.done && dayDiff(t.date) <= 7).forEach(t => items.push(taskItem(t)));
  return items.sort((a, b) => a.d - b.d || (a.time || '99:99').localeCompare(b.time || '99:99'));
}

function taskRowHTML(it) {
  const tt = TASK_TYPES[it.type] || TASK_TYPES.Task, l = it.lead, over = it.d < 0;
  const when = over ? `Overdue · ${fmtDate(it.date)}${it.time ? ' ' + fmtTime(it.time) : ''}` : it.d === 0 ? (it.time ? fmtTime(it.time) : 'Today') : `${fmtDateLong(it.date)}${it.time ? ' · ' + fmtTime(it.time) : ''}`;
  return `<div class="task ${over && !it.done ? 'is-over' : ''} ${it.done ? 'is-done' : ''}">
    <input class="check" type="checkbox" ${it.done ? 'checked' : ''} data-action="${it.done ? 'reopen' : 'complete'}" data-key="${esc(it.key)}" aria-label="${it.done ? 'Reopen' : 'Mark'} “${esc(it.title)}”${it.done ? '' : ' complete'}" data-tip="${it.done ? 'Completed. Click to reopen' : 'Mark as complete'}">
    <span class="t-ic" style="--tc:${tt.color}">${ic(tt.icon, 16)}</span>
    <div style="min-width:0"><div class="t-title">${esc(it.title)}</div>
      <div class="t-meta">${l ? `<button class="linkish" data-action="open-lead" data-id="${esc(l.id)}">${esc(l.name)}</button><span class="sep">·</span>` : ''}<span class="t-when">${esc(when)}</span>${it.priority === 'High' && !it.done ? '<span class="badge red">High</span>' : ''}${it.done ? '<span class="badge green">Done</span>' : ''}<span class="sep">·</span><span>${esc(it.type)}</span></div></div>
    <div class="t-actions">
      ${l && l.phone ? `<a class="icon-act" href="tel:${esc(digits(l.phone))}" aria-label="Call ${esc(l.name)}" data-tip="Call">${ic('phone', 16)}</a><a class="icon-act" target="_blank" rel="noopener" href="${esc(waLink(l.phone))}" aria-label="Message ${esc(l.name)}" data-tip="Message">${ic('chat', 16)}</a>` : ''}
      ${it.kind === 'task' ? `<button class="icon-act" data-action="edit-task" data-id="${esc(it.task.id)}" aria-label="Edit" data-tip="Edit">${ic('edit', 16)}</button>` : ''}${it.done ? '' : `<button class="icon-act" data-action="reschedule" data-key="${esc(it.key)}" aria-label="Reschedule" data-tip="Reschedule">${ic('calendar', 16)}</button>`}
      ${l ? `<button class="icon-act" data-action="open-lead" data-id="${esc(l.id)}" aria-label="View lead details" data-tip="View lead">${ic('eye', 16)}</button>` : ''}
    </div></div>`;
}

function findItem(key) {
  if (key.startsWith('f:')) { const l = findLead(key.slice(2)); return l && { kind: 'follow', lead: l }; }
  const t = S.tasks.find(x => x.id === key.slice(2)); return t && { kind: 'task', task: t, lead: t.leadId ? findLead(t.leadId) : null };
}

async function completeItem(key) {
  const it = findItem(key); if (!it) return;
  if (it.kind === 'follow') {
    const l = it.lead, old = l.followUpDate;
    patchLead(l, { followUpDate: '' }, 'Follow-up completed', 'Other');
    toast(`Follow-up with ${l.name} done`, { undo: () => patchLead(l, { followUpDate: old }, 'Follow-up reopened') });
  } else {
    const t = it.task; t.done = true; render();
    try { await api.saveTask(t); } catch (e) { t.done = false; render(); toast('Could not update task', { error: true }); return; }
    if (it.lead) patchLead(it.lead, {}, `Completed: ${t.title}`, ['Call', 'Message', 'Meeting'].includes(t.type) ? t.type : t.type === 'Viewing' ? 'Site Visit' : 'Other');
    toast('Task completed', { undo: async () => { t.done = false; render(); await api.saveTask(t); } });
  }
}

function rescheduleModal(key) {
  const it = findItem(key); if (!it) return;
  const isTask = it.kind === 'task', cur = isTask ? it.task.date : it.lead.followUpDate || iso(Date.now() + DAY);
  const name = isTask ? it.task.title : `follow-up with ${it.lead.name}`;
  openModal('Reschedule', `<p class="muted" style="margin-bottom:14px">${esc(name)}</p>
    <div class="quick-dates">${[['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]].map(([l, n]) => `<button type="button" class="chip" data-action="quick-date" data-days="${n}">${l}</button>`).join('')}</div>
    <div class="grid2"><div class="field"><label for="rs-date">Date</label><input id="rs-date" name="date" type="date" min="${todayISO()}" value="${esc(cur < todayISO() ? todayISO() : cur)}"></div>
    ${isTask ? `<div class="field"><label for="rs-time">Time</label><input id="rs-time" name="time" type="time" value="${esc(it.task.time || '')}"></div>` : ''}</div>`, 'Save', form => {
    const v = Object.fromEntries(new FormData(form));
    if (!v.date) return false;
    if (isTask) { const t = it.task, old = { date: t.date, time: t.time }; t.date = v.date; t.time = v.time || ''; render(); api.saveTask(t).then(() => toast('Task rescheduled', { undo: () => { Object.assign(t, old); render(); api.saveTask(t); } })).catch(() => toast('Could not save', { error: true })); }
    else { const l = it.lead, old = l.followUpDate; patchLead(l, { followUpDate: v.date }, `Follow-up moved to ${fmtDate(v.date)}`); toast(`Follow-up set for ${fmtDate(v.date)}`, { undo: () => patchLead(l, { followUpDate: old }, 'Follow-up restored') }); }
  });
}

function taskModal(leadId, edit = null, date = '', time = '') {
  const sel = edit ? edit.leadId : leadId;
  const leads = S.leads.filter(l => isOpen(l) || l.id === sel).sort((a, b) => a.name.localeCompare(b.name));
  const v0 = edit || { type: 'Call', priority: 'Normal', title: '', date: date || todayISO(), time };
  openModal(edit ? 'Edit event' : 'Add event', `
    <div class="grid2">
      <div class="field"><label for="tk-type">Type</label><select id="tk-type" name="type">${opt(['Call', 'Message', 'Meeting', 'Viewing', 'Task', 'Reminder'], v0.type)}</select></div>
      <div class="field"><label for="tk-pri">Priority</label><select id="tk-pri" name="priority">${opt(['High', 'Normal', 'Low'], v0.priority || 'Normal')}</select></div>
    </div>
    <div class="field"><label for="tk-title">What needs to be done? *</label><input id="tk-title" name="title" maxlength="140" placeholder="e.g. Confirm site tour attendance" value="${esc(v0.title)}"><span class="err"></span></div>
    <div class="field"><label for="tk-lead">Related lead</label><select id="tk-lead" name="leadId"><option value="">None</option>${leads.map(l => `<option value="${esc(l.id)}" ${l.id === sel ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="tk-date">Date</label><input id="tk-date" name="date" type="date" ${edit ? '' : `min="${todayISO()}"`} value="${esc(v0.date)}"></div>
    <div class="field"><label for="tk-time">Time (optional)</label><input id="tk-time" name="time" type="time" value="${esc(v0.time || '')}"></div></div>`, edit ? 'Save changes' : 'Save event', form => {
    const v = Object.fromEntries(new FormData(form));
    if (!fieldErr(form, 'title', v.title.trim() ? '' : 'Describe the event')) return false;
    const fields = { type: v.type, leadId: v.leadId, title: v.title.trim(), date: v.date || todayISO(), time: v.time || '', priority: v.priority };
    if (edit) {
      const old = { ...edit }; Object.assign(edit, fields); render();
      api.saveTask(edit).then(() => toast('Event updated', { undo: () => { Object.assign(edit, old); render(); api.saveTask(edit); } })).catch(e => { Object.assign(edit, old); render(); toast('Could not save: ' + e.message, { error: true }); });
      return;
    }
    const task = { id: uid('T'), ...fields, done: false };
    S.tasks.push(task); render();
    (async () => {
      try { const saved = await api.saveTask(task); if (saved && saved.id) task.id = saved.id; toast('Event added'); }
      catch (e) { S.tasks = S.tasks.filter(t => t !== task); render(); toast('Could not save event: ' + e.message, { error: true }); }
    })();
  });
}

async function deleteTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (!await confirmDialog({ title: 'Delete this event?', message: `“${t.title}” will be removed from your calendar.`, confirm: 'Delete', danger: true })) return;
  S.tasks = S.tasks.filter(x => x !== t); render();
  try { await api.deleteTask(id); toast('Event deleted', { undo: async () => { S.tasks.push(t); render(); try { await api.saveTask(t); } catch { /* shown on next refresh */ } } }); }
  catch (e) { S.tasks.push(t); render(); toast('Could not delete: ' + e.message, { error: true }); }
}

async function reopenItem(key) {
  const it = findItem(key); if (!it || it.kind !== 'task') return;
  it.task.done = false; render();
  try { await api.saveTask(it.task); toast('Event reopened'); } catch (e) { it.task.done = true; render(); toast('Could not update', { error: true }); }
}

function eventModal(key) {
  const it = findItem(key); if (!it) return;
  const t = it.kind === 'task' ? taskItem(it.task) : followItem(it.lead), tt = TASK_TYPES[t.type] || TASK_TYPES.Task, l = t.lead;
  const when = `${fmtDateLong(t.date)}${t.time ? ' · ' + fmtTime(t.time) : ' · All day'}`;
  openModal(t.title, `
    <div class="ev-meta"><span class="t-ic" style="--tc:${tt.color}">${ic(tt.icon, 16)}</span><div><b>${esc(t.type)}</b><div class="muted">${esc(when)}</div></div></div>
    <div class="ev-badges">${t.d < 0 && !t.done ? '<span class="badge red">Overdue</span>' : ''}${t.priority === 'High' ? '<span class="badge red">High priority</span>' : t.priority === 'Low' ? '<span class="badge">Low priority</span>' : ''}${t.done ? '<span class="badge green">Completed</span>' : ''}</div>
    ${l ? `<div class="ev-lead"><span class="avatar" style="width:34px;height:34px;font-size:12px;background:var(--hover);color:var(--ink-2)">${esc(initials(l.name))}</span><div style="flex:1;min-width:0"><b>${esc(l.name)}</b><div class="muted" style="font-size:var(--fs-sm)">${esc(l.stage)} · ${esc(l.phone || l.email || '')}</div></div>${l.phone ? `<a class="icon-act" href="tel:${esc(digits(l.phone))}" aria-label="Call" data-tip="Call">${ic('phone', 16)}</a><a class="icon-act" target="_blank" rel="noopener" href="${esc(waLink(l.phone))}" aria-label="Message" data-tip="Message">${ic('chat', 16)}</a>` : ''}</div>` : ''}
    <div class="ev-actions">
      ${t.done ? (t.kind === 'task' ? `<button class="btn sm" data-action="ev-reopen" data-key="${esc(key)}">${ic('undo', 14)} Reopen</button>` : '') : `<button class="btn sm primary" data-action="ev-done" data-key="${esc(key)}">${ic('tick', 14)} Mark done</button><button class="btn sm" data-action="ev-resched" data-key="${esc(key)}">${ic('calendar', 14)} Reschedule</button>`}
      ${t.kind === 'task' ? `<button class="btn sm" data-action="ev-edit" data-id="${esc(t.task.id)}">${ic('edit', 14)} Edit</button><button class="btn sm danger" data-action="ev-delete" data-id="${esc(t.task.id)}">${ic('trash', 14)} Delete</button>` : ''}
      ${l ? `<button class="btn sm ghost" data-action="ev-open" data-id="${esc(l.id)}">View lead ${ic('arrowR', 14)}</button>` : ''}
    </div>`, '');
}

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'add-task': el => taskModal(el.dataset.lead, null, el.dataset.date || ''),
  'edit-task': el => { const t = S.tasks.find(x => x.id === el.dataset.id); if (t) taskModal(null, t); },
  'reopen': el => reopenItem(el.dataset.key),
  'complete': el => completeItem(el.dataset.key),
  'reschedule': el => rescheduleModal(el.dataset.key),
  'quick-date': el => { $('[name=date]', $('#modal')).value = iso(Date.now() + (+el.dataset.days) * DAY); }
});
