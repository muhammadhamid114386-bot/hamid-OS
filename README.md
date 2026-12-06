# HAMID OS

A calm command center for ambitious work. A forest-inspired personal workspace built with Next.js, TypeScript, Radix Dialog, Lucide, and Recharts.

## Run locally

Use Node.js 24 LTS (the build was verified on 24.18.0).

```sh
npm ci
npm run dev
```

Open the Local URL printed by Next.js. The default port is 3000; Next chooses another port if it is occupied. The development server binds to the local machine only.

The supplied credentials are installed in the ignored `.env.local` in this checkout. For a different checkout, copy `.env.example` to `.env.local` and configure:

```dotenv
WEATHER_API_KEY=your-weatherapi-key
GEMINI_API_KEY=your-google-ai-studio-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

These are server-only variables. Do not prefix them with `NEXT_PUBLIC_`. No key is stored in the browser workspace, exported JSON, or client components. The app works without credentials; integrations report an unavailable state.

## What works

- Forest overview, narrow navigation rail, focus trail, shared dashboard metrics, locally hosted WebP wallpaper, responsive tablet layout and mobile navigation.
- Desktop Overview fits one viewport at tested laptop sizes down to 1280×600: compact daily briefing, flexible forest trail, visible charts and a reserved quote/voice footer. The navigation rail keeps every destination visible and stays the same size on longer pages. Mobile starts with daily metrics, has an expandable briefing, and integrates Voice into the labeled bottom navigation.
- Intro on a full page load, fifteen rotating statements, Escape/Skip, reduced motion, and no intro on internal navigation.
- Islamabad clock and greeting; four time-of-day treatments; six generated weather-specific forest photographs, smooth crossfades, matched dark glass accents, live cached weather and manual previews.
- Two slowly drifting, textured mist layers give the forest a live wallpaper feel. Their density follows the weather; Ambient effects intensity controls visibility. Reduced motion stops the drift and hidden tabs pause it. The effect uses local SVG/CSS, with no video download or per-frame JavaScript.
- Local task creation, editing, completion, deletion, duplication, description, project, priority, status, date, category, estimates, tags, and checklist steps.
- List and draggable desktop Kanban views, search, filters, sorting, task drawers, and Ctrl/Cmd+K workspace search. Status selection in the drawer provides a keyboard/touch alternative to dragging.
- My Day priorities based on due date and priority, blocked-work exclusion, capacity feedback, due/overdue/completed sections.
- Projects, new project creation, status changes, equal-weight task progress, milestone toggles, and autosaved notes.
- Day/week/month planner, date navigation, Sunday/Monday preference, mobile agenda.
- Weekly completion charts, distribution, period-filtered analytics, focus history, editable goal progress, activity history, JSON export and confirmed reset.
- A real 25-minute focus countdown that continues during internal navigation and logs a completed session. Closing the tab ends the active timer.
- Local daily briefings and ranked task/project reminders after the intro. Open, complete, reschedule, snooze or dismiss real reminders; snoozing never changes task deadlines.
- Local English/Roman Urdu commands for weather, time, daily counts, overdue work, next priority, projects, task navigation and project progress.
- Protected Gemini reasoning with compact context, schema-constrained responses, daily request/token budgets, usage reports and ten-minute answer caching. Create, update, complete and reschedule proposals require explicit approval; approved action IDs prevent duplicate application. Conversations stay in memory for the visit.
- The inline HAMID Voice control uses protected Google transcription and natural Google speech, with automatic local/AI routing, distinct listening/speaking equalizers, interruption and Stop. The dashboard stays usable during conversation. A compact keyboard control provides typing and first-use password unlock. Browser voice is a fallback; greetings respect browser autoplay consent.

The four sample projects, 32 tasks, three goals, focus sessions and initial activity are demonstration records. They are seeded relative to the first browser visit in Asia/Karachi. Later visits keep the original saved dates; reset explicitly refreshes the sample workspace. Intro rotation uses a separate storage key and survives workspace resets.

## Architecture

```text
src/app/                 App Router pages, metadata, errors, API routes
src/components/          Persistent shell, dashboard, task editor, screens, chat
src/components/provider.tsx  Shared local workspace state and mutation feedback
src/data/seed.ts          One consistent sample dataset
src/data/repository.ts    Validated browser persistence behind an adapter interface
src/lib/domain.ts        Typed records, dates, priorities and derived calculations
src/lib/server-access.ts Private integration access and bounded request rates
public/images/forest.webp Locally served optimized forest asset
tests/                   Date, metric and API access assertions
scripts/                 Repeatable browser and live integration checks
```

Tasks include workspace ID, visibility and optional assignee ID. Projects have workspace IDs. `canManageWorkspace` is a presentation helper only, not an authorization boundary. A future Supabase repository should replace the persistence adapter, introduce authenticated membership, scope every query to the authorized workspace, and enforce Row Level Security. Browser state must never be trusted as a role or access decision.

Manrope typography and the supplied glossy Today Overview direction are implemented in `src/app/dashboard-polish.css`. The card includes real period controls, a completion flow/ring, task breakdown and task focus action. Most components share CSS tokens in `src/app/globals.css`: navy background, slate translucent surfaces, icy cyan accent, muted blue text, a common 19px card radius, and 18px overview gaps. The fixed screenshot direction takes precedence over a generic dashboard style. Native CSS provides the design system; no Tailwind or animation runtime is needed. CSS controls entrances and atmosphere transitions, Recharts controls charts, and Radix handles interactive dialog focus/escape behavior.

Project progress is completed task count divided by total linked task count. Tasks have equal weight; manually checked milestones are independent. Work distribution sums task estimates by category. Weekly output uses `completedAt` in Islamabad time. Overview completion is based on tasks scheduled for the current date. All-time project progress is labeled separately from analytics date filters.

## Live integrations

`GET /api/weather/current` (also `/api/weather`) serves validated, normalized Islamabad weather through a ten-second provider timeout and a 25-minute Next.js data cache. A shared browser provider validates and preserves the last successful response, deduplicates requests, revalidates stale data on focus/visibility, and discloses live/cached/stale/offline/preview states. The fixed-location endpoint is public and cached, independent of private AI access. Numeric codes select a pre-generated sunny/cloudy/rain/fog/storm/snow image, with a moonlit scene for clear nights; cold alone never adds snow. Desktop and mobile WebP files load only as selected, and the next scene is decoded before crossfade. Manual refresh is debounced and reuses a shared minute of weather data. Tap the weather indicator for observation time, feels-like, wind, humidity, cloud cover, rain and refresh.

`POST /api/assistant/message` (also `/api/assistant`) handles explicit complex requests. Local startup briefings and conservative commands never call Gemini. The server validates personal-workspace context, enforces bounded history and at most 12 tasks/5 projects, treats records as untrusted data, constrains JSON output, and validates proposed targets. The default output ceiling is 300 tokens; explicitly enabled detailed planning allows up to three times that, capped at 1,000. No model fallback occurs. `GET /api/assistant/usage` reports provider-returned tokens and application budget statistics, not a billing estimate.

Production AI requires a Redis REST budget store. Atomic Redis scripts reserve the daily request/token allowance, serialize requests, and settle usage idempotently against the original Islamabad budget date. Missing provider usage retains a conservative reservation, separate from actual reported tokens. Recent timestamps and model IDs are retained without prompts. Development may use process-local counters; production refuses AI when the durable store is missing or unavailable. Cached answers expire after ten minutes and are keyed by model, request, scoped context and relevant history.

WeatherAPI, Gemini reasoning, Google ASR and Google TTS were confirmed with real requests. A Chromium MediaRecorder test uses a synthetic microphone fixture and verifies real Google transcription, WAV decoding/playback events and private unlock. Physical microphone hardware and audible speaker output remain unverified. Browser fallback lifecycle tests use deterministic simulated APIs.

Official references: [Next.js App Router](https://nextjs.org/docs/app), [WeatherAPI documentation](https://www.weatherapi.com/docs/), [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite).

## Production / Vercel

```sh
npm run build
npm start
```

Use the Next.js Vercel preset, Node 24 and the standard `npm run build` command. Import the GitHub repository and configure server-only environment variables from `.env.example`:

- `WEATHER_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL` (use a model supported by your account).
- `APP_ACCESS_PASSWORD`: a strong private integration password. Settings unlocks the HttpOnly, Secure, SameSite Strict cookie for 24 hours.
- `GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts`, `GEMINI_ASR_MODEL=gemini-3.5-transcribe`, `SPEECH_DAILY_REQUEST_LIMIT=60`, `SPEECH_DAILY_TOKEN_BUDGET=50000` for Google voice.
- `AI_ENABLED=true`, `AI_DAILY_REQUEST_LIMIT=8`, `AI_DAILY_TOKEN_BUDGET=10000`, `AI_MAX_OUTPUT_TOKENS=300` (adjust server-side).
- `KV_REST_API_URL`, `KV_REST_API_TOKEN`: an Upstash-compatible Redis REST endpoint/token. Production AI stays disabled until these are configured. Weather is public and needs only WEATHER_API_KEY on the server; local intelligence needs no provider access. Private AI still requires the password and Redis budget store.

Do not use `NEXT_PUBLIC_` for credentials. Configure preview and production secrets separately, then redeploy. HTTPS is required for supported browser microphone access outside localhost. The repository is connected to the existing Vercel project at https://hamid-os.vercel.app/. A push to main triggers its deployment; verify the latest build and weather endpoint after rollout.

The password protects a single founder's provider access; it is **not** multi-user account authentication. Workspace records are still browser-local. A future Supabase integration must authenticate membership, use database-enforced visibility and Row Level Security, and replace the fixed founder scope. Client checks are never a multi-user security boundary. POST origin checks and short process-local burst throttles supplement the production daily Redis budget.

## Validation

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm audit
```

