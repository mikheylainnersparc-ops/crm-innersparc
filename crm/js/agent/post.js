/* ==========================================================
   AGENT · Post (compose, schedule and track Facebook Page posts)
   ========================================================== */
'use strict';

const MSG_PROJECTS = () => [...new Set(S.leads.map(l => l.project).filter(Boolean))];

const PO = { f: 'all' };

const PO_BADGE = { Published: '<span class="badge green">Published</span>', Scheduled: '<span class="badge blue">Scheduled</span>', Draft: '<span class="badge">Draft</span>' };

function buildPost() {
  $('#main').innerHTML = `<div class="page">${pageHead('Post', 'Compose, schedule and track Facebook Page posts.', `<button class="btn primary" data-action="po-new">${ic('plus', 16)} New post</button>`)}
    <div class="card" style="padding:0"><div class="as-bar"><div class="seg" id="poSeg" role="group" aria-label="Filter posts"></div><span class="muted" id="poCount"></span></div><div id="poList"></div></div></div>`;
}

function renderPost() {
  const cnt = k => S.posts.filter(p => p.status === k).length;
  $('#poSeg').innerHTML = [['all', 'All'], ['Published', 'Published'], ['Scheduled', 'Scheduled'], ['Draft', 'Drafts']].map(([k, l]) => `<button data-action="po-filter" data-k="${k}" aria-pressed="${PO.f === k}">${l}${k === 'all' ? '' : ` <small>${cnt(k)}</small>`}</button>`).join('');
  const list = S.posts.filter(p => PO.f === 'all' || p.status === PO.f).sort((a, b) => b.when.localeCompare(a.when));
  $('#poCount').textContent = plural(list.length, 'post');
  $('#poList').innerHTML = list.length ? list.map(p => `<div class="po-row"><span class="t-ic" style="--tc:#1877f2">${ic('doc', 16)}</span>
    <div class="po-main"><b>${esc(p.project || 'General')}</b><p>${esc(p.caption)}</p><small>${p.status === 'Published' ? 'Published ' + ago(p.when) : p.status === 'Scheduled' ? 'Goes out ' + esc(fmtDateLong(p.when.slice(0, 10))) + ' · ' + esc(fmtTime(p.when.slice(11, 16))) : 'Not scheduled'}${p.image ? ' · ' + ic('doc', 12) + ' ' + esc(p.image) : ''}</small></div>
    <div class="po-act">${PO_BADGE[p.status]}${p.status !== 'Published' ? `<button class="icon-act" data-action="po-edit" data-id="${esc(p.id)}" aria-label="Edit post" data-tip="Edit">${ic('edit', 16)}</button>` : ''}<button class="icon-act" data-action="po-del" data-id="${esc(p.id)}" aria-label="Delete post" data-tip="Delete">${ic('trash', 16)}</button></div></div>`).join('')
    : `<div class="empty"><span class="em-ic">${ic('doc', 22)}</span><b>No posts here</b>Write your first post to share a listing.<br><button class="btn sm" data-action="po-new">${ic('plus', 14)} New post</button></div>`;
}

const previewHTML = (cap, proj, img) => `<div class="fb-prev"><div class="fb-h"><span class="avatar" style="width:34px;height:34px;font-size:11px">IS</span><div><b>Inner SPARC Realty</b><small>Just now · Public</small></div></div><p>${esc(cap) || '<span class="muted">Your caption appears here…</span>'}</p><div class="fb-img">${img ? esc(img) : esc(proj || 'Add a photo')}</div></div>`;

