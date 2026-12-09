# Android installation and updates

## Delivery plan

1. Distribute the signed Android APK privately with Firebase App Distribution. Access is limited to the owner's invited Google account. Native updates retain the Android package and signing certificate.
2. Publish compatible JavaScript and asset changes with Expo Update on the `production` channel. A native fingerprint prevents an update from loading on an incompatible Android runtime.
3. Keep an App updates screen under More and Profile. It checks compatible updates and the authenticated `/api/mobile/release` endpoint for newer Android builds. Pending edits and running focus sessions block a manual restart.

No paid plan, billing account, Play Store submission, or automatic CI publisher is required for this setup. A Git push deploys the website; publishing an Android update is a separate explicit command below.

## Install once

The current release is **1.0.3, Android build 4**, with the HO icon and readability improvements. Install it once for the new native icon. Earlier APKs before 1.0.2 also lack Expo Update. Open the private Firebase release link with the invited Google account, accept the invitation, and allow installation if Android asks. Keep the existing HAMID OS installation; do not uninstall it before updating.

The app still uses the existing private Supabase founder login. Your Google tester account grants access to the install page, not to workspace data.

[Install Android 1.0.3 from Firebase](https://appdistribution.firebase.google.com/testerapps/1:494484008412:android:d7e80c6e8667a603cbb319/releases/06u8p548o9u98). The owner-selected tester account has been added and the release distributed. Invitation acceptance and installation on the owner's physical phone remain a user step.

## Compatible changes

When the installed release opens online, it checks for and downloads compatible improvements without blocking the current screen. They apply on a later app launch. More → App updates also supports Check, Download, and Restart. Saving open work first remains necessary; restart never happens automatically during an active screen.

Publish from an authorized Expo CLI login:

```powershell
cd mobile
npm run typecheck
npm run lint
node ../node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json --test tests/*.test.ts
./scripts/publish-update.ps1 -Channel production -Message 'Describe the improvement'
```

The helper explicitly selects Android, the matching Expo environment, and the channel. The `preview` channel is separate; testing it requires a build made for `preview`. Public API/Supabase configuration must match the intended environment. Local `GOOGLE_SERVICES_JSON` must refer to the same ignored Android client file used by the build. Provider credentials remain on the server.

Update results and logs go under ignored `mobile/builds/`. Compare the published runtime with the intended APK. Adding/upgrading native libraries, changing permissions/config plugins, or changing the native fingerprint requires a new APK instead of expecting old installations to load the update.

## Native Android releases

Increase `version` and `android.versionCode` in `app.config.ts`, then build with the same signing identity and production update channel:

```powershell
cd mobile
./scripts/build-android.ps1 -Configuration Preview -UpdateChannel production -Architectures 'arm64-v8a,x86_64'
./scripts/distribute-android.ps1 -ReleaseNotesFile ./releases/1.0.3.txt -TestersFile ../.tools/firebase/testers.txt
```

The tester file is private and ignored. Supply only explicitly authorized recipients; distribution sends invitation/release emails. Alternatively use an existing authorized tester group with `-Groups`. The distribution helper stores Firebase's JSON result under ignored `builds/firebase-release.json`; use its `testingUri`, never its short-lived signed binary URL.

The publish/distribute helpers call `scripts/notify-mobile-update.mjs` after a successful production publication. It authenticates with the private local founder login (or an explicitly supplied `HAMID_RELEASE_ACCESS_TOKEN`) and calls the protected release endpoint. Keep the login file and tokens out of Git/Expo bundles. `-SkipNotification` opts out for an operator-only publication; preview OTA updates do not alert production devices.

The endpoint keeps native release metadata and a latest announcement in the existing free Redis store, protects native build order, and deduplicates accepted push deliveries per release/token. It sends generic previews only to that founder's registered Android devices. The app shows an update notice, bell indicator and Notifications entry; the device also receives a remote push even while the app is backgrounded. Retrying the same successful CLI result retries failed devices and skips accepted ones. Firebase separately emails invited testers about distributed native releases.

Keep `src/lib/mobile-release.ts` at the repository root current as an offline-store fallback, then deploy the web backend. Android requires installation confirmation for a new APK; it cannot be silently replaced like a compatible Expo update. Using only the Firebase console does not invoke the private push publisher; use the supplied command for the complete release workflow.

In Notifications, **Enable device reminders** registers that installation. **Send test notification** waits for the actual matching device callback, rather than equating a server ticket with delivery. A test is limited to once per 30 seconds per installation. Another phone must opt in and run its own delivery test.

## Free service limits

This is private distribution rather than a public app-store listing. Firebase keeps a release available for **150 days**; installed copies keep running after that release expires. Publish a fresh native build before the install link expires. See [Firebase's retention explanation](https://firebase.google.com/docs/app-distribution/troubleshooting?platform=android).

Expo's Free plan currently includes updates for **1,000 monthly active users** and limited bandwidth. No paid upgrade is enabled. Check the current [Expo pricing](https://expo.dev/pricing) and [free-plan limits](https://docs.expo.dev/billing/faq/) before increasing distribution.

## Verification

Initial 1.0.2 setup verified on 9 December 2026:

- Signed standalone Android **1.0.2 / build 3**, arm64-v8a and x86_64. It installs over the previous APK with the existing signing certificate.
- APK size: **78,042,548 bytes**. SHA-256: `DD8449A25537E4BF4D82B1912440AAA73B72E2E540141A65346DFDC0D92AB201`.
- Firebase release `3snt8idvt73p0` contains version 1.0.2/build 3. The authorized tester account is present in App Distribution.
- Production native fingerprint and published OTA runtime both equal `76340253de8166d6e52fc6634b9fa522decfc614`.
- [Published Expo update](https://expo.dev/accounts/hamid4386/projects/hamid-os-mobile/updates/0bc0d82f-140a-456d-9860-234a4728f74b), Android update ID `01a25b8e-0b19-7285-939d-a3a33c7e0147`.
- The Android emulator first displayed the embedded label “Automatic updates enabled” and downloaded the update in the background. After closing and reopening the app, it displayed “Automatic updates are ready” without another APK installation. Native version/build stayed 1.0.2/3 and the existing founder session was retained.
- The installed App updates screen reaches the production Expo update service and reports the latest compatible improvements.
- Web typecheck, lint, production build and 60 tests pass. Native typecheck, lint and all 10 tests pass, including trusted install-link validation, build comparison and restart guards. The local production smoke verifies authenticated release metadata and rejects access after logout.
- APK signing verification and private FCM/server-secret scans pass. No provider secret or signing material is committed or bundled.

Operator logs and private screenshots remain under ignored `artifacts/`; APKs and CLI results remain under ignored `mobile/builds/`. This acceptance used an Android Google APIs emulator. Physical-phone installation/network/power-saving behavior is not claimed as tested.

Current 1.0.3 build: **78,778,629 bytes**, arm64-v8a/x86_64, same signing certificate. SHA-256: `5DDD117D318587191A482E4B6A28CA78C20013E3B52205A93A2D4910E00D0550`. Runtime: `595861dc1463c76fb5592cd1291ccbdd055e96a0`. Firebase release: `06u8p548o9u98`. The installed app received its remote test and confirmed delivery; the native release announcement was accepted for three owner registrations. Web's 62 tests, native's 11 tests, both typecheck/lint checks, the production build and live protected-route smoke pass. See [READABILITY.md](READABILITY.md) for visual/performance changes.

The [1.0.3 production OTA](https://expo.dev/accounts/hamid4386/projects/hamid-os-mobile/updates/8d6086a7-2ba2-4212-8888-96d180a243b1) uses the same native runtime; Android update ID: `01a25bf3-8dad-7409-8b66-84df91fa2f56`. The installed app displayed “Readability and update alerts are ready” after reopening, retained its founder session and remained native 1.0.3/build 4. Its manual check reached the production update service. A remote update alert addressed only to the emulator opened App updates from the background; three further foreground cycles retained the screen and session.

The three OTA push tickets were accepted, but later provider receipts were **two OK and one DeviceNotRegistered**. A receipt is distinct from a ticket, and neither proves that another physical phone displayed the alert. The app's matching on-device test is the delivery check. See [Expo's receipt and expired-token guidance](https://docs.expo.dev/push-notifications/sending-notifications/#check-push-receipts-for-errors). An old invalid registration remains an operator cleanup item; no device was removed by guessing its identity.

One emulator notification-open attempt produced an Android input-focus ANR while the guest was reporting 94% CPU usage, primarily kernel time. The trace did not establish an application-code cause. After stopping build daemons and restoring standard emulator animation scales, the cold-open/OTA check, remote notification tap and three resume checks above passed. No physical-phone performance guarantee is inferred from this emulator result.
