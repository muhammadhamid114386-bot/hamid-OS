# Phase 03 — Supabase integration and operations

Voice synthesis was subsequently switched to ElevenLabs Will; see [ELEVENLABS.md](ELEVENLABS.md). Google TTS references below describe the original Phase 03 rollout, not the current speaking provider. Google transcription and the Supabase foundation remain.

## Connection and deployment record

Repository: `muhammadhamid114386-bot/hamid-OS`, audited at `f6a85c7`. Implementation was prepared on `codex/phase03-supabase`. The existing Next.js 16.5/React 19 frontend, forest composition, mobile navigation, intro, charts, weather engine and inline voice dock are preserved.

Target: **Hamid Os**, project ref `sdpzblhoweupdcnopzrk`, API URL `https://sdpzblhoweupdcnopzrk.supabase.co`. Official CLI login verified `ACTIVE_HEALTHY`. Before migration, the hosted project had no public tables, no migration history, no application policies and no Auth users. No existing business data was replaced. The platform's pre-existing automatic RLS event trigger was retained.

Founder email: `muhammadhamid4386@gmail.com`, supplied explicitly by the owner. A trusted administrative bootstrap created this Auth account, its profile, one personal workspace and active owner membership. A generated password is in the ignored `.hamid-founder-login.txt` on the owner's computer. No sample tasks, projects, goals or fabricated focus history were seeded.

Five migrations have been applied and their hosted history checked:

| Version | Purpose |
| --- | --- |
| `20261206000100` | Normalized tables, indexes, RLS, immutable scope, activity triggers, trusted provisioning |
| `20261206000200` | Revision-aware transactional writes and consistent paginated snapshots |
| `20261206000300` | Server-timestamp focus transitions and midnight segments |
| `20261206000400` | Atomic, idempotent legacy import including explicitly reviewed focus logs |
| `20261206000500` | Remove application execution privileges from the platform RLS event-trigger function |

Vercel production public Supabase configuration and `APP_ORIGIN` have been set on the existing `hamid-os` project. Existing weather/Google/Redis server secrets remain in that project. Code publication and post-deployment verification are recorded in the final deployment entry below.

## Environment

| Variable | Scope / use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public project endpoint |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public key; database authorization still requires Auth and RLS |
| `APP_ORIGIN` | `https://hamid-os.vercel.app`, used for recovery redirects |
| `WEATHER_API_KEY` | Server only, fixed Islamabad weather |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Server only, existing Gemini reasoning |
| `GEMINI_TTS_MODEL`, `GEMINI_ASR_MODEL` | Server only, existing Google speech models |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Server only, durable Upstash-compatible usage budgets |
| `AI_*`, `SPEECH_*` | Optional server budget limits; defaults remain 8 text requests/10,000 tokens and 60 speech requests/50,000 tokens per Karachi day |
| `HAMID_DEMO_MODE` | Development-only explicit sample workspace switch |
| `APP_ACCESS_PASSWORD` | Legacy development integration gate; it does not grant production workspace access |

No service-role/secret key is shipped to the browser or required by the application runtime. The one-time operator provisioning script used a transient, ignored administrative export and removed it after successful provisioning. Private files and `.env*` are ignored by Git.

## Auth and founder provisioning

`@supabase/ssr` supplies the singleton browser client and a new server client per request. `src/proxy.ts` follows the installed Next 16 convention, refreshes sessions with `getClaims()` and propagates SDK cache headers/cookies. Server workspace, AI and speech handlers independently call verified `getUser()` and look up the actual profile/owned personal workspace. RLS additionally requires a trusted active owner membership. A client role, localStorage flag or guessed workspace UUID cannot grant access.

The protected route group keeps existing URLs (`/`, `/tasks`, `/projects`, `/planner`, `/analytics`, `/goals`, `/assistant`, `/settings`). Login/recovery screens do not mount the private shell or fetch private data. Authenticated workspace state loads into memory before the shell and intro begin. Logout or denied access clears the in-memory store and returns to login. Paid API access uses the founder session; no extra voice password is required after sign-in.