function postModal(edit) {
  const p = edit || { project: '', caption: '', image: '', status: 'Draft', when: '' };
  const d = p.when ? p.when.slice(0, 10) : '', t = p.when ? p.when.slice(11, 16) : '';
  openModal(edit ? 'Edit post' : 'New post', `<div class="po-grid"><div>
    <div class="field"><label for="po-proj">Project</label><select id="po-proj" name="project" data-prev><option value="">General</option>${MSG_PROJECTS().map(x => `<option ${x === p.project ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
    <div class="field"><label for="po-cap">Caption *</label><textarea id="po-cap" class="input" name="caption" rows="6" maxlength="500" data-prev placeholder="Share the headline, price range and how to inquire.">${esc(p.caption)}</textarea><div class="muted" style="font-size:var(--fs-sm);text-align:right"><span id="po-n">${p.caption.length}</span>/500</div><span class="err"></span></div>
    <div class="field"><label for="po-img">Photo</label><input id="po-img" name="image" type="file" accept="image/*" data-prev></div>
    <div class="grid2"><div class="field"><label for="po-d">Date</label><input id="po-d" name="date" type="date" min="${todayISO()}" value="${esc(d)}"></div><div class="field"><label for="po-t">Time</label><input id="po-t" name="time" type="time" value="${esc(t)}"></div></div>
    <p class="muted" style="font-size:var(--fs-sm)">Pick a date and time to schedule. Leave empty to save a draft or choose Post now.</p></div>
    <div><div class="muted" style="font-size:12px;margin-bottom:6px;font-weight:600">PREVIEW</div><div id="po-prev">${previewHTML(p.caption, p.project, p.image)}</div></div></div>`, 'Save', form => {
    const v = Object.fromEntries(new FormData(form));
    if (!fieldErr(form, 'caption', v.caption.trim() ? '' : 'Write a caption')) return false;
    const file = form.elements.image.files[0];
    const when = v.date ? `${v.date}T${v.time || '09:00'}` : '';
    const rec = { ...(edit || { id: uid('P') }), project: v.project, caption: v.caption.trim(), image: file ? file.name : (edit && edit.image) || '', status: when ? 'Scheduled' : 'Draft', when: when || new Date().toISOString() };
    savePost(rec, !!edit, when ? 'Post scheduled' : 'Draft saved');
  });
  $('#modal').dataset.wide = '1';
  const foot = $('#modal .modal-foot'); const now = document.createElement('button'); now.type = 'button'; now.className = 'btn'; now.textContent = 'Post now';
  now.onclick = () => { const f = $('#modal form'), v = Object.fromEntries(new FormData(f)); if (!fieldErr(f, 'caption', v.caption.trim() ? '' : 'Write a caption')) return; const file = f.elements.image.files[0];
    savePost({ ...(edit || { id: uid('P') }), project: v.project, caption: v.caption.trim(), image: file ? file.name : (edit && edit.image) || '', status: 'Published', when: new Date().toISOString() }, !!edit, 'Posted to your Page'); $('#modal').close(); };
  foot.insertBefore(now, foot.lastElementChild);
}

async function savePost(rec, exists, msg) {
  const prev = S.posts.slice(); const i = S.posts.findIndex(x => x.id === rec.id); if (i >= 0) S.posts[i] = rec; else S.posts.unshift(rec); render();
  try { await api.savePost(rec); toast(msg); } catch (e) { S.posts = prev; render(); toast('Could not save: ' + e.message, { error: true }); }
}

async function deletePost(id) {
  const p = S.posts.find(x => x.id === id); if (!p) return;
  if (!await confirmDialog({ title: 'Delete this post?', message: p.status === 'Published' ? 'This removes it from your history here. It stays on Facebook.' : 'This cannot be undone.', confirm: 'Delete', danger: true })) return;
  S.posts = S.posts.filter(x => x !== p); render();
  try { await api.deletePost(id); toast('Post deleted', { undo: () => savePost(p, true, 'Post restored') }); }
  catch (e) { S.posts.push(p); render(); toast('Could not delete: ' + e.message, { error: true }); }
}

registerRoute({ id: 'post', label: 'Post', icon: 'doc', build: buildPost, render: renderPost, ready: '#poList' });

// Live preview while typing in the post dialog
document.addEventListener('input', e => {
  if (e.target.hasAttribute && e.target.hasAttribute('data-prev') && $('#po-prev')) { const f = e.target.form, img = f.elements.image.files[0]; $('#po-n').textContent = f.elements.caption.value.length; $('#po-prev').innerHTML = previewHTML(f.elements.caption.value, f.elements.project.value, img && img.name); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'po-img' && $('#po-prev')) e.target.dispatchEvent(new Event('input', { bubbles: true }));
});

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'po-new': () => postModal(),
  'po-edit': el => postModal(S.posts.find(p => p.id === el.dataset.id)),
  'po-del': el => deletePost(el.dataset.id),
  'po-filter': el => { PO.f = el.dataset.k; renderPost(); }
});
