# Phase 02 — Weather, briefing and voice intelligence

## Architecture audit and implementation map

| Existing feature | Starting implementation | Reused parts | Missing behavior / delivered change | Dependency or risk |
| --- | --- | --- | --- | --- |
| App / routing | Next.js 16.5, React 19 App Router | Root layout, persistent Shell, catch-all workspace screens | Extended existing architecture; no replacement app | Installed Next docs reviewed before changes |
| Workspace | Schema-validated localStorage repository; one provider | Tasks, projects, goals, sessions, mutation APIs | Backward-compatible preferences, milestone dates and applied-action ledger | Local browser data, no authenticated database |
| Forest | Local WebP, CSS atmosphere and previews | Approved card layout, typography, navigation, existing effects | Numeric weather mapping, shared time windows, effect intensity, fixed mode, hidden-tab/reduced-motion handling | No additional wallpaper downloads or WebGL |
| Weather | Basic current weather and interval in Shell | Server guard and provider credential | One normalized adapter, Next data cache, shared validated client cache, status disclosure and detail dialog | Provider failures preserve last valid browser observation |
| Greeting | Time-based headline | Existing greeting region and intro | Deterministic workload summary, prioritized reminders and optional speech | Zero Gemini calls on ordinary startup |
| Reminders | Preference only | Existing task editor and completion API | Ranked selector, bounded opening card, open/reschedule/complete/snooze/dismiss | Snooze and dismiss never mutate deadlines |
| Voice | Animation preview | Existing orb and overlay identity | Push-to-talk recognition, editable transcript, local/AI router, real synthesis event states | Browser recognition/voice availability varies |
| Assistant | Protected Gemini chat with one create proposal | Server cookie, origin checks, existing repository | Typed actions, target validation, approval editing, idempotency, compact context | Frontend context is not authorization for future users |
| Quotas | Process-local minute throttle | Existing guard | Atomic Redis daily request/token reservations, idempotent settlement, cache and usage reports | Production AI fails closed without working Redis REST credentials |
| Deployment | Standard Next build; no hosted project configured | GitHub repository and Next preset | Vercel environment/build instructions | No deployment URL or production Redis connectivity claimed |

## Current behavior

The existing cinematic intro completes before the compact briefing appears. Dismissing the opening briefing lasts for the current application opening, including internal navigation. It does not dismiss individual reminders. Task changes recompute briefing/reminders locally. The greeting and forest use the same configurable Islamabad time boundaries (`TIME_WINDOWS` in `domain.ts`).

Reminders reference real scoped tasks, active project targets, or milestones with an explicit `due` date. Existing undated milestones never acquire invented deadlines. A task receives one ranked reminder, with stable identity derived from its ID, due date, status and priority. Default snooze is one hour; dismissal is 24 hours, or four hours for overdue high-priority work. A changed task generates a new identity. Notifications are in-app only while HAMID OS is open.

Local commands cover weather, Islamabad time, daily task counts, completed-today counts, overdue work, next priority/focus task, project/task navigation, current project progress, daily briefing and reminders. English and common Roman Urdu forms are matched conservatively; ambiguous or reasoning requests go to Gemini, which must clarify missing targets/deadlines. No modifying local command bypasses proposal approval.

Gemini supports `create_task`, `update_task`, `complete_task`, `reschedule_task`, `open_project`, `show_tasks` and `get_progress` contracts. Read-only navigation can run immediately. Mutations validate scope, date and current target again on approval, persist through the existing repository, and only then report success. The workspace stores the most recent 500 approved action IDs; created tasks also have stable action-derived IDs. Approval previews can edit title, project, priority and deadline as appropriate. Rejected or invalid proposals do not change tasks.

## Files and reusable interfaces

- `src/lib/weather.ts`, `src/app/api/weather/current/route.ts`, `src/components/weather-provider.tsx`, `weather-widget.tsx`: provider-independent model, official numeric mapping, adapter, cached endpoint, cache/fallback UI.
- `src/lib/intelligence.ts`, `src/data/reminders.ts`, `briefing-provider.tsx`, `briefing.tsx`: scope selectors, local briefing/command engine and reminder acknowledgment adapter.
- `src/lib/assistant-actions.ts`, `assistant-server.ts`, `ai-budget.ts`; assistant API `message`/`usage` routes: typed contracts, bounded context, structured Gemini output, durable budget/cache adapter.
- `assistant-provider.tsx`, `proposal-card.tsx`, updated `assistant.tsx` and workspace `provider.tsx`: shared request queue, approval interface and existing repository transaction.
- `src/lib/speech.ts`, `speech-provider.tsx`, `voice-dialog.tsx`, `intelligence-settings.tsx`: feature detection, explicit speech states, synthesis/recognition cleanup and user preferences.
- Existing Shell, dashboard greeting, Settings, layout, domain and repository schemas are extended. `phase02.css` adds feature surfaces and atmosphere behavior; approved dashboard geometry and forest assets are retained.
- New unit suites and `scripts/phase02-check.mjs` cover behavior; existing browser, live and production scripts remain usable.

