export const FOREST_SCENES = {
  sunny: "sunny",
  cloudy: "cloudy",
  rain: "rain",
  fog: "fog",
  storm: "storm",
  snow: "snow",
  night: "night",
} as const;
export type ForestScene = keyof typeof FOREST_SCENES;
export function forestScene(condition: string, mood: string): ForestScene {
  if (condition === "snowy") return "snow";
  if (condition === "stormy") return "storm";
  if (condition === "rainy") return "rain";
  if (condition === "foggy") return "fog";
  if (condition === "cloudy" || condition === "cold") return "cloudy";
  return mood === "night" ? "night" : "sunny";
}
export function forestImage(scene: ForestScene, mobile = false) {
  return scene === "night"
    ? "/images/forest-reference.webp"
    : `/images/weather/${scene}${mobile ? "-mobile" : ""}.webp`;
}
