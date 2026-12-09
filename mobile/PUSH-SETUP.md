# Expo and Firebase Android push

Project setup on 9 December 2026. Supabase remains the app's authentication and workspace backend. Firebase is used for Android notification transport.

## Connected projects

| Service              | Project                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------- |
| Expo                 | [@hamid4386/hamid-os-mobile](https://expo.dev/accounts/hamid4386/projects/hamid-os-mobile)      |
| Expo project ID      | `935795a7-bb25-41ae-8e66-af0b80fb0483`                                                          |
| Firebase             | [hamid-os-4386-5a819](https://console.firebase.google.com/project/hamid-os-4386-5a819/overview) |
| Firebase Android app | `1:494484008412:android:d7e80c6e8667a603cbb319`                                                 |
| Android package      | `com.hamidos.app`                                                                               |

The Firebase account/project was verified through Firebase MCP. Billing is disabled. The first Cloud-only project `hamid-os-4386` was not used; the owner-created Firebase project ending in `5a819` is the configured target.

## Credentials and builds

- `app.config.ts` pins the Expo owner/project. Push was first verified on Android 1.0.1 (versionCode 2); the current update-enabled release is documented in [UPDATES.md](UPDATES.md).
- The existing internal Android signing identity is uploaded to Expo, preserving the certificate used by the previous local APK. Local signing material remains under ignored `.tools/signing/`.
- A dedicated `expo-push-sender` service account has only `roles/firebasecloudmessaging.admin` on this Firebase project. Its FCM v1 key is assigned to `com.hamidos.app` in Expo credentials. It is not an app credential or a Supabase service-role key.
- The private JSON is saved under ignored `.tools/firebase/hamid-expo-fcm.json`. Never commit, bundle or print it.
- The downloaded Android client configuration is ignored `mobile/google-services.json`. Expo has a secret **file variable** named `GOOGLE_SERVICES_JSON` for development, preview and production; local `.env.local` points to the local file.
- The three public app/backend configuration values are configured in those Expo environments. No weather, Gemini, ElevenLabs or Supabase service-role secrets were uploaded to mobile environments.
- Firebase stores the SHA-1 and SHA-256 certificates of the current internal signing key. A different future Google Play signing certificate must be registered separately.

Install the newly generated APK; the previous Phase 07 APK does not contain Firebase client configuration. No paid cloud build or store submission is required for the local internal APK.

The local build helper reserves up to 4096 MB of Java heap and 1024 MB of metaspace. The original 512 MB metaspace cap exhausted during R8 after adding Google Services. `-JavaHeapMB` and `-JavaMetaspaceMB` allow explicit workstation limits; `-SkipPrebuild` reuses completed native outputs for retries and JavaScript-only changes.

To restore the ignored Android client file on another authorized workstation:

```powershell
cd mobile
npx -y firebase-tools@latest login
npx -y firebase-tools@latest apps:sdkconfig ANDROID 1:494484008412:android:d7e80c6e8667a603cbb319 --project hamid-os-4386-5a819 --out google-services.json
```

This downloads the public Android SDK configuration. It does not download the private push service-account key. Set `GOOGLE_SERVICES_JSON=./google-services.json` in local `.env.local` before generating native files.

## Verification

Verified on the standalone signed Android APK:

- Firebase project/app IDs and Android package match the resolved Expo app config; Firebase billing is disabled.
- Version 1.0.1 installs as an update to the previous internal APK, signs in and loads the authorized Home.
- Opt-in registers exactly one Android installation in the existing owner-scoped `mobile_devices` table.
- A one-time private setup message was sent through Expo. Both its push ticket and FCM delivery receipt returned `ok`.
- The message appeared in the Android 16 Google APIs emulator's notification tray while HAMID OS was in the background. Tapping it opened the authorized Notifications screen.
- Online sign-out removed the registered installation from the server (one device before, zero after), cleared local notifications and removed the encrypted personal database. The acceptance emulator is signed out.
- Typecheck, lint and all eight native tests pass. The production web smoke also passes the nested mobile-device route validation without writing records.
- APK v2 signing verifies. The compiled JavaScript contains none of the configured private server credentials; a full APK scan found no private FCM key or server credential file.

Local operator evidence stays under ignored `artifacts/`, including `firebase-push-receipt.json`, `firebase-device-delivery.json` and `phase07-native/firebase-remote-notification.png`.

The original push acceptance APK was 77,323,098 bytes, with arm64-v8a/x86_64 libraries. SHA-256: `EE4E8AD2260F7794603E38D45E62AE3A8926D0591E470368500CDCDC47FB8BB0`. The current artifact remains `mobile/builds/HAMID-OS-preview.apk`; see [UPDATES.md](UPDATES.md) for its latest verified version and hash.

## Reliability fixes verified during setup

The Vercel ignore entry is anchored as `/mobile/`: an unanchored `mobile/` also excluded `src/app/api/mobile/devices`, returning an HTML page where JSON was expected. Registration now checks JSON content and `{ok:true}` before showing success, and the live smoke check verifies that this nested API route reaches authenticated validation.

The token listener reuses its received native token. Calling native token retrieval from that callback emitted another token event and recursively retriggered registration. Requests now have a timeout, registrations are deduplicated briefly, and pending registrations are serialized/inactivated before online sign-out so a slow token request cannot recreate a logged-out device.

## Scope

On a phone, install the new APK, sign in, open Notifications and select **Enable device reminders**, then allow Android notifications. That phone gets its own installation registration. No Expo Go app is needed for this standalone APK.

The app registers its account-bound device after notification permission, refreshes tokens, hides record details in previews, validates notification links and unregisters on online sign-out. Android emulators with Google Play services are supported for setup verification as well as physical phones. Remote registration failures preserve working local reminders and give a retry message.

This setup supplies notification transport. It does not create an automatic assignment/mention/business-event dispatcher or a background server scheduler. Local task/plan reminders continue to work. Such server-side dispatch needs explicit event/recipient rules and receipt handling before it is presented as automatic delivery.

iOS/APNs still needs an Apple Developer account, APNs credentials and separate acceptance. Physical-phone power-saving/network behavior needs device validation.
