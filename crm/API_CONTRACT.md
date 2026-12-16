# API contract

The front end only talks to the backend through `js/core/api.js`, which calls `CRM_TRANSPORT.call(op, params)`.
Each operation below has a name (used in `js/config.js`), a REST route (editable in `config.endpoints`) and, for Apps Script, a server function that receives `(token, params)`.

## Conventions
- **Auth:** every request except `login`, `requestPasswordReset`, `sendSupportMessage` sends `Authorization: Bearer <token>` (REST) or the token as first argument (Apps Script). HTTP 401, or `{ok:false, code:'unauthorized'}`, signs the user out.
- **Envelope:** return either raw JSON, `{ok:true, data}` or `{ok:false, error:"message"}`. The `error` text is shown to the user.
- **Ids:** string. For new records the front end creates a temporary id; return `{ id: "real-id" }` from save calls and it replaces the temporary one.
- **Dates:** `YYYY-MM-DD`. Timestamps: ISO 8601. Times: `HH:mm`. Money: numbers (PHP).
- **Security:** the UI hides admin screens for agents, but this is cosmetic. The server must enforce: agents see and change only their own records; `/admin/*` requires an Admin token.

## Auth
| op | body | returns |
|---|---|---|
| `login` | `{username, password}` | `{token, user:{name,email,role:'Agent'\|'Admin'}}`. The server decides the role from the account (reshape in `config.auth.mapLoginResponse`) |
| `logout` | none | anything |
| `requestPasswordReset` | `{email}` | anything |
| `sendSupportMessage` | `{kind:'help'\|'report', message}` | anything |

## Agent workspace
| op | REST default | params | returns |
|---|---|---|---|
| `loadWorkspace` | `GET /workspace` | none | workspace object (below) |
| `saveLead` | `PUT /leads/:id` | `body` lead, optional `activity {type,text}` | saved lead |
| `addLead` | `POST /leads` | `body` lead | `{id}` |
| `getLeadActivities` | `GET /leads/:id/activities` | `id` | `[{id,type,text,at}]` |
| `claimLead` | `POST /leads/:id/claim` | `id` | the lead, now assigned to the caller (error if already taken) |
| `requestTransfer` | `POST /leads/:id/transfer` | `id`, body `{to, reason}` | anything |
| `saveRecruit` | `PUT /recruits/:id` | changed recruit fields, optional `activity {type,text}`. Creates the recruit when the id is new | `{id}` |
| `saveTask` / `deleteTask` | `PUT`/`DELETE /tasks/:id` | task | `{id}` |
| `saveCase` | `PUT /aftersales/:id` | case | `{id}` |
| `savePost` / `deletePost` | `PUT`/`DELETE /posts/:id` | post | `{id}` |
| `loadConversations` | `GET /conversations` | query `{page}` (optional) | `{convos:[...], pages:[{id,name}]}` or just the array |
| `saveConversation` | `PUT /conversations/:id` | conversation (unread flag, `profileLink`) | `{id}` |
| `sendMessage` | `POST /conversations/:id/messages` | body `{pageId, text, attachments:[{name,size,type}]}` | the saved message. Send to Meta here; files need a real upload (multipart or a separate upload route), the demo only records names |
| `saveEmail` / `deleteEmail` | `PUT`/`DELETE /emails/:id` | email campaign `{id, subject, body, audience, spec, to, leadId, recipients, opened, status:'Sent'\|'Draft'\|'Scheduled'\|'Failed', at}`. Resolve `spec` on the server; the backend should own `opened` tracking | `{id}` |
| `loadEmailReplies` | `GET /emails/replies` | none | `[{id, client, email, leadId, repliedTo, lastMessage, lastReply, thread:[{from:'me'\|'them',text,at}]}]` |
| `saveProfile` | `PUT /profile` | `{email, username, avatar, cover}` (any subset; avatar/cover are image URLs or data URLs, empty string removes) | the updated `me` |
| `changePassword` | `POST /profile/password` | `{current, next}` | anything. Reject a wrong `current` with `{ok:false,error}`; the app signs the user out afterwards |
| `saveReport` | `PUT /support-reports/:id` | report | `{id}` |

### Workspace object
```
{
  me: { name, email, role, username, avatar, cover },
  lookups: { stages:[...], lostStage:"Closed Lost", temperatures:[...], sources:[...], projects:[...], commissionRate:0.03 },  // optional
  leads: [ { id, name, email, phone, temperature, stage, budget, source, project, agent, createdAt,
             followUpDate, notes, lastActivityAt, awaitingReply, activities:[] } ],
  unassigned: [lead], unassignedCount: 0,
  tasks:  [ { id, type, leadId, title, date, time, priority, done } ],
  recruits: [ { id, name, phone, email, area, experience, source, stage, recruiter, followUpDate, notes, createdAt, lastActivityAt, activities:[] } ],
  cases:  [...], posts: [...],
  convos: [ { id, pageId, name, channel:'Messenger', leadId, unread, profileLink, messages:[{id,from:'me'|'them',text,at,attachments?}] } ],
  pages:  [ { id, name } ],           // Facebook Pages the user can reply as
  emails: [...], replies: [...],
  agents: ["Name", ...]
}
```
The exact fields of `cases`, `posts`, `convos`, `emails` match the sample data in `js/demo/seed-agent.js`: copy that shape.
Agents receive only their own leads; admins receive all.

## Admin only
| op | REST default | returns |
|---|---|---|
| `loadAdminData` | `GET /admin/overview` | `{agentsDir:[...], admins:[...], reports:[...]}` (shapes in `js/demo/seed-admin.js`) |
| `saveAgent` | `PUT /admin/agents/:id` | `{id}` |
| `saveAdmin` | `PUT /admin/admins/:id` | `{id}` |
| `deleteAdmin` | `DELETE /admin/admins/:id` | `{id}` |

Technical reports are edited with `saveReport` (admins may update any report).
Google Analytics on the admin dashboard still shows sample numbers: feed it from GA4 in `js/admin/analytics.js`.

## Supabase implementation
The `crm-api` Edge Function implements every route in `js/config.js > endpoints` plus `/auth/*`, `/support/messages` and `/admin/*`. Conversations and posts return 501 until a Facebook source is connected. `PUT /emails/:id` may return `{id, notice}`; the UI shows `notice` as the toast.

## Messenger (Supabase backend)
- `GET /conversations` -> `{ convos, pages, connected }`. A convo is `{ id, pageId, name, unread, leadId, profileLink, lastCustomerAt, messages: [{ id, from: 'me'|'them', text, at, by }] }`.
- `PUT /conversations/:id` accepts `unread`, `profileLink`, `leadId`.
- `POST /conversations/:id/messages` body `{ text, attachments: [{ name, type, data }] }` (`data` is the file as base64; up to 5 files, 5 MB each, 10 MB total). Sent as a normal reply within 24 h of `lastCustomerAt`, with the `HUMAN_AGENT` tag from 24 h to 7 days, rejected after 7 days.
- `GET|POST /webhook/meta` is called by Meta (no session; the request signature is checked with `META_APP_SECRET`).
