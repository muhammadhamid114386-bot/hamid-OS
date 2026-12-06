import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/server-access";
export async function GET(req: NextRequest) {
  const denied = guard(req, 30);
  if (denied) return denied;
  const key = process.env.WEATHER_API_KEY;
  if (!key)
    return NextResponse.json(
      { error: "Weather is not configured." },
      { status: 503 },
    );
  try {
    const response = await fetch(
      `https://api.weatherapi.com/v1/current.json?key=${encodeURIComponent(key)}&q=Islamabad&aqi=no`,
      { next: { revalidate: 900 }, signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok)
      return NextResponse.json(
        {
          error:
            response.status === 401 || response.status === 403
              ? "Weather provider rejected the configured key."
              : "Weather is temporarily unavailable.",
        },
        { status: 502 },
      );
    const result = await response.json();
    const current = result.current;
    const text = String(current.condition.text);
    const condition = /thunder/i.test(text)
      ? "stormy"
      : /snow|sleet|blizzard/i.test(text)
        ? "snowy"
        : /rain|drizzle/i.test(text)
          ? "rainy"
          : /mist|fog/i.test(text)
            ? "foggy"
            : /cloud|overcast/i.test(text)
              ? "cloudy"
              : current.temp_c < 8
                ? "cold"
                : "clear";
    return NextResponse.json({
      temperature: current.temp_c,
      text,
      condition,
      isDay: !!current.is_day,
      updatedAt: current.last_updated,
      location: "Islamabad",
      source: "WeatherAPI.com",
    });
  } catch {
    return NextResponse.json(
      { error: "Weather is temporarily unavailable. Try again shortly." },
      { status: 502 },
    );
  }
}
