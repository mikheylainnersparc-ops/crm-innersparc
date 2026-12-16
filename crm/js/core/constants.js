/* ==========================================================
   Constants and default lists (stages, temperatures, sources, task types, help text)
   ========================================================== */
'use strict';

const STAGES = ['Inquiry Stage', 'Qualifying Stage', 'Presentation Stage', 'Site Tour', 'Closed Sales'];

let LOST = 'Closed Lost';

const ALL_STAGES = [...STAGES, LOST];

const STAGE_COLOR = { 'Inquiry Stage': '#2a2f94', 'Qualifying Stage': '#5a60b8', 'Presentation Stage': '#ee8a2c', 'Site Tour': '#4f9a63', 'Closed Sales': '#1c8a4f', 'Closed Lost': '#d23f57' };

// Recruitment funnel (people applying to become agents). Keep the names in sync with map.ts and the crm_recruits table.
const RECRUIT_STAGES = ['New Applicant', 'Contacted', 'Interview', 'Training', 'Onboarded'];

const RECRUIT_LOST = 'Not Proceeding';

const ALL_RECRUIT_STAGES = [...RECRUIT_STAGES, RECRUIT_LOST];

const RECRUIT_COLOR = { 'New Applicant': '#2a2f94', 'Contacted': '#5a60b8', 'Interview': '#ee8a2c', 'Training': '#4f9a63', 'Onboarded': '#1c8a4f', 'Not Proceeding': '#d23f57' };

const RECRUIT_SOURCES = ['Facebook Page', 'Referral', 'Job post', 'Event', 'Walk-in', 'Website', 'Other'];

const RECRUIT_EXPERIENCE = ['No experience', 'Sales, not real estate', 'Real estate agent', 'Licensed broker'];

const TEMPS = ['Hot', 'Warm', 'Cold'];

const TEMP_COLOR = { Hot: 'var(--hot)', Warm: 'var(--warm)', Cold: 'var(--cold)' };

const SOURCES = ['Facebook Page', 'Paid Ad', 'Organic', 'Referral', 'Walk-in', 'Website'];

const PROJECTS = ['Lancaster New City', 'Elisa Homes', 'Southdale Villas', 'Pleasantfields', 'Kaia Homes', 'Monte Royale', 'Sapphire Residences'];

const ACT_TYPES = ['Call', 'Message', 'Email', 'Meeting', 'Presentation', 'Site Visit', 'Other'];

const ACT_EMOJI = { Call: '📞', Message: '💬', Email: '✉️', Meeting: '🤝', Presentation: '📊', 'Site Visit': '🏠', Other: '📝', System: '⚡' };

const TASK_TYPES = {
  'Follow-up': { icon: 'clock', color: 'var(--navy)', group: 'calls' },
  Call: { icon: 'phone', color: 'var(--blue)', group: 'calls' },
  Message: { icon: 'chat', color: 'var(--blue)', group: 'calls' },
  Meeting: { icon: 'users', color: '#7a4fd0', group: 'meetings' },
  Viewing: { icon: 'home', color: 'var(--green)', group: 'meetings' },
  Task: { icon: 'check', color: 'var(--amber)', group: 'tasks' },
  Reminder: { icon: 'bell', color: 'var(--amber)', group: 'tasks' }
};

let COMMISSION_RATE = 0.03;

const DAY = 864e5;

const TIPS = [
  'Reply to new leads within 5 minutes. Speed is the biggest conversion lever.',
  'Leads quiet for 3+ days cool fast. A short check-in beats a long pitch.',
  'Always set the next follow-up date before you leave a lead record.',
  'Site tours convert best when you confirm the day before.',
  'Ask one qualifying question per message: budget, timeline or financing.'
];

const SPARKY = [
  { q: 'How do I add a lead?', a: 'Click “Add lead” on the dashboard or Leads page, or press N. A name plus a phone or email is required.' },
  { q: 'What is the difference between “My leads” and the lead pool?', a: 'My leads are assigned to you and drive every number on your dashboard. The pool is organization-wide unassigned leads. Claim one to move it into your pipeline.' },
  { q: 'How is projected commission calculated?', a: 'Purchase budget of your open and won leads multiplied by 3%.' },
  { q: 'How is the funnel conversion % calculated?', a: 'Leads that reached a stage (in it or any later stage) divided by leads that reached the previous stage.' },
  { q: 'Why is a lead in “Needs attention”?', a: 'Each lead lists its reason: overdue follow-up, client waiting for your reply, a hot lead untouched, or several quiet days.' },
  { q: 'Keyboard shortcuts', a: '“/” focuses search, “N” opens Add lead, “Esc” closes panels.' }
];

// Lookup lists come from the backend (workspace.lookups). The values above are only defaults.
// Arrays and objects are updated in place so every file keeps seeing the latest values.
function applyLookups(lk) {
  if (!lk) return;
  const setArr = (arr, v) => { if (Array.isArray(v) && v.length) arr.splice(0, arr.length, ...v); };
  if (Array.isArray(lk.stages) && lk.stages.length) { setArr(STAGES, lk.stages.filter(s => s !== lk.lostStage)); if (lk.lostStage) LOST = lk.lostStage; ALL_STAGES.splice(0, ALL_STAGES.length, ...STAGES, LOST); }
  setArr(TEMPS, lk.temperatures); setArr(SOURCES, lk.sources); setArr(PROJECTS, lk.projects);
  if (typeof lk.commissionRate === 'number') COMMISSION_RATE = lk.commissionRate;
}