## Provider and security status

Live Islamabad WeatherAPI and Gemini task proposals were verified with the configured server credentials. Weather caches valid observations for 25 minutes through Next's data cache; the browser preserves the last success, labels stale data, refreshes conservatively and never invents temperature. The fixed endpoint rejects arbitrary location queries. The code map is sourced from [WeatherAPI's official numeric list](https://www.weatherapi.com/docs/weather_conditions.json).

The Gemini route has server-side access control, same-origin POST validation, request limits, bounded scoped context (12 tasks / 5 projects / recent short turns), record-as-data instructions, Zod target validation and [schema-constrained provider output](https://aistudio.google.com/docs/structured-output). Full descriptions, goals, activity and recordings are not sent as routine context. Conversations remain in memory for the visit; legacy tab chat storage is cleared. No permanent credential is stored in client state or committed.

Production budgets use an [Upstash-compatible Redis REST API](https://upstash.com/docs/redis/features/restapi) and atomic Lua scripts. Defaults: eight requests/day, 10,000 tokens/day and 300 output tokens/request. Detailed planning explicitly permits up to three times the configured output limit, capped at 1,000. Input bytes plus output ceiling are conservative reservations, not displayed as measured tokens. Provider usage settles the original reservation once, against its original Islamabad date. Missing usage retains the reservation; a failed accounting service prevents further production calls. Development counters are intentionally process-local. Request timestamps/model IDs are bounded; prompts are not budget logs. No automatic model switching or price estimate is implemented.

Redis REST credentials were not provided, so real distributed-store connectivity has not been verified. Production AI remains disabled until this store is configured; local intelligence remains functional. Password access is for one founder, not multi-user authentication. Fixed founder scope and client filtering prepare interfaces only; Supabase authentication, membership queries and RLS are still required for secure team access.

## Speech verification and limitations

Recognition starts only from the microphone control, with a 15-second timeout. Capture, playback and pending UI requests are canceled when the voice overlay closes, capture is canceled, a new operation interrupts it, or the tab becomes hidden. Raw audio is not stored. Native browser speech recognition may use a vendor-hosted service; the interface discloses this before microphone use.

Speech output uses actual synthesis start/end/error/pause/resume events. Unsupported playback stays as text; blocked audio shows a replay action. Briefing speech defaults off. Settings expose language, available installed voices, speed and volume; microphone permission is independent. The browser may require a user gesture for audio.

Automated tests confirmed simulated successful recognition, transcript editing, permission denial, unsupported recognition, local routing, speech start/pause/resume/cancel and close cleanup. Real hardware microphone input and audible output were **not** tested. Urdu and mixed-language accuracy have not been verified. See [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) and [SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) for browser capability details.

## Configuration and deployment

`.env.example` lists server-only `WEATHER_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `APP_ACCESS_PASSWORD`, `AI_ENABLED`, `AI_DAILY_REQUEST_LIMIT`, `AI_DAILY_TOKEN_BUDGET`, `AI_MAX_OUTPUT_TOKENS`, `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Use a model supported by the actual Google project. Configure Vercel with the Next.js preset and Node 24; set preview/production secrets separately and redeploy. Unlock private integrations from Settings. No hosted deployment was performed.

## Verification

- 17 unit tests: weather mapping/validation/provider failures, time boundaries, truthful briefing, invalid/missing deadlines, scope isolation, reminder deduplication, action validation/idempotency, provider errors, budget enforcement/accounting and speech error/state contracts.
- Existing browser regression: task CRUD/persistence, board, search, all screens, atmosphere settings, navigation and mobile/tablet overflow.
- Phase 02 browser test: zero startup Gemini, local commands, simulated speech, approval/editing, snooze, stale-weather fallback, fixed atmosphere, and 1440×900, 1366×768, 1024×768, 768×1024, 390×844, 360×800.
- Live integration: real Gemini task proposal, no mutation before approval, real Islamabad weather, focus timer, typed local voice command, intro rotation and no console errors.
- Production build and lint passed. Protected-production smoke testing passed startup, password unlock, Secure HttpOnly cookie, live authenticated weather, foreign-origin rejection, request validation and the missing-persistent-budget fallback.

The next recommended milestone is Supabase authentication and scoped persistence with RLS, plus a real Redis budget instance and physical-device speech verification. External notifications and background reminders remain a separate future feature.
