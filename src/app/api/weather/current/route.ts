import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { guard } from "@/lib/server-access";
import { fetchWeather, staleWeather, WeatherFailure } from "@/lib/weather";
const currentWeather = unstable_cache(
  async () => fetchWeather(process.env.WEATHER_API_KEY ?? ""),
  ["islamabad-weather-v2"],
  { revalidate: 1500 },
);
export async function GET(req: NextRequest) {
  const denied = guard(req, 30);
  if (denied) return denied;
  if (req.nextUrl.searchParams.size)
    return NextResponse.json(
      {
        error: "This endpoint supports only the configured Islamabad location.",
        code: "invalid-location",
      },
      { status: 400 },
    );
  try {
    const startedAt = Date.now();
    const w = await currentWeather();
    return NextResponse.json(
      {
        ...w,
        isStale: staleWeather(w),
        dataStatus: staleWeather(w)
          ? "stale"
          : Date.parse(w.fetchedAt) < startedAt
            ? "cached"
            : "live",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const e =
      error instanceof WeatherFailure
        ? error
        : new WeatherFailure("provider", "Weather is temporarily unavailable.");
    return NextResponse.json(
      { error: e.message, code: e.code },
      {
        status: e.code === "missing-key" ? 503 : 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
