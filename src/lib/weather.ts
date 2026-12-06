import { z } from "zod";
export const WEATHER_TTL = 25 * 60 * 1000;
export const weatherSchema = z.object({
  location: z.string().min(1),
  timezone: z.string().min(1),
  temperatureC: z.number().min(-100).max(70),
  feelsLikeC: z.number().min(-120).max(80),
  conditionCode: z.number().int(),
  conditionText: z.string().min(1),
  category: z.enum([
    "clear",
    "partly-cloudy",
    "cloudy",
    "fog",
    "rain",
    "storm",
    "snow",
    "unknown",
  ]),
  humidity: z.number().min(0).max(100),
  windKph: z.number().nonnegative(),
  cloudCover: z.number().min(0).max(100),
  precipitationMm: z.number().nonnegative(),
  isDay: z.boolean(),
  observedAt: z.iso.datetime(),
  fetchedAt: z.iso.datetime(),
  source: z.literal("weatherapi"),
  isStale: z.boolean(),
});
export type CurrentWeather = z.infer<typeof weatherSchema>;
export type WeatherCategory = CurrentWeather["category"];
// WeatherAPI's official numeric code list, including haze/dust additions:
// https://www.weatherapi.com/docs/weather_conditions.json. Unknown future codes remain neutral.
const groups: Record<Exclude<WeatherCategory, "unknown">, number[]> = {
  clear: [1000],
  "partly-cloudy": [1003],
  cloudy: [1006, 1009],
  fog: [1012, 1015, 1018, 1030, 1033, 1036, 1039, 1042, 1045, 1048, 1135, 1147],
  rain: [
    1063, 1072, 1150, 1153, 1168, 1171, 1180, 1183, 1186, 1189, 1192, 1195,
    1198, 1201, 1240, 1243, 1246,
  ],
  storm: [1021, 1024, 1027, 1087, 1273, 1276],
  snow: [
    1066, 1069, 1114, 1117, 1204, 1207, 1210, 1213, 1216, 1219, 1222, 1225,
    1237, 1249, 1252, 1255, 1258, 1261, 1264, 1279, 1282,
  ],
};
export function weatherCategory(code: number): WeatherCategory {
  return (
    (Object.keys(groups) as Exclude<WeatherCategory, "unknown">[]).find(
      (category) => groups[category].includes(code),
    ) ?? "unknown"
  );
}
const rawSchema = z.object({
  location: z.object({ name: z.string().min(1), tz_id: z.string().min(1) }),
  current: z.object({
    temp_c: z.number(),
    feelslike_c: z.number(),
    condition: z.object({ code: z.number().int(), text: z.string().min(1) }),
    humidity: z.number(),
    wind_kph: z.number(),
    cloud: z.number(),
    precip_mm: z.number(),
    is_day: z.union([z.literal(0), z.literal(1)]),
    last_updated_epoch: z.number().positive(),
  }),
});
export function normalizeWeather(
  raw: unknown,
  now = new Date(),
): CurrentWeather {
  const { location, current: c } = rawSchema.parse(raw);
  return weatherSchema.parse({
    location: location.name,
    timezone: location.tz_id,
    temperatureC: c.temp_c,
    feelsLikeC: c.feelslike_c,
    conditionCode: c.condition.code,
    conditionText: c.condition.text,
    category: weatherCategory(c.condition.code),
    humidity: c.humidity,
    windKph: c.wind_kph,
    cloudCover: c.cloud,
    precipitationMm: c.precip_mm,
    isDay: !!c.is_day,
    observedAt: new Date(c.last_updated_epoch * 1000).toISOString(),
    fetchedAt: now.toISOString(),
    source: "weatherapi",
    isStale: false,
  });
}
export function staleWeather(w: CurrentWeather, now = Date.now()) {
  return (
    now - Date.parse(w.fetchedAt) >= WEATHER_TTL ||
    now - Date.parse(w.observedAt) > 90 * 60000 ||
    Date.parse(w.fetchedAt) > now + 60000
  );
}
export class WeatherFailure extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function fetchWeather(key: string, request: typeof fetch = fetch) {
  if (!key)
    throw new WeatherFailure("missing-key", "Weather is not configured.");
  let response: Response;
  try {
    response = await request(
      `https://api.weatherapi.com/v1/current.json?key=${encodeURIComponent(key)}&q=Islamabad&aqi=no`,
      { cache: "no-store", signal: AbortSignal.timeout(10000) },
    );
  } catch {
    throw new WeatherFailure(
      "network",
      "Weather network request failed or timed out.",
    );
  }
  let raw;
  try {
    raw = await response.json();
  } catch {
    throw new WeatherFailure(
      "invalid-response",
      "Weather provider returned unreadable data.",
    );
  }
  if (!response.ok) {
    const code = raw?.error?.code;
    throw new WeatherFailure(
      code === 2007
        ? "quota"
        : code === 2006 || code === 2008
          ? "invalid-key"
          : "provider",
      code === 2007
        ? "Weather provider quota is exhausted."
        : code === 2006 || code === 2008
          ? "Weather provider rejected the configured key."
          : "Weather is temporarily unavailable.",
    );
  }
  try {
    return normalizeWeather(raw);
  } catch {
    throw new WeatherFailure(
      "invalid-response",
      "Weather provider returned unexpected fields.",
    );
  }
}
export function atmosphereWeather(w: CurrentWeather | null) {
  return !w
    ? "clear"
    : w.category === "rain"
      ? "rainy"
      : w.category === "storm"
        ? "stormy"
        : w.category === "snow"
          ? "snowy"
          : w.category === "fog"
            ? "foggy"
            : w.category === "cloudy" || w.category === "partly-cloudy"
              ? "cloudy"
              : w.temperatureC < 8
                ? "cold"
                : "clear";
}
