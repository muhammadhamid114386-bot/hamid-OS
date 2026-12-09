# HAMID OS native mobile

Expo SDK 58, React Native and TypeScript. This is a native application using Expo Router; it does not embed the website. Android package and iOS bundle: `com.hamidos.app`. The Next.js web application stays at the repository root.

The owner-approved snowy forest Home is the visual specification. See [DESIGN.md](DESIGN.md) for extraction/metrics and [PHASE07.md](PHASE07.md) for verification and limitations.

Android private installation, compatible automatic updates, release commands and service limits are documented in [UPDATES.md](UPDATES.md). App updates are accessible from More and Profile.

## Setup

Install root and mobile dependencies because native screens share pure domain/planning/validation modules from `../src/lib`.

```powershell
# Repository root
npm ci
cd mobile
npm ci
Copy-Item .env.example .env.local
# Fill the three public configuration values.
npx expo run:android
```

Set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_API_URL`. Release API URLs require HTTPS. Reuse the existing authorized Supabase project. Never bundle Gemini, ElevenLabs, WeatherAPI, service-role, password or signing credentials.

SQLCipher requires a native build; Expo Go cannot run the authenticated cache. Run `npx expo start --dev-client` after installing a development build. Native folders are generated from config plugins, not hand-edited.

An isolated visual preview uses `EXPO_PUBLIC_DESIGN_PREVIEW=true` in the Metro process. It is visibly labelled as sample data, cannot access private Business/AI endpoints, and is disabled by `__DEV__` in release builds. Default: false.

```powershell
npm run typecheck
npm run lint
npx expo-doctor
node ../node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json --test tests/*.test.ts
```

## Architecture

- `src/app`: Home, Tasks, Projects, More, planner, editors, focus, goals, analytics, Business, notifications, profile, auth and assistant.
- `src/components`: navy cards, native forms, reference Home sections, floating dock and SVG orb.
- `src/theme`: Manrope, navy/ice palette and spacing.
- `src/services`: bearer API, chunked secure sessions, notifications, SQLCipher and mutation queue.
- `src/stores/workspace.tsx`: account lifecycle, authorized snapshots, real-time invalidation and synchronization.
- `assets/backgrounds/forest.webp`: clean existing snowy forest asset with no screenshot UI.

## Authentication and shared backend

Private founder login uses Supabase Auth and a publishable key. Sessions use chunked SecureStore persistence with atomic metadata. No public signup is implemented. Recovery uses PKCE and `hamidos://auth/reset`, now added to the current project's allowed redirects while preserving the web URLs. Sending/opening a real recovery email remains a manual acceptance check.

Native requests send a bearer access token without a browser Origin header. The server verifies it with Supabase, then checks trusted founder membership and RLS. Invalid bearer tokens never fall back to cookies. Existing browser cookie/CSRF behavior is preserved.

## Offline and synchronization

Each account has a SQLCipher database with a random 256-bit key in SecureStore. Cache opening fails closed if SQLCipher is missing. Android backup is disabled. Cache only personal tasks, non-client/non-team project summaries, goals, preferences and filtered accepted plans. Financial records and client/shared task payloads are not cached or queued. Business data is online-only and cleared on blur/background.

Eligible personal tasks can be created, edited, completed and reopened offline. Queue entries carry account/workspace, stable operation receipt ID and original record version. Retries reuse the receipt. Workspace revisions and record timestamps protect against overwriting newer edits. Unrelated changes may rebase; competing edits remain explicit conflicts. Inspect/discard drafts in More → Offline & sync.

Sign-out removes sessions, database, queue, cache key and local reminders. Authorization rejection clears private content at the next server verification. Offline access expires after seven days without an authorized snapshot; a disconnected device cannot learn immediate server revocation.

## Business, AI and voice

Business uses the existing founder-only CRM, clients, services, quotations, client projects, invoices, payments, revenue and expense endpoints. Common native forms support edits, single-line quote/invoice drafts, unverified payments, document issuance, receipt verification and paid-expense confirmation. The server calculates totals and enforces approved online transitions. Advanced corrections/allocations, file management, recurring billing configuration and multi-line document editing remain in the web application for this preview.

The center orb opens the assistant without starting a mic. Simple queries stay local; Gemini uses the authenticated backend with explicit mutation approval. Microphone permission is requested only after a tap. Recordings stop after 25 seconds and display a transcript before sending. Speech output uses the existing protected ElevenLabs endpoint, with explicit device-voice fallback. Listening/thinking/speaking/error states are distinct. Backgrounding stops recording/playback. Provider keys and AI history are not stored in the personal database.

## Notifications

Enable reminders requests permission explicitly. Local personal task/plan schedules respect preferences/quiet hours, use generic private previews and account-bound safe links, and are removed on sign-out. `/api/mobile/devices` supports multiple installations, token rotation and owner-scoped logout revocation.

Android schedules are inexact and may arrive after the requested time. Refreshing preserves an unchanged pending alarm for up to 15 minutes after its deadline, rather than cancelling it while Android is delaying delivery. Delivered/past reminders are never rescheduled in the past; completed, removed or disabled reminders are cancelled.

Notification taps are consumed once. Handling a tap and signing out clear Expo's stored response so an old task link cannot redirect the next login. Duplicate callbacks for the same notification/action are ignored.

Android push is connected to the owner's Expo and Firebase projects. The FCM v1 credential is stored in Expo, while the ignored Android client configuration is provided through `GOOGLE_SERVICES_JSON` locally and as an Expo secret file variable. See [PUSH-SETUP.md](PUSH-SETUP.md) for project IDs and current delivery evidence. A registered token alone does not prove device delivery. Automatic assignment/mention/business dispatch and iOS/APNs are separate integrations.

## Android builds

With a supported JDK/Android SDK installed, run from `mobile`:

```powershell
./scripts/build-android.ps1 -Configuration Development -Architectures x86_64
./scripts/build-android.ps1 -Configuration Preview -Architectures 'arm64-v8a,x86_64'
```

The helper uses `JAVA_HOME`/`ANDROID_HOME`, or this workstation's ignored `.tools` installation. Internal preview signing is generated once under `.tools/signing`; its password uses Windows DPAPI for the current account. Before moving machines, securely export the signing password from this Windows account and back up the keystore; copying the DPAPI file alone to another account cannot restore it. Never commit signing material. APKs go to ignored `mobile/builds/`. Release builds force design preview off.

`eas.json` also provides development, internal APK preview and production AAB profiles. The project is linked to `@hamid4386/hamid-os-mobile`; the existing internal Android signing key is also saved in Expo. Public configuration and the Firebase client file are assigned to the matching Expo environments. Cloud builds and store submissions have not been run; the verified preview is built locally.

For later JavaScript-only changes, `-SkipPrebuild` reuses the generated native project and compiler outputs. Regenerate after changing native packages, app configuration, plugins or signing mode; the preview helper checks that internal signing is already configured before allowing this option.

## Accessibility and iOS

Safe areas, native font scaling, accessible labels, at least 44dp controls, keyboard handling and reduced motion are supported. The dock stays fixed with bottom scroll clearance. iOS-compatible configuration/code is included, but iOS build and physical-device acceptance have not been tested on this Windows workstation.
