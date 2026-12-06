# Phase 04 — implementation and verification record

## 04.0 audit — complete

Audited branch baseline `7d6654c`, Next.js 16.5 / React 19 / TypeScript, existing Supabase project `sdpzblhoweupdcnopzrk`. Hosted inspection found 13 RLS-protected public tables, five existing migrations, one real task, no projects/focus history, and no installed Cron extension. Actual user records are preserved. Work is isolated on `codex/phase04-intelligence` until rollout checks pass.

| Feature | Existing source and UI | Reuse / upgrade |
| --- | --- | --- |
| Tasks/projects/goals | Supabase snapshot → `WorkspaceProvider`, task drawer, workspace views | One store; additive recurrence and planning metadata, no duplicate task repository |
| Auth / RLS | SSR clients, Next Proxy, verified owner membership and guarded RPCs | Reuse for every new endpoint/table; workers remain private privileged SQL |
| Recurrence | Task `repeat` metadata only; no scheduler/templates | Real rules, exceptions, idempotent occurrences, bounded server worker |
| My Day / planner | Due-date lists and day/week/month calendar | Approved non-overlapping time blocks, constraints, locked commitments and explicit approval |
| Reminders | Deterministic ranking, existing bell/panel, persistent snooze/dismiss acknowledgments | Central persistent notification events; reuse panels instead of a competing inbox |
| Workflow | Database activity triggers only | Validated disabled-by-default rules, event origins, deduplication and execution history |
| AI / voice | Gemini bounded context, Redis budgets, typed approval cards; Google ASR and ElevenLabs Will | Extend proposals and deterministic commands, preserve provider budgets and voice orb |
| Focus / analytics | Server elapsed sessions/segments; actual task charts | Planned vs logged, deadline outcomes, transparent aggregates and reflections |
| Background jobs | None installed | One private Supabase Cron entry point, bounded batches, failure logs and disable switches |

Constraints inspected include same-workspace project FKs, immutable ownership, completion timestamps and date-only/exact due-time semantics. Existing task due dates are Karachi display dates; recurrence retains its own logical date/timezone separately. Foreign workspace references, public worker execution and client-supplied roles remain forbidden.

## Execution plan

1. **04.1–04.2:** shared types/timezone helpers, recurrence schema/engine, management UI, local SQL/calendar tests, hosted rollback verification, protected Cron setup. Do not start daily planning until recurrence is reliable.
2. **04.3:** deterministic priority/capacity scheduling, reviewable drafts, locked blocks and approved-plan persistence; verify overlaps, overnight work, overflow and stale edits.
3. **04.4:** upgrade the existing reminder engine/bell, add deduplicated server notification records, snooze/read/dismiss and opt-in browser delivery. Closed-app Web Push is deferred unless existing infrastructure supports it.
4. **04.5:** validated trigger/condition/action builder, explicit enable, idempotent execution and bounded retries; block arbitrary code, destructive actions and recursive chains.
5. **04.6:** extend the existing Gemini/voice adapter with compact planning/breakdown proposals; deterministic calculations remain local, mutations require review and commit confirmation.
6. **04.7–04.10:** measured productivity/reflections, cohesive existing-screen integration, responsive/security/regression tests, generated hosted types, safe migration/worker rollout, GitHub push and actual Vercel verification.

## Architecture decisions

- Keep Supabase and `WorkspaceProvider` as the single source/store. New feature commands return the shared workspace after a successful transaction.
- Use PostgreSQL calendar/worker procedures for closed-browser scheduling, with the Temporal polyfill for matching IANA-aware previews and planning. No additional hosted service or database.
- New tables receive RLS, explicit owner/workspace relationships, same-scope foreign keys, revision checks and validated RPC writes. Privileged worker functions are in `hamid_private`, unavailable to anonymous/ordinary authenticated callers.
- Keep the forest, typography, cards, chart animations, navigation and inline voice experience. Detailed controls belong in My Day, Tasks and Settings; no dashboard redesign.

## Checkpoints

