import { NextRequest, NextResponse } from "next/server";
import { unstable_cache, revalidateTag } from "next/cache";
import { guard } from "@/lib/server-access";
import { fetchWeather, staleWeather, WeatherFailure } from "@/lib/weather";
const currentWeather = unstable_cache(
  async () => fetchWeather(process.env.WEATHER_API_KEY ?? ""),
  ["islamabad-weather-v3"],
  { revalidate: 1500, tags: ["islamabad-weather"] },
);
export async function GET(req: NextRequest) {
  const denied = guard(req, 30, { private: false });
  if (denied) return denied;
  if (
    [...req.nextUrl.searchParams].some(
      ([key, value]) => key !== "refresh" || value !== "1",
    )
  )
    return NextResponse.json(
      {
        error: "This endpoint supports only the configured Islamabad location.",
        code: "invalid-location",
      },
      { status: 400 },
    );
  try {
    const startedAt = Date.now();
    let w = await currentWeather();
    // Reuse a shared minute of provider data even on explicit refresh; never an arbitrary proxy.
    if (
      (req.nextUrl.searchParams.get("refresh") === "1" || staleWeather(w)) &&
      startedAt - Date.parse(w.fetchedAt) >= 60000
    ) {
      revalidateTag("islamabad-weather", { expire: 0 });
      try {
        w = await currentWeather();
      } catch (error) {
        return NextResponse.json(
          {
            ...w,
            isStale: true,
            dataStatus: "stale",
            error:
              error instanceof WeatherFailure
                ? error.message
                : "Weather refresh failed. Last known observation retained.",
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
    }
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
