import { SpeechFailure } from "./google-speech";

export const ELEVEN_VOICE = {
  id: "bIHbv24MWmeRgasZH58o",
  name: "Will",
  model: "eleven_v3",
};
export const elevenVoiceSettings = {
  stability: 0.5,
  similarity_boost: 0.8,
  speed: 1.0,
};
export function elevenVoice() {
  return {
    id: process.env.ELEVENLABS_VOICE_ID ?? ELEVEN_VOICE.id,
    name: process.env.ELEVENLABS_VOICE_NAME ?? ELEVEN_VOICE.name,
    model: process.env.ELEVENLABS_MODEL ?? ELEVEN_VOICE.model,
  };
}

const romanUrdu = new Set(
  "aap aaj kal kaam mujhe tum tumhara tumhari tumhare kaisay kaise kaisa karna karein karen karenge karo karunga karte krna krny krdo rahe raha rahi nahi nahin chahiye liye aur aik ek waqt tayyar bohat zaroor theek apna apni apne hum agla agli mera meri mere meray kya kia kyun kyu shukriya salaam salam assalam alaikum walaikum assalamualaikum".split(
    " ",
  ),
);
const romanGrammar = new Set(
  "hai hain ho hoon hun mein main ka ki ke ko se ne tou toh to par kr kar hay hy yeh ye woh wo bhi bas ab acha achha ji".split(
    " ",
  ),
);
export function speechLanguage(text: string, preferred = "en-PK"): "ur" | "en" {
  if (/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(text)) return "ur";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const strong = words.filter((w) => romanUrdu.has(w)).length;
  const grammar = new Set(words.filter((w) => romanGrammar.has(w))).size;
  if (
    strong >= 2 ||
    (strong >= 1 && grammar >= 1) ||
    grammar >= 3 ||
    words.some((w) => ["shukriya", "assalamualaikum", "alaikum"].includes(w))
  )
    return "ur";
  return preferred === "ur-PK" ? "ur" : "en";
}

export async function synthesizeEleven(
  text: string,
  language: "ur" | "en",
  request: typeof fetch = fetch,
) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key)
    throw new SpeechFailure(
      "not-configured",
      "ElevenLabs voice is not configured on the server.",
      503,
    );
  const voice = elevenVoice();
  if (
    !/^[A-Za-z0-9_-]{10,100}$/.test(voice.id) ||
    !["eleven_v3", "eleven_v3_conversational"].includes(voice.model)
  )
    throw new SpeechFailure(
      "configuration",
      "Configure an ElevenLabs voice and an Urdu-capable v3 model.",
      503,
    );
  let response: Response;
  try {
    response = await request(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.id)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
          "xi-api-key": key,
        },
        body: JSON.stringify({
          text,
          model_id: voice.model,
          language_code: language,
          voice_settings: elevenVoiceSettings,
        }),
        signal: AbortSignal.timeout(35000),
      },
    );
  } catch {
    throw new SpeechFailure(
      "network",
      "ElevenLabs voice could not connect. Try again or use browser voice.",
    );
  }
  if (!response.ok) {
    const limited = [402, 429].includes(response.status);
    throw new SpeechFailure(
      limited ? "quota" : "provider",
      limited
        ? "ElevenLabs voice allowance reached. Browser voice is still available."
        : response.status === 401 || response.status === 403
          ? "ElevenLabs rejected the voice credentials. Check the server configuration."
          : "ElevenLabs could not generate this voice. Try a shorter response.",
      limited ? 429 : 502,
    );
  }
  let audio: Buffer;
  try {
    audio = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new SpeechFailure(
      "network",
      "The voice download was interrupted. Please retry.",
    );
  }
  const mp3 =
    audio.subarray(0, 3).toString() === "ID3" ||
    (audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0);
  if (
    !response.headers.get("content-type")?.includes("audio/mpeg") ||
    !mp3 ||
    audio.length < 100 ||
    audio.length > 4 * 1024 * 1024
  )
    throw new SpeechFailure(
      "invalid-response",
      "ElevenLabs returned unsupported audio.",
    );
  const cost = response.headers.get("character-cost");
  const characters =
    cost !== null && Number.isFinite(Number(cost)) && Number(cost) >= 0
      ? Math.ceil(Number(cost))
      : undefined;
  return { audio, mime: "audio/mpeg" as const, characters };
}