With the development server on `127.0.0.1:3001` and Google Chrome installed:

```sh
npm run test:browser
npm run test:phase02
npm run test:forest
npm run test:voice
npm run test:dashboard
npm run test:live
npm run test:production
```

`test:browser` uses an isolated browser context and checks CRUD, persistence, filters, board, command search, routes, atmosphere controls, navigation, and overflow at 1440, 768 and 390px. `test:live` intentionally calls the configured providers and checks a real task proposal/approval, weather, focus countdown, a local typed voice command, intro rotation and console errors. It consumes a small Gemini request. Provider calls are not made by the unit tests. QA screenshots are in `artifacts/`.

`test:phase02` checks local routing, startup request counts, reminders, proposal approval, weather fallbacks, fixed atmosphere and six viewport sizes. It simulates browser speech APIs to test transcript, denial, speech events and cancellation; it does not claim a real microphone or audible output test.

`test:production` requires a completed build. It temporarily starts the production server on port 3002 with an ephemeral test password, verifies locked/unlocked integrations, cookie properties, request validation and cross-origin rejection, and then stops that server. It makes one authenticated weather request.

## Assets and boundaries

- `forest-reference.webp` is an AI-generated forest background adapted from the user's supplied design reference, with interface elements removed. `forest.webp` is the original generated scene. Neither is a photograph of Islamabad. The reference screenshot itself is not shipped in the app.
- HAMID OS monogram and voice visuals are original SVG/CSS work.
- Manrope is loaded and self-hosted by `next/font`. Lucide icons use the [ISC license](https://github.com/lucide-icons/lucide/blob/main/LICENSE). Font and package licenses remain with their respective distributions.
- 21st.dev was consulted for visual references. No catalog component code was copied; the provided image determined the composition.
- No Supabase, account sync, team authorization, external reminders, Google Calendar, native app, or PWA is implemented. Repeat/recurrence automation and project links/assignment management remain future extensions. Goals update locally; no background scheduler runs while the browser is closed.
- Weather imagery comprises six AI-generated variations of the same approved aerial forest plus the original night scene, not photographs of Islamabad. The built-in image tool prompt set is in `public/images/weather/prompts.json`; desktop/mobile WebPs are in the same folder. No image-generation API runs during app use.

See `PHASE02.md` for the current implementation map, browser limitations, security boundaries and verification record. `IMPLEMENTATION.md` records the original Phase 01 build.

See `VOICE-UPDATE.md` for the Google voice interaction, free Redis configuration, separate speech limits, updated dashboard styling and live integration checks. The owner’s private password file is ignored by Git.