### 04.1–04.2 recurrence foundation — verified

Added typed recurrence/calendar helpers, shared intelligence commands/snapshot, one-off/recurring creation in the existing task drawer, weekday/month/year builder, schedule preview, pause/resume/stop, future replacement and skip controls under Tasks. Individual occurrence edits use the existing drawer and preserve series identity. Month overflow has explicit skip/clamp choices; IANA DST gaps move forward and ambiguous times use the later instant. Calendar scans and catch-up are bounded; unique rule/date keys prevent duplicates. Old repeat metadata is not silently converted into schedules.

Database migration `20261206153723` adds owner-protected rules/exceptions, immutable occurrence identity, a private bounded worker and worker log foundation. Same-workspace references, stale edits, private worker execution and operation receipts are enforced. Applied to hosted Supabase; `scripts/phase04-recurrence-check.sql` verified generation/deduplication/private execution with all fixtures rolled back. Local PostgreSQL/calendar tests cover weekly anchors, short months, leap years, New York/Berlin DST, independent completion/deletion, pause/resume and ownership. All 33 tests passed before the final grant hardening; the six affected SQL/calendar regression tests passed again afterward. Type checking and lint passed.

UI builder structure references [Redrob Schedule Picker](https://21st.dev/r/redrob-labs/schedule-picker), adapted to existing native controls, Temporal/calendar semantics and HAMID OS styling. No scheduler is enabled yet. Browser verification and centralized Cron rollout remain in stages 04.8–04.10. Next: deterministic planner, approved time blocks and capacity/lock validation.

### 04.3 daily planner — verified foundation

Added deterministic ready-task ranking, pinned priorities and milestone readiness, focus blocks/breaks, overnight hours, working days, unknown-estimate assumptions, explicit capacity buffers and overflow reasons. My Day and Planner share one timeline editor; plans remain drafts until approval. Existing locks require an explicit unlock, and global revisions reject stale approvals. Planning does not move task deadlines. Task planning flags and project milestone links reuse the existing task drawer.

Migration `20261206170000` adds planning preferences, task traits, accepted plans and scoped blocks with RLS and guarded RPC writes. SQL checks independently reject foreign tasks, overlaps (including other accepted dates), unavailable tasks, missed future deadlines, capacity excess and unacknowledged unknown estimates. Deleting a task preserves its plan history as a fixed entry. Three local planner tests passed (including SQL idempotency/stale approval/lock intent). Migration applied; hosted rollback checks passed without retaining fixtures. Type checking/lint passed. Browser integration and complete regression coverage remain in 04.8–04.9; next is persistent reminders.

### 04.4 persistent reminders — verified foundation

The existing bell, briefing selector and reminder list now share persisted notification events. Added real unread count, read/open/complete/dismiss, 15-minute/hour/tomorrow/custom snooze, snoozed/history views, quiet hours and category/review preferences. Browser permission is requested only from the explicit Settings button. An atomic server claim prevents repeat browser delivery across devices; denied/unsupported permission leaves in-app reminders usable. One shared visible-page refresh fetches the existing workspace snapshot every minute.

Migration `20261206180000` adds notification preferences/events/actions, task deadline/completion epochs and a bounded private generator. Stable logical keys deduplicate events; changed deadlines/completion/deletion cancel stale events and retain history. Planned blocks, milestone dates, recurring occurrences and daily/weekly reviews use the same generator. All 37 local regression tests passed, including snooze expiry, stale cancellation, permission boundaries, quiet hours and single browser claims. Type checking and lint passed. Hosted migration and rollback verification passed. The scheduler remains disabled until the final integrated rollout. Closed-browser Web Push is explicitly deferred; server event generation will continue with the page closed once Cron is enabled.

### 04.5 controlled workflows — verified foundation

Settings now contains a WHEN / IF / THEN builder, readable preview, disabled default, explicit enable confirmation, enable/disable, and paginated execution/action history. Supports task creation/completion/reopen/status, due-soon/overdue, milestone completion, project progress crossings, daily/weekly schedules and recurrence-generated events. Conditions are controlled fields; actions are notification, review flag, a predefined follow-up, an explicitly allowed incomplete-task status, review or planning reminders. No arbitrary code, deletion, reassignment, external messages or mutation of existing deadlines is available.

Migration `20261206190000` adds scoped rules/events/runs/action receipts and private capture/generator/worker functions. Origin/depth prevents automation chains. Unique run/action keys prevent duplicates; a failed action rolls the entire run back and retries at most three times. Daily follow-ups are capped at 50. Local tests passed for activation intent, conditions, no historical backfill, duplicates, loops, atomic failure, retry exhaustion, due-soon windows, scheduled deduplication and preserving completed tasks. Type checking/lint passed. Hosted migration and rollback checks passed; no fixtures or enabled workflows were retained. Next: Gemini planning proposals and measured productivity intelligence, followed by integrated browser/security checks and Cron rollout.

### 04.6 planning copilot — implemented, integration verification pending

Extended the existing assistant/action adapter with local day/tomorrow/workload commands, compact server-authoritative planning context, ordered ready-task plans, project breakdown (maximum six steps), project deadlines, milestone create/update and recurring schedule proposals. Editable approval cards show timeline, locks, overflow and assumptions; duration assumptions require acknowledgment. The deterministic planner performs time arithmetic even when Gemini recommends priorities. Existing voice/orb displays the same cards. Existing Gemini model, request/token limits, scoped cache and no-provider-retry behavior are preserved. Cache keys include workspace revision.

Migration `20261206200000` adds atomic intelligent-plan/recurrence approval receipts and requested-availability enforcement. Local tests verify bounded actual context, unavailable IDs, explicit duration review, recurrence disabled default, atomic availability rejection and replay-safe assistant receipts. Hosted rollback verification passed. A real Gemini request and browser proposal flow still require the final integration checks; no claim of live model verification is made here.

### 04.7 measured productivity — implemented, integration verification pending

Analytics separates saved plan minutes from actual logged focus, counts distinct planned tasks, computes on-time outcomes using exact/date-only deadlines, shows category output and the most logged focus hour. Estimate calibration uses median actual/estimated duration only after five completed meaningful task samples per category. Closed timer sessions qualify; imported/running/paused or invalid samples are excluded from calibration. Duplicate session IDs do not double count. No motivation/health or fabricated productivity score is introduced.

My Day adds factual daily review, persisted reflection and selected carry-forward tasks. Carry-forward creates a reviewable tomorrow plan and does not silently alter task deadlines. AI day analysis is opt-in. Migration `20261206210000` adds reflections and actual hourly segment aggregates, apportioned across hour boundaries so totals reconcile. SQL scope/aggregation tests and hosted rollback checks passed. At this checkpoint all 44 tests and the production build pass; lint/type checking pass. Current snapshot bounds retain 90 accepted plans/reflections and 200 notification events; execution history pages separately. Next: integrated UI checks, security hardening, centralized Cron health/retention and production rollout.

### 04.8–04.9 integrated verification — complete

Production-mode browser fixtures passed for recurring-task creation/disabled default/month-end policy, approved-plan persistence and locks, 15-minute snooze, workflow disabled save/explicit activation, fixed sidebar height, 390px My Day/Tasks/Planner/Settings/Analytics, and the 1366×768 one-screen Overview. Fixtures stay inside intercepted browser HTTP responses, never in hosted business tables. Screenshots in ignored `artifacts/phase04-*` were inspected; forest styling, voice dock and overview composition remain intact. Existing cloud CRUD/failure/conflict UI tests and real two-login preference sync/refresh-token tests also passed; the tested preference was restored.

One actual `gemini-3.5-flash-lite` request returned a valid `plan_day` proposal with requested 45-minute availability and a server-built timeline. Cache replay succeeded. No real proposal was approved and the real task stayed unchanged. The browser-only fixture test separately verified local assistant plan review/assumption acknowledgment/approval and graceful browser notification permission denial. Existing voice/ASR and provider budget tests pass; no voice provider/configuration was replaced in Phase 04.

Final local suite: **46 passed**, lint **zero warnings**, TypeScript and production build passed. Hosted introspection: **27/27 public tables have RLS**; no ordinary authenticated/anonymous execution permission exists for private workers. Hosted types were regenerated from the actual project. Security advisor reports the intentionally authenticated, owner-guarded transactional `SECURITY DEFINER` RPCs and the pre-existing Supabase leaked-password-protection setting; no new public-worker or RLS gap was reported. RPC guard/idempotency/foreign-scope tests cover the intended definer boundary. Auth leaked-password checking remains a project-level limitation, not a silently enabled paid feature.

Migration `20261206220000` adds a default-disabled central worker switch, per-engine switches, health and safe operational logs. `20261206230000` adds project-readiness validation, immutable lock comparison support, occurrence checklist overrides and future-series replacement guards. Untouched pending future occurrences are archived and replaced on the next check; completed/customized history is preserved. Private worker execution and enablement fail for ordinary roles. Hosted central-worker rollback check passed.

## Operating guide

### Recurrence

Tasks → New task → Schedule → Recurring schedule. Review the date preview and choose explicit activation; otherwise the rule is saved paused. Tasks → Recurring tasks manages pause/resume/stop, future edits and skipping. The task drawer edits one generated occurrence; its completion, deadline and checklist are independent of the template. An occurrence is identified by `(rule UUID, original local calendar date)` and keeps its original instant even after rescheduling. Calendar rules support interval days, selected weekly days, dates/last day monthly, and yearly month/date. Short months explicitly clamp or skip. DST gaps shift forward and repeated times use the later instant, matching PostgreSQL and Temporal tests. Maximum intervals: 365 days / 52 weeks / 12 months / 4 years. Catch-up is 0–30 days, default 7; at most 10 occurrences per rule and 50 per tick. Missed dates outside that window are not backfilled. Count limits count actually generated tasks, including subsequently deleted occurrences, and exclude skipped dates. Pause/resume retains the original anchor and applies bounded catch-up.

### Daily planning

Settings → Daily planning configures workdays, focus blocks, breaks, unknown-duration default, deep-work preference, capacity buffer and IANA timezone. Existing work start/end and capacity settings also apply. An end time at/before start means overnight work. My Day/Planner build drafts from ready real tasks, ranked by pins, overdue/today, priority, in-progress work and milestone readiness. Earlier incomplete milestones and paused/completed/archived projects are excluded. Long work is split into focus blocks with breaks. Unknown estimates are labeled assumptions. Overflow/deadline risks stay visible rather than changing due dates. Add fixed commitments or edit block times, explicitly unlock saved commitments, then approve. Task/fixed minutes count toward capacity; break wall time is checked for overlap. Other accepted dates are checked too. Exact future deadlines and date-only end-of-day deadlines are enforced, while already overdue work may be planned for recovery with a warning.

### Reminders and browser delivery

Settings → Reminders controls categories, quiet hours and review times (Islamabad). Existing reminders master switch remains authoritative. The bell shows actual unread notifications and Active/Snoozed/History views. Open/read/complete/snooze/dismiss do not change deadlines. Event keys include the relevant task deadline/completion epoch or plan/milestone identity; status changes/deadline edits cancel stale versions. Snooze expiry re-delivers the same event. Browser delivery requests permission only from its explicit button; denial/unsupported browsers retain in-app reminders. Delivery is atomically claimed once across devices. It requires an open visible app. **Closed-browser Web Push is deferred**; the server still creates in-app events while closed.

### Workflows

Settings → Workflow automation builds up to three controlled actions per rule. Defaults are disabled. Review the complete WHEN/IF/THEN preview before explicit activation. Rule edits reset their activation boundary; no historical task event backfill occurs. Daily/weekly rules generate one event per local date, not one job per rule. Event and action keys deduplicate retries. Workflow-origin/depth-one events cannot trigger another workflow. A failed run rolls all its actions back; retries occur after approximately 1 then 5 minutes, at most three attempts. Invalid targets are skipped or logged with safe error codes and readable UI explanations. Completed tasks are never automatically reopened; existing deadlines and assignees are never altered. At most 50 automatic follow-up tasks per Islamabad day. History uses cursor pagination; no raw task descriptions are stored in operational errors.

### AI and voice

Use “plan my day”, “plan tomorrow”, “aaj ka plan banao”, “kal ka plan banao”, or ask for workload. These simple requests use local calculations. Complex prioritization, recovery, project breakdown and day review use the existing configured Gemini model. Compact server context includes at most 12 tasks, five projects, six milestones per project and 12 locked blocks, plus numeric plan/focus/review aggregates. Descriptions, project notes and reflection prose are omitted. Existing limits remain 8 text requests / 10,000 reserved/actual tokens per Islamabad day unless explicitly configured otherwise; default output is 300 tokens, opt-in detailed planning at most 1,000. No automatic model fallback/retry is added. Proposals are reviewed, scope/availability/deadline/lock/capacity validated and transactionally recorded. A success label follows database success. Voice uses the same local/AI/action routing and existing Google transcription / ElevenLabs Will output.

### Productivity and review

Analytics separates actual focus from estimates and accepted-plan time. On-time percentage uses only completed tasks with a due date, and exact timestamps when available. Planned completion counts distinct task IDs. Hourly focus apportions actual segments across boundaries; “most logged hour” describes logging, not a claim about personal performance. Calibration requires at least five completed tasks in the same category with meaningful closed timer measurements; otherwise insufficient data is shown. Imported/running/paused samples and missing estimates are excluded. My Day saves optional reflections, records selected pending carry-forward tasks and previews tomorrow’s plan before approval. Deadlines are preserved. AI review is explicit and receives facts, not private reflection prose.

### Scheduler, retention and rollback

Use the **existing Supabase project only**. Apply migrations with official Supabase CLI, run rollback SQL checks, deploy app code, then run `scripts/phase04-enable-cron.sql`. It installs native `pg_cron` if needed and registers exactly one named minute job, `hamid-phase04-minute`, calling `hamid_private.phase04_tick()`. No public HTTP worker, service key in the browser, extra cloud database or per-task cron job is used. Worker and stage advisory locks plus unique logical keys prevent duplicates. Each tick processes bounded batches; per-engine failures are isolated and logged. Private controls `enabled/recurrence/reminders/workflows` can pause rollout independently. Settings displays last processing check and failure counts.

To roll back scheduling, run `scripts/phase04-disable-cron.sql`: it disables only the named HAMID job and master switch, preserving business/history records and other projects’ jobs. Application code may revert to the previous release because schema changes are additive. Never drop Cron or truncate tasks to undo this release. Worker logs retain 30 days in bounded deletions; terminal notifications/actions and processed/depth-one event payloads retain 90 days. Workflow runs/action receipts and operation receipts remain for history/idempotency; tasks/plans/reflections are not automatically purged. Monitor private `worker_runs` and `cron.job_run_details`, or the guarded health summary. Operator scripts must run through authorized CLI, never a client-exposed SQL endpoint.

Snapshot limits: 90 recent accepted plans and reflections, 200 recent notification events; workflow history pages in batches of 20 (maximum 50 per request). Calibration can include earlier work cycles before the latest completion of a task, so it is a suggestion rather than a certified duration. Weekly/monthly task trends continue to use real existing charts. Mobile uses stacked forms/timelines and the existing bottom navigation. Optional closed-browser Web Push, calendar sync and external messaging are outside this release.

## Required implementation report (22 items)

| # | Item | Status / evidence |
| --- | --- | --- |
| 1 | Repository audit | Complete and tested — baseline and hosted catalogue recorded above |
| 2 | Existing features reused | Complete and tested — shared provider, Auth, task editor, bell, assistant, voice and charts |
| 3 | Database migrations | Complete and tested — eight Phase 04 migrations from recurrence foundation through final guards |
| 4 | New tables | Complete and tested — 14 public tables added (27 total); private bounded worker/control/check tables |
| 5 | RLS | Complete and tested — 27/27 public tables; owner RPC guard tests; private workers denied |
| 6 | Recurrence | Complete and tested — calendar, DST, duplicates, pause/resume, edits, checklist/history preservation |
| 7 | Scheduler | Complete and tested — native minute Cron enabled, initial tick and four automatic runs succeeded with zero errors |
| 8 | Smart Planner | Complete and tested — local/SQL/browser capacity, conflicts, locks and approval |
| 9 | Reminder engine | Complete and tested — stable events, snooze, stale cancellation, real unread and history |
| 10 | Browser notifications | Implemented but not fully tested — explicit permission and atomic claim covered; actual OS delivery not manually verified. Closed-browser Web Push deferred |
| 11 | Automation | Complete and tested — explicit activation, controlled actions, logs, retry atomicity, duplicates and loops |
| 12 | Gemini planning | Complete and tested — real model plan and cache replay, typed constraints and approval receipt tests |
| 13 | Voice commands | Complete and tested — common local/AI/action routing; existing provider tests pass |
| 14 | Focus intelligence | Complete and tested — actual/estimated separation, sample threshold, segment totals and reflection scope |
| 15 | Frontend | Complete and tested — existing forest design preserved; existing-screen controls and actual snapshots |
| 16 | Mobile | Complete and tested — 390px five-route checks, screenshots and no horizontal page overflow |
| 17 | Security | Complete and tested for changed code — private worker denial, scope/RLS, stale revisions, safe action boundaries; pre-existing Auth advisor limitation documented |
| 18 | Database tests | Complete and tested — local PostgreSQL plus hosted rollback scripts; no production fixtures retained |
| 19 | Production build | Complete and tested — Next 16.5 build, TypeScript, zero-warning lint and 47 tests pass |
| 20 | Vercel | Complete and tested — production Ready; live Auth/mobile/UI/Gemini/cache checks pass on existing site |
| 21 | Known limitations | Complete — listed above, including Web Push, bounded snapshots and data sufficiency |
| 22 | Remaining tasks | No required implementation or rollout task remains. Optional manual OS notification delivery verification and deferred closed-browser Web Push are documented |

### 04.10 production rollout — complete

On 6 December 2026, the existing Vercel `hamid-os` project deployed Phase 04 code commit `68f03b3` to [hamid-os.vercel.app](https://hamid-os.vercel.app/) with state **Ready**. The GitHub `main` and `codex/phase04-intelligence` branches contain the full implementation history. Vercel preview compilation passed; preview browser execution was account-protected, so staging functional checks used the local production build. Production then passed actual founder Auth/protected-route/read/speech-status/logout smoke checks and the full Phase 04 desktop/mobile browser fixture suite, including permission denial, local assistant approval, recurrence, plan locks, snooze and explicit workflow activation. A real production Gemini plan and cache replay also passed without approval or business mutation.

Supabase local/remote migration histories align through `20261206230000`. The one native minute Cron job is active. Its first verified automatic run completed at **22:43 Islamabad time**; four scheduled runs subsequently succeeded, with zero failed jobs/worker errors. The actual task count remains **1**. No rollback test rules/workflows or other fixture business data remain. Release documentation/test-only follow-up commits preserve this application code and are pushed to the same branches.

Final reproducible checks: `npm test` (**47/47**), `npm run lint` (zero warnings), `npm run typecheck`, `npm run build`, `npm run test:phase04:ui`, `npm run test:phase04:live`, and `npm run test:secrets`. Set `HAMID_BASE_URL` for the existing production deployment when running browser/live checks. Live checks consume one bounded AI request and then verify the cache; they never approve a proposal. Database fixture scripts use explicit transactions and rollback. The only remaining optional manual check is actual operating-system notification display on the founder’s browser after explicit opt-in; denied permission and server delivery claims are already verified.
