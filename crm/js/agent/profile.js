/* ==========================================================
   AGENT + ADMIN · My profile (photo, cover, account details, password)
   Opened from the user menu. Not listed in the sidebar (hidden route).
   ========================================================== */
'use strict';

// Reads a picture, shrinks it and returns a data URL. Your backend can also take a normal upload instead.
function readImage(file, maxW, maxH) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Choose an image file.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('The image is larger than 8 MB.'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, maxW / img.width, maxH / img.height), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
}

function buildProfile() {
  $('#main').innerHTML = `<div class="page">${pageHead('My profile', 'Manage your account details and sign-in password.', `<button class="btn" data-action="pf-back">${ic('chevL', 16)} Back</button>`)}
    <div id="pfBody"></div>
    <input type="file" id="pfAvatarIn" accept="image/*" hidden><input type="file" id="pfCoverIn" accept="image/*" hidden></div>`;
}

function renderProfile() {
  const m = S.me, cover = m.cover ? `style="background-image:url('${m.cover}')"` : '';
  $('#pfBody').innerHTML = `
    <section class="card pf-hero">
      <div class="pf-cover ${m.cover ? 'has-img' : ''}" ${cover}>
        <div class="pf-cover-btns"><button class="btn sm" data-action="pf-cover">${ic('doc', 14)} Change cover</button>${m.cover ? `<button class="btn sm" data-action="pf-cover-remove">Remove</button>` : ''}</div>
      </div>
      <div class="pf-bar"></div>
      <div class="pf-id">
        <div class="pf-avatar-wrap"><span class="avatar pf-avatar ${m.avatar ? 'has-img' : ''}" id="pfAvatar" ${m.avatar ? `style="background-image:url('${m.avatar}')"` : ''}>${m.avatar ? '' : esc(initials(m.name))}</span>
          <button class="pf-cam" data-action="pf-avatar" aria-label="Change profile photo" data-tip="Change photo" data-ic="doc" data-s="14"></button></div>
        <div><h2>${esc(m.name)}</h2><span class="badge green">${esc(m.role || 'Agent')}</span><p class="muted">${esc(m.email || '')}</p>
          ${m.avatar ? `<button class="link-btn" data-action="pf-avatar-remove">Remove photo</button>` : ''}</div>
      </div>
    </section>
    <div class="pf-grid">
      <section class="card pad"><h3>Account details</h3><p class="muted">Update your email address and username. Your name and role are managed by your administrator.</p>
        <form id="pfForm" novalidate>
          <div class="field"><label for="pf-name">Full name</label><input id="pf-name" class="input" value="${esc(m.name)}" disabled></div>
          <div class="field"><label for="pf-role">Account role</label><input id="pf-role" class="input" value="${esc(m.role || 'Agent')}" disabled></div>
          <div class="field"><label for="pf-email">Email address</label><input id="pf-email" name="email" type="email" class="input" value="${esc(m.email || '')}" autocomplete="email"><span class="err"></span></div>
          <div class="field"><label for="pf-user">Username</label><input id="pf-user" name="username" class="input" value="${esc(m.username || '')}" autocomplete="username"><span class="err"></span><small class="hint">3-40 letters, numbers, dots, underscores or hyphens. You may leave this blank to sign in using your email.</small></div>
          <button class="btn primary" type="submit">Save changes</button>
        </form></section>
      <section class="card pad"><h3>Change password</h3><p class="muted">Enter your current password and choose a new one (a 4-digit PIN).</p>
        <form id="pwForm" novalidate>
          <div class="field"><label for="pw-cur">Current password</label><input id="pw-cur" name="current" type="password" class="input" autocomplete="current-password"><span class="err"></span></div>
          <div class="field"><label for="pw-new">New password</label><input id="pw-new" name="next" type="password" class="input" autocomplete="new-password"><span class="err"></span></div>
          <div class="field"><label for="pw-cf">Confirm new password</label><input id="pw-cf" name="confirm" type="password" class="input" autocomplete="new-password"><span class="err"></span><small class="hint">You will sign in again after changing your password.</small></div>
          <button class="btn primary" type="submit">Update password</button>
        </form></section>
    </div>`;
}

async function saveProfile(patch, okMsg) {
  const before = { ...S.me };
  Object.assign(S.me, patch); renderChrome(); if (UI.route === 'profile') renderProfile();
  try {
    const saved = await api.saveProfile(patch);
    if (saved && typeof saved === 'object' && saved.name) Object.assign(S.me, saved);
    renderChrome(); if (UI.route === 'profile') renderProfile();
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    S.me = before; renderChrome(); if (UI.route === 'profile') renderProfile();
    toast('Could not save: ' + e.message, { error: true }); return false;
  }
}

const pickImage = async (input, key, w, h) => {
  const f = input.files[0]; input.value = ''; if (!f) return;
  try { await saveProfile({ [key]: await readImage(f, w, h) }, key === 'cover' ? 'Cover updated' : 'Profile photo updated'); }
  catch (e) { toast(e.message, { error: true }); }
};

document.addEventListener('change', e => {
  if (e.target.id === 'pfAvatarIn') pickImage(e.target, 'avatar', 320, 320);
  if (e.target.id === 'pfCoverIn') pickImage(e.target, 'cover', 1400, 360);
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'pfForm') {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f)), email = v.email.trim(), username = v.username.trim();
    const ok = [fieldErr(f, 'email', /^\S+@\S+\.\S+$/.test(email) ? '' : 'Enter a valid email address'),
      fieldErr(f, 'username', !username || /^[A-Za-z0-9._-]{3,40}$/.test(username) ? '' : 'Use 3-40 letters, numbers, dots, underscores or hyphens')];
    if (ok.includes(false)) return;
    await saveProfile({ email, username }, 'Profile saved');
  }
  if (f.id === 'pwForm') {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const ok = [fieldErr(f, 'current', v.current ? '' : 'Enter your current password'),
      fieldErr(f, 'next', /^\d{4}$/.test(v.next) ? '' : 'Use exactly 4 digits'),
      fieldErr(f, 'confirm', v.confirm === v.next ? '' : 'The passwords do not match')];
    if (ok.includes(false)) return;
    const btn = $('button[type=submit]', f); btn.disabled = true;
    try { await api.changePassword(v.current, v.next); toast('Password updated. Signing you out...'); setTimeout(signOut, 1400); }
    catch (err) { fieldErr(f, 'current', err.message); btn.disabled = false; }
  }
});

registerRoute({ id: 'profile', label: 'My profile', icon: 'users', hidden: true, build: buildProfile, render: renderProfile, ready: '#pfBody' });

// Click actions: any element with data-action="<key>" calls the matching function.
Object.assign(ACTIONS, {
  'pf-back': () => (history.length > 1 ? history.back() : go('dashboard')),
  'pf-avatar': () => $('#pfAvatarIn').click(),
  'pf-cover': () => $('#pfCoverIn').click(),
  'pf-cover-remove': () => saveProfile({ cover: '' }, 'Cover removed'),
  'pf-avatar-remove': () => saveProfile({ avatar: '' }, 'Photo removed')
});
