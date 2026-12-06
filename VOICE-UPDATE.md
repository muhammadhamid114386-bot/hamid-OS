# Google voice and dashboard update

## Voice interaction

The bottom-right HAMID Voice control stays on the current page. Click it to listen; the final transcript is sent automatically, the answer plays, and an active session listens again after playback. Click during speech to interrupt. Stop ends the session, aborts pending client work, and releases microphone tracks. Listening, transcription, reasoning and speaking have separate inline states. Google audio uses the real microphone/playback analyser level for the equalizer. No voice dialog covers the dashboard.

The keyboard icon opens compact optional typing controls. Workspace-changing proposals still require explicit approval. A first-use private password unlock appears in this same control; the password is saved only in the ignored `.hamid-private-access.txt` on the owner's computer. It is never bundled or committed. The server issues a Secure, HttpOnly, SameSite Strict cookie for 24 hours.

A time-appropriate greeting follows the introduction when browser audio permission allows it. Otherwise **Play Greeting** supplies the required user gesture. Microphone permission is requested only after clicking the voice control. Settings includes **Speak my greeting** and language/volume controls. Browser speech remains a fallback when Google playback cannot run; errors and permission denial leave the answer available as text.

## Live Google integration

- ASR: `gemini-3.5-transcribe`, accepting bounded 15-second microphone clips in supported WebM/Opus, MP4 or Ogg formats. English, Urdu and mixed speech are preserved. Silence is stopped locally without a provider request.
- Output: `gemini-3.8-flash-lite-tts`, voice `Kore`, via server-side `generateContent`. Returned PCM is wrapped in WAV when required; WAV is decoded and played through AudioContext. Browser audio controls and visibility cancellation avoid overlapping sessions.
- Reasoning: the existing configured Gemini text model, only for questions that need it. Simple time/weather/task-priority queries remain local after transcription.

The former browser-only recognition path depended on browser support and service availability, required a separate dialog/send action, and did not provide reliable Google audio. Both Google ASR and TTS now have dedicated protected endpoints and were verified with the supplied provider account.

## Persistent limits

The **Free** Upstash Redis resource `hamid-voice-budget` is connected to Vercel production. Google credentials, the private access password, speech model IDs, and speech limits are server-only Vercel secrets. Redis REST credentials are injected by the integration.

Speech has an independent atomic daily allowance: **60 provider requests and 50,000 tokens** per Islamabad date. Recognition and speech each use a request; repeated identical speech can use a ten-minute cached audio result. Shared atomic reservations bound overlapping requests, while request-specific leases let a new recognition finish after interrupted speech. Duplicate IDs cannot spend twice. Provider-reported usage is settled idempotently; missing usage retains a conservative reservation. The text assistant keeps its separate 8-request / 10,000-token defaults. Limits are application safeguards rather than provider billing guarantees.

Production refuses paid provider work without persistent budget storage. POST origin checks, request validation, bounded audio/text and private access apply to both speech endpoints. Captured microphone audio is sent to Google for transcription and is not written to application storage; generated audio is cached temporarily. Provider processing is governed by the configured Google account.

## Dashboard styling

The supplied Today Overview image determines the visual direction: cyan-edged dark glass, green/cyan/lilac metric tints, a larger chart/ring section, task breakdown and a forest-backed focus action. Manrope is self-hosted through Next's font loader, with heavier headings and supporting text throughout the workspace. Other overview cards share the same surface treatment. Existing forest imagery, fixed navigation and local workspace records remain in place.

All displayed numbers derive from tasks and focus sessions. There are no invented percentage increases. Today charts recorded completion timestamps through the current Islamabad hour; Week shows seven daily completion rates; Month shows six five-day periods. Future time points stay empty. The breakdown partitions today's due tasks exactly. The focus action opens the real task editor.

## Verification

- Unit coverage includes speech input/provider failures, PCM/WAV handling, separate speech budgets, overlapping reservations, idempotent settlement, caching isolation and finite caps.
- Simulated browser checks cover final-transcript auto-send, local routing, distinct speech events, interruption, stop, denied/unsupported recognition and inline typing.
- A real Chromium MediaRecorder flow records a synthetic microphone fixture, calls Google ASR, routes the resulting question, then decodes/plays the real Google WAV. It also checks the actual inline password unlock and dashboard navigation. Physical microphone hardware and audible speakers cannot be verified by this automated check.
- Production-mode checks cover private speech access, real password unlock, Secure/HttpOnly cookies, foreign-origin rejection and public live weather.
- Dashboard checks cover loaded typography, metric reconciliation, Today/Week/Month controls, task opening without mutation and five viewport sizes. Forest checks cover six weather images, briefing/chart separation and fixed sidebar bounds.

Run `npm run test:voice`, `npm run test:dashboard`, `npm run test:phase02`, `npm run test:forest`, `npm run test:production`. `npm run test:voice:live` and `npm run test:voice:browser` intentionally make bounded real Google calls. The browser integration test expects `artifacts/google-voice-mic-fixture.wav`; this is a short spoken “What time is it?” WAV followed by three seconds of silence, generated locally for testing and excluded from Git. Set `VOICE_TEST_BASE` to the live origin to test the deployed voice interface.
