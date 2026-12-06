import { unstable_cache } from "next/cache";
import { fetchWeather } from "./weather";
// Shared by the public fixed-location endpoint and authenticated assistant context.
export const currentWeather = unstable_cache(
  async () => fetchWeather(process.env.WEATHER_API_KEY ?? ""),
  ["islamabad-weather-v3"],
  { revalidate: 1500, tags: ["islamabad-weather"] },
);