Auth POST routes validate bounded inputs, enforce same origin and apply burst throttling in addition to Supabase's Auth controls. Session cookies use SameSite Lax, Secure in production and the standard SSR session format. Auth cookies remain accessible to the SDK for refresh; they are not misrepresented as HttpOnly. Private pages/data responses use `private, no-store`. Recovery return paths are restricted to app-relative paths. Signup and anonymous signup are disabled in the intended project; no public signup UI exists.

Provisioning is **operator-only**. `hamid_provision_founder` is unavailable to ordinary authenticated or anonymous users. Do not add an automatic "first login becomes founder" flow. For another environment, inspect schema/history/users first, apply migrations, create or identify the explicitly authorized Auth UUID, then provision it using a trusted administrative operation. `scripts/provision-founder.mjs` is a narrowly targeted bootstrap for this project; do not run it against a different owner's account.

Users can change their password from Settings → Change password. Forgot-password UI, PKCE callback and reset page are implemented; production callback URLs are allowlisted. **Email inbox delivery and clicking a delivered recovery email have not been verified.** Custom SMTP is not configured by this change. Supabase's default SMTP is limited to project-team addresses and is unsuitable for general production delivery: [official SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp). No email was sent merely to test the interface.

## Schema and authorization

| Table | Relationship and purpose |
| --- | --- |
| `profiles` | Auth user UUID; display name, optional avatar, Karachi timezone |
| `workspaces` | Owner profile; one personal workspace per owner, monotonic data revision |
| `workspace_memberships` | User + workspace + controlled role/status; trusted writes only |
| `projects` | Owner/workspace, status/category, optional start/target, notes, archive state |
| `tasks` | Owner/workspace, optional project, status/priority, date/time, estimates/tags/repeat metadata |
| `subtasks` | Same-workspace task FK; ordered checklist with completion state |
| `project_milestones` | Same-workspace project FK; ordered title/date/completion state |
| `goals` | Workspace/creator; category, actual current value, positive target, unit/deadline |
| `focus_sessions` | Workspace/user and optional task; server elapsed duration and transition state |
| `focus_segments` | Same-workspace session FK; measured seconds split at Karachi midnight |
| `activity_events` | Committed entity changes recorded by database triggers |
| `user_preferences` | One user's supported workspace settings; secrets are excluded |
| `reminder_state` | User/workspace and task/project FK; snooze/dismiss state distinct from deadlines |
| `hamid_private.operation_receipts` | Atomic retry receipts, not exposed as a public table |

All 13 public private-data tables and the private receipt table have RLS enabled. Anonymous users have no table access. Profiles can read/update their own allowed fields. Workspaces and memberships are read-only to app clients. Owner policies use a safe, non-recursive helper with a fixed search path. Task/project/goal/checklist/milestone writes are workspace constrained; client-side owner/membership changes are unavailable. Composite foreign keys reject cross-workspace relationships. Ownership IDs are immutable; status triggers reconcile completion timestamps. Focus/activity/preferences/reminder writes use guarded functions instead of client-invented elapsed time or history.

The four application `SECURITY DEFINER` RPCs intentionally allow authenticated callers and explicitly verify `auth.uid()` plus personal workspace ownership before accessing data. Their search paths are empty; private helpers are not public administrative endpoints. Supabase's advisor reports these four callable functions as review warnings, which are intentional and covered by denied-scope tests. The pre-existing platform event-trigger function had unnecessary anonymous/authenticated execution revoked without removing the trigger.

