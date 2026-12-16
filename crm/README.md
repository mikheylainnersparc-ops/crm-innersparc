# Inner Sparc CRM

Plain HTML, CSS and JavaScript. No build step. Open `login.html` (or serve the folder with VS Code Live Server).
Demo logins: **agent / agent123** and **admin / admin123**. Data is saved in the browser until you connect a backend.

## Where to change things

| I want to change... | Edit |
|---|---|
| An **agent** feature (Dashboard, Leads, Recruitment, Aftersales, Calendar, Post, Inbox, Emails, Reports, My profile) | `js/agent/<feature>.js` and `css/agent.css` |
| An **admin-only** feature (Agents, Admin Accounts, Technical Reports, Google Analytics, team performance) | `js/admin/<feature>.js` and `css/admin.css` |
| Something every screen shares (layout, buttons, toasts, drawer, theme, search) | `js/core/*` and `css/base.css` |
| Where data comes from (server address, endpoints, login) | `js/config.js` only |
| Sample data | `js/demo/*` (delete when you go live) |

Admins see all agent features plus the admin ones. Admin sidebar items are only registered for admins.

```
login.html  index.html  API_CONTRACT.md
css/    base.css  agent.css  admin.css
js/
  config.js            backend settings
  main.js              start-up
  core/                transport, auth, api, state, router (shell), UI helpers
  agent/               one file per agent feature
  admin/               one file per admin feature
  demo/                browser-only sample backend
backend-examples/      Apps Script example
```

## Connect your backend
1. Open `js/config.js`, set `mode: 'rest'` (or `'appscript'`) and fill in `rest.baseUrl` / `endpoints`.
2. Build the routes listed in `API_CONTRACT.md`. Responses can be plain JSON.
3. Delete the `js/demo/*` script lines in `index.html` (and `demo/accounts.js` in `login.html`).
Screens never call `fetch` themselves: they call `api.*` in `js/core/api.js`, which calls the operation named in config. Lists of stages, sources, projects and so on can come from the backend via `lookups`.

## Add a feature
Create `js/agent/mything.js` (or `js/admin/`), call `registerRoute({id, label, icon, build, render, ready})`, optionally `registerDrawer`, `registerDashWidget` and `Object.assign(ACTIONS, {...})`, then add one `<script>` line to `index.html`. Sidebar order follows the script order. Look at `js/agent/emails.js` as a small example. If it needs new data, add a name to `COLLECTIONS` in `js/core/state.js`, an operation in `config.js` and `api.js`.

## Connecting to Supabase (already wired)

`js/config.js` is set to `mode: 'rest'` and points at the Edge Function
`https://vrghumdniniprisqrvan.supabase.co/functions/v1/crm-api`. Source: `backend-examples/supabase/crm-api/` (`index.ts`, `map.ts`).

- The browser never touches your tables. It signs in through the function, gets a 12-hour token, and the function reads and writes with the service-role key (kept on the server).
- Sign in with a username or email from `Admin_Accounts` / `Agent_Accounts` and the 4-digit PIN. The server decides agent vs admin.
- Two new tables were added: `crm_profiles` (avatar, cover) and `crm_tasks` (calendar tasks, imported from `Agent_Calendar_Notes`).
- To go back to sample data, set `mode: 'demo'`.
- To redeploy after editing the function: `supabase functions deploy crm-api --no-verify-jwt`.

### Known limits
- PINs are stored in plain text and RLS is off on the original tables (left as is by choice). Anyone with the project's anon key can read them through the REST API. Lock this down before real use.
- Messenger inbox and Facebook posts are not stored in your tables yet (empty / "not connected").
- "Send" on an email saves it as `Scheduled`; your existing mail job must send it.
- The login lockout counter lives in memory per function instance.
- If a Google Sheets sync overwrites these tables, edits made here can be replaced. Confirm the sync direction.

## Recruitment
People applying to become agents live in their own table, `crm_recruits`, and never count as buyer leads or sales. They move through New Applicant > Contacted > Interview > Training > Onboarded (or Not Proceeding), shown on the Recruitment page and as a funnel on the dashboard. Agents see their own recruits; admins see all and can reassign them. Marking someone Onboarded does not create their login.

Setup: run `backend-examples/supabase/migrations/crm_recruits.sql`, then redeploy `crm-api`. To rename a stage, change it in `js/core/constants.js`, `map.ts` and the table's `stage` check.

## Database & Storage (admin)
Admin > **Database & Storage** shows how much of the live database is used and moves old records to a backup Google Spreadsheet.

1. Create the backup spreadsheet and add `backend-examples/apps-script/ArchiveReceiver.gs` to it (setup steps are at the top of that file).
2. In Supabase set the `crm-api` function secrets: `ARCHIVE_WEBHOOK_URL`, `ARCHIVE_WEBHOOK_SECRET`, `ARCHIVE_SHEET_URL` (optional `STORAGE_QUOTA_MB`, default 500).
3. Choose a retention cutoff, **Preview eligible records**, tick the tables, then **Transfer**.

Safety: each batch is copied to the spreadsheet, the spreadsheet reports how many of those rows it now holds, and only a full match deletes them from Supabase. Only these tables can be moved: Chat_Leads, Leads, Page_Message_Leads, Landing_Page_Leads, Aftersales-DST, Buyer Follow-up Log, Email Open Log, Lead_Assignment_History, Support Reports. Every transfer is logged in `crm_archive_log`. If your Google Sheet sync reads these tables, make sure it will not re-import the rows.

## Messenger Inbox (direct to Meta)
Messages from your Facebook Page are stored in Supabase (`crm_conversations`, `crm_messages`) and shown in the Messenger Inbox, so chats never disappear from the CRM. Agent replies are sent as the Page through Meta's Send API.

Reply rules (Meta's, enforced by `crm-api`): within 24 hours of the customer's last message any reply is allowed; up to 7 days later a human agent can still answer with Meta's `HUMAN_AGENT` tag; after 7 days the chat is read-only.

Setup:
1. Create a Meta app (developers.facebook.com) with the Messenger product and add your Page. Generate the Page access token.
2. In Supabase > Edge Functions > Secrets add `META_PAGE_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN` (any phrase you choose). Optional: `META_GRAPH_VERSION` (default v23.0).
3. In Meta app > Messenger > Webhooks set the callback URL to `https://<project>.supabase.co/functions/v1/crm-api/webhook/meta` and the verify token to the same phrase. Subscribe the Page to `messages`, `messaging_postbacks` and `message_echoes`.
4. Development mode lets app admins and testers message the Page. Messaging real customers needs Meta app review (`pages_messaging`, and the Human Agent feature for the 7-day window).

Agents can attach up to 5 files per reply (5 MB each, 10 MB total). Files you send are kept in the private `crm-chat-files` storage bucket so the chat can show them. Each chat shows a live countdown of the reply window. Facebook posting is not connected.
