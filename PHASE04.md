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
