/* ==========================================================
   Session: who is signed in (role decides which features show)
   ========================================================== */
'use strict';

const SESSION = (typeof CRM_AUTH !== 'undefined' && CRM_AUTH.get()) || {};
const IS_ADMIN = SESSION.role === 'Admin';
// Admins assign leads; agents claim them.
const CLAIM = IS_ADMIN ? 'Assign' : 'Claim';
