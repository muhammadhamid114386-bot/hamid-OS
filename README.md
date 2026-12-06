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
- Intro on a full page load, fifteen rotating statements, Escape/Skip, reduced motion, and no intro on internal navigation.
- Islamabad clock and greeting; four time-of-day treatments; live cached weather with explicit manual weather previews; adjustable forest intensity.
- Local task creation, editing, completion, deletion, duplication, description, project, priority, status, date, category, estimates, tags, and checklist steps.
- List and draggable desktop Kanban views, search, filters, sorting, task drawers, and Ctrl/Cmd+K workspace search. Status selection in the drawer provides a keyboard/touch alternative to dragging.
- My Day priorities based on due date and priority, blocked-work exclusion, capacity feedback, due/overdue/completed sections.
- Projects, new project creation, status changes, equal-weight task progress, milestone toggles, and autosaved notes.
- Day/week/month planner, date navigation, Sunday/Monday preference, mobile agenda.
- Weekly completion charts, distribution, period-filtered analytics, focus history, editable goal progress, activity history, JSON export and confirmed reset.
- A real 25-minute focus countdown that continues during internal navigation and logs a completed session. Closing the tab ends the active timer.
- Live Gemini text chat with bounded task/project context, real per-response token counts, session conversation persistence, error states, and task proposals that require explicit approval or editing before local execution.
- Original voice-orb visual preview. No microphone, speech recognition, speech synthesis, or live voice provider is activated.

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

Most components share CSS tokens in `src/app/globals.css`: navy background, slate translucent surfaces, icy cyan accent, muted blue text, a common 19px card radius, and 18px overview gaps. The fixed screenshot direction takes precedence over a generic dashboard style. Native CSS provides the design system; no Tailwind or animation runtime is needed. CSS controls entrances and atmosphere transitions, Recharts controls charts, and Radix handles interactive dialog focus/escape behavior.

Project progress is completed task count divided by total linked task count. Tasks have equal weight; manually checked milestones are independent. Work distribution counts task categories. Weekly output uses `completedAt` in Islamabad time. Overview completion is based on tasks scheduled for the current date. All-time project progress is labeled separately from analytics date filters.

## Live integrations

`GET /api/weather` calls WeatherAPI for Islamabad over HTTPS, with a ten-second timeout and a fifteen-minute Next.js data cache. Only normalized conditions, temperature and provider timestamp reach the browser. It does not request geolocation. Manual previews do not claim to be live weather.

`POST /api/assistant` calls Gemini from the server with a 35-second timeout, bounded messages/history/context, Zod request/response validation, and a 2,048-token output ceiling. It accepts a text response and at most one proposed task. No model output directly executes code or performs workspace mutations. Only the user's approval saves the local task. Usage is actual returned tokens for this browser-tab session, not an account billing meter.

The current model was verified with a real generated answer and task proposal. The initially tried `gemini-2.5-flash` was listed by Google but rejected for this account; Google's response recommended `gemini-3.5-flash-lite`.

Official references: [Next.js App Router](https://nextjs.org/docs/app), [WeatherAPI documentation](https://www.weatherapi.com/docs/), [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite).

## Production / Vercel

```sh
npm run build
npm start
```

Use the Next.js Vercel preset and import this project. Set the three provider variables above and a strong `APP_ACCESS_PASSWORD` in Vercel's server environment. Production API routes deliberately refuse provider calls until this password is set. In Settings, use the password to unlock integrations for 24 hours. The signed cookie is HTTP-only, SameSite Strict, and Secure in production. The password itself is never exported to the client. Deployment access was not available and this project has not been published.

The password protects provider calls; it is **not** multi-user account authentication. The workspace remains browser-local. Same-origin checks protect POSTs. In-memory per-process throttles reduce accidental request bursts (10 assistant requests/minute); they are not a global distributed quota or durable billing cap. Add a shared rate limiter and authenticated accounts before opening this to multiple people.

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
npm run test:live
npm run test:production
```

`test:browser` uses an isolated browser context and checks CRUD, persistence, filters, board, command search, routes, atmosphere controls, navigation, and overflow at 1440, 768 and 390px. `test:live` intentionally calls the configured providers and checks a real task proposal/approval, weather, focus countdown, voice preview, intro rotation and console errors. It consumes a small Gemini request. Provider calls are not made by the unit tests. QA screenshots are in `artifacts/`.

`test:production` requires a completed build. It temporarily starts the production server on port 3002 with an ephemeral test password, verifies locked/unlocked integrations, cookie properties, request validation and cross-origin rejection, and then stops that server. It makes one authenticated weather request.

## Assets and boundaries

- `forest-reference.webp` is an AI-generated forest background adapted from the user's supplied design reference, with interface elements removed. `forest.webp` is the original generated scene. Neither is a photograph of Islamabad. The reference screenshot itself is not shipped in the app.
- HAMID OS monogram and voice visuals are original SVG/CSS work.
- Roboto is loaded and self-hosted by `next/font`. Lucide icons use the [ISC license](https://github.com/lucide-icons/lucide/blob/main/LICENSE). Font and package licenses remain with their respective distributions.
- 21st.dev was consulted for visual references. No catalog component code was copied; the provided image determined the composition.
- No Supabase, account sync, team authorization, external reminders, Google Calendar, native app, or PWA is implemented. Repeat/recurrence automation and project links/assignment management remain future extensions. Goals update locally; no background scheduler runs while the browser is closed.
- Manual atmospheric previews are CSS lighting/weather layers over the same optimized forest image, not six separately sourced photographs.

See `IMPLEMENTATION.md` for the actual verification record and design review notes.
