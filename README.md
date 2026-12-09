# HAMID OS

A private founder workspace with a cinematic forest dashboard. Built with Next.js 16.5, React 19, TypeScript, Supabase Auth/PostgreSQL, Radix Dialog and Recharts.

## Current implementation

- Private founder sign-in, logout, session refresh, password change and recovery UI. Public signup is disabled.
- Tasks, projects, milestones, goals, preferences, reminders, activity and measured focus sessions persist in Supabase with Row Level Security.
- One shared workspace store updates the dashboard, planner, My Day, analytics and assistant. Other devices receive changes on refresh or window focus; synchronization is not instantaneous realtime.
- Preserved forest imagery, weather-based themes, drifting mist, compact desktop Overview, mobile navigation, intro and inline voice dock.
- Gemini reasoning, Google transcription and ElevenLabs' young male Will voice use authenticated server routes and durable daily Redis budgets. Roman Urdu receives an Urdu language hint. Ordinary briefing/counting/navigation commands run locally.
- Review and import selected legacy browser records from Settings. Samples are excluded by default; the original browser storage stays intact.
- Recurring task schedules, reviewed daily time blocks, persistent notifications, controlled workflows, Gemini planning proposals and measured productivity reviews. See [PHASE04.md](PHASE04.md) for operating instructions, limits, test evidence, Cron rollout and rollback.

See [PHASE03.md](PHASE03.md) for the database design, migration/provisioning instructions, security model, test evidence, deployment status and limitations. Earlier design/integration records are in `IMPLEMENTATION.md`, `PHASE02.md` and `VOICE-UPDATE.md`; their browser-only authentication descriptions have been superseded.

See [ELEVENLABS.md](ELEVENLABS.md) for the current voice, Roman Urdu handling, server configuration and character limits. ElevenLabs replaces Google TTS; the earlier Google synthesis checks remain historical records.

## Run locally

Use Node.js 24 LTS. Install with `npm ci`, copy `.env.example` to `.env.local`, and configure the existing Supabase project's URL and publishable key plus any desired server integrations.

```sh
npm ci
npm run dev -- --port 3001
```

The ignored `.env.local` is already configured in the owner's checkout. Never commit it. Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are public client configuration; all weather, Google and Redis secrets stay server-side. The app does not require a service-role key at runtime.

For an isolated visual demo, set `HAMID_DEMO_MODE=true` in development. Production always requires authentication and never initializes sample data. An unconfigured production deployment displays the sign-in setup state.

## Verify

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` includes actual PostgreSQL migration/RLS/transaction tests using PGlite. Local Auth fixtures are clearly separated from hosted Supabase Auth checks.

```sh
node scripts/cloud-smoke.mjs
node scripts/cloud-ui-check.mjs
node scripts/cloud-sync-check.mjs
```

`node scripts/cloud-integrations-check.mjs` intentionally consumes one Gemini request and two speech requests to check the configured providers. It never approves a task proposal. This check passed on the live Vercel domain.

These operator checks read the ignored founder credential file. Smoke tests use real Auth and read-only workspace loading. UI tests intercept record writes with in-memory fixtures. The sync check uses two real Auth sessions, changes one preference and restores it. `node scripts/elevenlabs-check.mjs` checks real Roman Urdu generation, MP3 playback, cache and voice controls. Set `HAMID_BASE_URL` to test another deployment. Physical microphone hardware, speaker output and email inbox delivery require separate verification.

Earlier `test:browser`, `test:dashboard`, `test:phase02` and voice scripts describe the development demo/legacy integration gate. They must not be used to seed production with sample work. See the current verification matrix in `PHASE03.md`.

## Assets

Forest scenes are local AI-generated WebP illustrations adapted from the approved reference, not photographs of Islamabad. Weather selects an existing scene; the app never calls image generation at runtime. The monogram/motion are SVG/CSS, Manrope is self-hosted through `next/font`, and icons are Lucide. The Auth form structure was adapted from [PrebuiltUI Form on 21st.dev](https://21st.dev/@prebuiltui/components/form-1) using HAMID OS styles.

The live project is [hamid-os.vercel.app](https://hamid-os.vercel.app/). Production deploys from the repository's `main` branch.

## Native Android app — Phase 07

The separate [mobile application](mobile/README.md) uses Expo/React Native with the approved snowy-forest Home, secure founder login, shared Supabase records, encrypted personal offline storage and protected AI/voice endpoints. See [native verification](mobile/PHASE07.md), [design specifications](mobile/DESIGN.md) and the connected [Expo/Firebase Android push setup](mobile/PUSH-SETUP.md). It is not a WebView. Local APK build instructions and the remaining limits around automatic push dispatch and untested iOS are documented there.

Private Android installation and compatible automatic updates use Firebase App Distribution and Expo Update. See the [release plan and publishing guide](mobile/UPDATES.md). App update checks are available under More and Profile.
