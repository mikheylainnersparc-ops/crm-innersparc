# Inner Sparc CRM

Plain HTML, CSS and JavaScript. No build step. Open `login.html` (or serve the folder with VS Code Live Server).
Demo logins: **agent / agent123** and **admin / admin123**. Data is saved in the browser until you connect a backend.

## Where to change things

| I want to change... | Edit |
|---|---|
| An **agent** feature (Dashboard, Leads, Aftersales, Calendar, Post, Inbox, Emails, Reports, My profile) | `js/agent/<feature>.js` and `css/agent.css` |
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

## Database & Storage (admin)
Admin > **Database & Storage** shows how much of the live database is used and moves old records to a backup Google Spreadsheet.

1. Create the backup spreadsheet and add `backend-examples/apps-script/ArchiveReceiver.gs` to it (setup steps are at the top of that file).
2. In Supabase set the `crm-api` function secrets: `ARCHIVE_WEBHOOK_URL`, `ARCHIVE_WEBHOOK_SECRET`, `ARCHIVE_SHEET_URL` (optional `STORAGE_QUOTA_MB`, default 500).
3. Choose a retention cutoff, **Preview eligible records**, tick the tables, then **Transfer**.

Safety: each batch is copied to the spreadsheet, the spreadsheet reports how many of those rows it now holds, and only a full match deletes them from Supabase. Only these tables can be moved: Chat_Leads, Leads, Page_Message_Leads, Landing_Page_Leads, Aftersales-DST, Buyer Follow-up Log, Email Open Log, Lead_Assignment_History, Support Reports. Every transfer is logged in `crm_archive_log`. If your Google Sheet sync reads these tables, make sure it will not re-import the rows.
