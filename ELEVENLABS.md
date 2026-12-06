# ElevenLabs voice for HAMID OS

The assistant now speaks through **Will**, ElevenLabs' premade young adult male conversational voice (`bIHbv24MWmeRgasZH58o`). `eleven_v3` supports Urdu, unlike the older Multilingual v2/Flash v2.5 models. It is available with the connected account and was verified with an actual Roman Urdu generation. No paid upgrade or custom voice clone was created.

The existing voice orb, inline controls, listening/speaking animations, playback speed, volume, Stop and browser fallback remain. Google still transcribes microphone audio; Gemini still handles reasoning. The voice dock identifies **Will · ElevenLabs** during replies and **Google transcription** while listening. Settings identifies the browser voice picker as fallback-only.

The first interaction waits for the shared voice-readiness request instead of switching to browser speech while configuration is still loading. Repeated checks reuse that pending request. Stop cancels pending preparation as well as active playback. The browser test deliberately delays readiness to cover this first-click case.

## Language and delivery

The server selects `language_code=ur` for Urdu script and common Roman Urdu phrases even when the saved preference is English. Ordinary English keeps `en`; the Urdu preference is the fallback for ambiguous text. This is a small deterministic language detector, not an extra translation/model request. Displayed answers are not rewritten. Unusual spellings or ambiguous mixed-language phrases may need the Urdu language preference.

Voice settings use natural stability `0.5`, similarity `0.8` and generation speed `1.0`. The browser continues applying the user's playback speed and volume. Output is MP3 at 44.1 kHz/128 kbps, decoded by the existing Web Audio playback path. The model receives only the spoken reply text; microphone recordings continue going to the existing Google transcription route.

## Server configuration

| Variable | Value / purpose |
| --- | --- |
| `ELEVENLABS_API_KEY` | Server secret, stored in ignored local environment and Vercel's sensitive production configuration |
| `ELEVENLABS_MODEL` | `eleven_v3` |
| `ELEVENLABS_VOICE_ID` | `bIHbv24MWmeRgasZH58o` |
| `ELEVENLABS_VOICE_NAME` | `Will` |
| `ELEVENLABS_DAILY_REQUEST_LIMIT` | `40` |
| `ELEVENLABS_DAILY_CHARACTER_LIMIT` | `2000` |

The connected account was the free tier. The app never upgrades billing. Provider plan/quota restrictions still apply independently of the application's limits.

`POST /api/speech/synthesize` retains verified founder Auth, same-origin validation, bounded request/text size and burst throttling. No credential is returned to the browser. The daily voice budget uses atomic Redis reservations measured in **characters**, separately from Gemini's text and Google ASR token budgets. Repeated settlements are idempotent, counters use the original Karachi day, and missing provider usage keeps the reservation conservatively. Production fails closed without persistent budget storage.

Cached MP3 replies are scoped to the authenticated workspace and keyed by provider, model, voice, settings, detected language and text. They expire after ten minutes. A cache hit does not make another ElevenLabs generation request. Browser speech remains a clearly labelled fallback if ElevenLabs or its allowance is unavailable; Google TTS is no longer the production synthesis route.

## Verification

- 31 tests passed, including Roman Urdu/English detection, MP3 validation, provider-error redaction, character/request limits, scope isolation and idempotent settlement.
- A real Roman Urdu sample was generated from the supplied account and its spoken content recovered through Google ASR.
- `node scripts/elevenlabs-check.mjs` passed locally with real founder Auth, actual ElevenLabs MP3, Urdu language hint, cache replay, Google transcription, Web Audio decoding/playback, speaking animation, voice-source label and Stop. It writes no task records or preferences.
- Physical speaker output and subjective voice preference are not automated assertions. A generated sample is saved under ignored `artifacts/elevenlabs-roman-urdu.mp3` for local review.

Run the same check against production with `HAMID_BASE_URL=https://hamid-os.vercel.app`. It consumes a few short speech requests. The general `cloud-integrations-check.mjs` now understands ElevenLabs MP3 output and retains Google ASR.

References: [ElevenLabs models and languages](https://elevenlabs.io/docs/overview/models), [speech endpoint](https://elevenlabs.io/docs/api-reference/text-to-speech/convert), [available voice filtering](https://elevenlabs.io/docs/api-reference/voices/search).