The remaining advisor setting warning is leaked-password protection. Supabase reserves it for Pro and above; no paid upgrade was made. Password minimum is 12 and the generated initial credential is random and longer. See [official password protection guidance](https://supabase.com/docs/guides/auth/password-security).

## Repository, saves and synchronization

`src/lib/supabase/database.types.ts` is generated from the actual hosted public schema. `src/lib/supabase/workspace.ts` loads/normalizes the database into the existing domain. `WorkspaceProvider` remains the single UI store; task/project/goal components do not scatter Supabase queries.

The snapshot RPC reads from one PostgreSQL snapshot. Tasks page in UUID order, 250 at a time, and all later pages must match the first revision; a concurrent change restarts the load. Projects/goals/settings/focus/activity come from the same authorized snapshot. Widgets share these records rather than each fetching full tables. Activity is bounded to the latest 60 events.

UI mutations calculate changed records and validate them through Zod. The server uses the verified workspace, not a submitted owner. The commit RPC locks the workspace, checks revision and original record timestamps, saves parents/children atomically, records database activity and stores the operation receipt. Identical uncertain retries reuse an operation UUID. Repeated receipts cannot apply twice. API errors do not show a success toast or clear editable drafts.

HTTP 409 reloads current server data while keeping open form drafts. A user can load the latest saved version and review before saving again. Deleted task drafts can be kept as a new task. Notes use explicit Save project, with a local unsaved draft, rather than writing every keystroke. There is no silent last-writer-wins overwrite. Refresh-based conflict handling may require review even for unrelated changes; this is deliberate.

Synchronization happens after successful writes, on page load, and on window focus/visibility. A hosted check used two independent Auth sessions, changed one preference on session A, read it on B, rejected B's stale revision, wrote/restored it on B and read the restored value on A. Refresh token rotation, anonymous denial and foreign-workspace RPC denial also passed. This demonstrates actual shared persistence; it is not a claim of instant realtime or an exhaustive physical-phone test.

## Connected features and calculations

- **Tasks:** create/edit/delete/duplicate, optional project/date/time, status, Urgent/High/Medium/Low priority, category, estimates, tags, descriptions, checklist add/edit/reorder/remove/complete; list/board/planner/My Day share persisted records. Duplicate tasks receive new child UUIDs. Exact due times use Islamabad time and clearing/changing the date clears the old exact time. Repeat metadata persists; automatic recurrence generation is not implemented.
- **Projects:** create, details/category/dates/notes, status, ordered editable milestones, task association and archive/restore. Archival preserves history/tasks and prevents new tasks linking to an archived project. Task progress uses actual linked completed-task count divided by total linked tasks; zero tasks means 0%.
- **Goals:** create/edit/delete and numeric progress persist. Percentage uses actual current/target and is visually capped at 100%; actual values are retained.
- **Dashboard/analytics:** no production seed fallback. Task totals, due/completed/overdue, work distribution, project percentages and weekly bars derive from saved tasks. Completion periods use actual completion dates; planned bars use due dates. Empty datasets display zero/empty states. Focus analytics sum measured seconds in the selected Karachi date range and round only for the combined minutes display.
- **Focus:** optional task and 1–360 minute planned duration. Start/pause/resume/finish use server timestamps. One open running/paused session per user prevents overlap. A visible connected browser reconciles every 60 seconds; leases cap interruptions at 120 seconds, and a pagehide pause is attempted. Paused/stopped work records actual elapsed time, not an assumed 25 minutes. Refresh/navigation restore state; stale heartbeats cannot resume a manually paused timer. Midnight segments split accurately across Karachi days. Closing the panel does not stop a connected session; closing/suspending the browser is bounded by the lease and cannot prove continuous work.
- **Reminders:** existing deterministic rules consume real tasks/projects; persisted acknowledgments do not alter due dates. Date-only deadlines become overdue on the following Karachi day; explicit times can become overdue that day. Briefing and simple commands need no Gemini tokens.
- **AI/voice:** reasoning rebuilds bounded context from the server's authorized snapshot (up to 12 relevant tasks, five projects and five goals, focus summary and cached weather). Client records are not trusted facts. Typed proposed task actions require approval, are revalidated against current database scope/revision and only confirm after commit. Google ASR/TTS keep the existing inline interaction and browser fallbacks. Budgets and answer caches are isolated by verified user/workspace and channel. Secrets never enter proposals or exports.
- **Weather:** fixed-location cached server endpoint, numeric-code mapping, pre-generated forest scenes, manual preview, crossfades and mist remain. Only the shared server cache wrapper was extracted for reuse by trusted assistant context; no runtime image generation or alternative provider was added.

## Legacy import

Settings → Bring your work along reads the old browser workspace without modifying it. Preview infers the original sample date from known IDs/dates and compares record content, classifying **sample**, **edited**, **created**, or **needs review**. Samples are unchecked by default. Unknown legacy/sample provenance requires explicit review. Linked projects that are required by selected tasks are listed before import. Preferences are a separate explicit opt-in. A backup download is available.

Workspace-namespaced UUID v5 mappings make record/child IDs deterministic across retries. The guarded import RPC writes all selected records in one transaction and skips already imported IDs instead of overwriting later cloud edits. Sample activity is never imported. Focus logs are selected explicitly and marked `legacy_import`; old storage recorded only a date and minutes, so its placeholder timestamp is not shown as a precise measured start time. The original localStorage key is never cleared or replaced by cloud saves.

Import requests are bounded to 200 entity changes/200 focus logs and 512 KB. Import smaller selections for unusually large legacy datasets. Task paging is consistent, but project/goal/session collections are currently loaded into the personal workspace store as a whole; larger team-scale aggregates and long focus-history retention need a later performance phase.

## Verification evidence

| Check | Result / scope |
| --- | --- |
| `npm test` | 28 tests passed, including four actual PostgreSQL migration/RLS/transaction/focus/import tests and three cloud-domain tests |
| `npm run lint` | Passed without errors or warnings at the current check |
| `npm run build` | Production build passed; Next 16 Proxy and protected route group compiled |
| Hosted SQL verification | Actual owner CRUD/completion state, snapshot, stale revision rejection, focus elapsed time, denied direct timer writes, membership protection, anonymous and foreign reads/updates/RPC checks passed; fixture writes rolled back |
| Hosted schema/history | All 13 public tables have RLS; five migration versions applied and checked; no business seed records |
| `cloud-smoke.mjs` | Actual founder login, protected redirects, workspace read/no-store, speech gate, all pages, desktop/mobile width and logout passed in development, local production mode and on the live Vercel domain |
| `cloud-ui-check.mjs` | In-memory HTTP fixtures verified save failure/retry UUID reuse, preserved task/project drafts, optional project/date, checklist, project/goal creation and focus transitions; no hosted business writes |
| `cloud-sync-check.mjs` | Two real Supabase Auth sessions, both-way preference propagation/restoration, stale writes, idempotent retry, refresh token rotation and denied scopes passed |
| `cloud-integrations-check.mjs` | Live Vercel weather returned a real observation; Gemini reasoning and Google WAV synthesis/transcription round trip passed behind founder Auth and durable budgets; no proposal approved |
| Physical hardware / inbox | Physical microphone, audible speaker output and email-delivered recovery flow not verified by this phase |

The checked-in scripts distinguish local PostgreSQL fixtures, browser HTTP fixtures and actual hosted access. Earlier demo browser scripts retain their historical meaning; do not run their fixture CRUD against production.

## Migration and deployment workflow

1. Inspect intended project health, tables, Auth users, policies and migration history. Never reset production or overwrite an unknown baseline.
2. Run local SQL/RLS tests. Review a new versioned migration and `supabase db push --remote=<ref> --skip-vault --dry-run`.
3. Apply reviewed migrations to the explicitly intended project; do not include sample seed data. Compare hosted migration history and RLS afterward. Do not edit an already applied migration to patch production; add a new version.
4. Regenerate hosted types with `npx supabase gen types --remote=sdpzblhoweupdcnopzrk --schema public` and write the result to `src/lib/supabase/database.types.ts`. `scripts/generate-database-types.mjs` provides a local PostgreSQL-catalog fallback, not a claim of hosted generation.
5. Configure public Supabase URL/publishable key, server-only integrations and exact callback allowlist. Production site URL must not point to localhost. No wildcard preview callback is authorized by this setup.
6. Run lint, tests, build, hosted/browser checks and secret scan. Push the reviewed application commit to GitHub; `main` triggers the existing Vercel project. Verify the deployment is Ready and repeat live protected/login/weather/speech checks.

The current CLI is pinned at Supabase 3.5.0. The environment is Windows without Docker; local PostgreSQL tests use PGlite. No paid database branch or second project was created. `scripts/hosted-database-check.sql` is an operator check that rolls back all fixture changes and is never a migration/seed.

## Troubleshooting and boundaries

- **Cannot sign in:** verify public project configuration and use the founder credential file. Other accounts do not auto-provision or gain founder access. Check the active owner membership through a trusted operator if needed.
- **Conflict:** leave the draft open, load the latest saved version and review. Do not remove revision checks or overwrite database data to suppress the error.
- **No data:** a new private workspace is intentionally empty. Use Settings import preview for existing browser work; do not restore demo seeds in production.
- **Voice unavailable:** check the session, Google configuration and durable Redis budgets. Settings no longer asks a signed-in founder for the old integration password. HTTPS and microphone permission are needed. Browser autoplay can require a click before audible output.
- **Forgot-password email missing:** delivery is not verified; inspect Supabase's email/SMTP configuration and allowed team address. Do not print keys or passwords while debugging.
- **API/DB unavailable:** forms keep their drafts and report errors. There is no claimed offline mutation queue or durable offline-first data cache.
- **Advisor warnings:** the four authenticated guarded RPCs are intentional. Leaked-password screening requires a paid Supabase plan; no upgrade was authorized/performed.

Future team roles/assignments, push notifications, autonomous recurrence, advanced task intelligence, realtime subscriptions, native mobile UI and PWA/offline work remain Phase 04+ work. UUID workspace/member relations and native-compatible Supabase Auth provide a foundation; no team member access is enabled now.

## Final deployment entry

Implementation commit **`d768d9a`** was pushed to both `codex/phase03-supabase` and `main` in the requested GitHub repository. Vercel production deployment **`dpl_CUvxLPQeG1C2zjayvnV7yDfjhMB7`** reached **Ready** and was confirmed as the alias target for [hamid-os.vercel.app](https://hamid-os.vercel.app/). Its build completed in 32 seconds on 6 December 2026 (Asia/Karachi).

The live-domain smoke check passed real founder login, protected redirects, authorized workspace loading, no-store responses, speech authorization, all application pages, mobile width and logout. A separate live integration check verified WeatherAPI observations, a Gemini reply, and real Google WAV generation plus transcription. No task proposal was approved and no sample business records were written. The hosted sync check restored its temporary preference. Local lint, 28 tests, production build, dependency audit (zero production vulnerabilities), staged secret scan and five-version migration-history comparison passed.

Completed and tested: project connection, normalized schema/RLS, founder Auth, connected repositories, task/project/goal UI, measured focus tracking, import transactions, refresh-based sync, approved-action validation and live Google/weather routes. Test coverage is distinguished above: browser record-write checks use HTTP fixtures, database CRUD/RLS tests execute real SQL with rollback, and hosted Auth/sync/provider checks use the real services.

Partially verified: email recovery routes/redirect configuration are implemented, but email delivery and the delivered-link journey remain unverified without SMTP/inbox checks. Physical microphone/speaker verification remains outside automated coverage. These limitations do not prevent founder password login or authenticated Google speech API use. No paid upgrade was performed.

## References

- [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Password authentication](https://supabase.com/docs/guides/auth/passwords)
- [CLI workflows](https://supabase.com/docs/guides/local-development/cli-workflows)
- [PrebuiltUI Form reference used for Auth](https://21st.dev/@prebuiltui/components/form-1)
