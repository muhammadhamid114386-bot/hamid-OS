import type { WeatherCategory } from "@hamid/weather";
export function mistDensity(category: WeatherCategory | undefined) {
  switch (category) {
    case "fog":
      return 0.25;
    case "cloudy":
      return 0.16;
    case "partly-cloudy":
      return 0.09;
    case "rain":
    case "storm":
      return 0.18;
    case "snow":
      return 0.12;
    default:
      return 0;
  }
}
