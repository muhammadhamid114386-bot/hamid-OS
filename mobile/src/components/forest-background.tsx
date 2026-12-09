import { StyleSheet } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useWorkspace } from "../stores/workspace";
import { useMotionPolicy } from "../hooks/use-motion-policy";
import { mistDensity } from "../lib/atmosphere";
import { WeatherMist } from "./weather-mist";
export function ForestBackground() {
  const { weather, data } = useWorkspace();
  const motion = useMotionPolicy(data?.preferences.reducedMotion);
  return (
    <>
      <Image
        source={require("../../assets/backgrounds/forest.webp")}
        contentFit="cover"
        contentPosition="center"
        style={StyleSheet.absoluteFill}
        cachePolicy="memory-disk"
        accessibilityIgnoresInvertColors
      />
      <LinearGradient
        colors={["rgba(2,12,21,.4)", "rgba(3,16,28,.25)", "rgba(2,12,21,.94)"]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <WeatherMist
        density={
          mistDensity(weather?.category) *
          Math.max(
            0,
            Math.min(1, (data?.preferences.effectsIntensity ?? 35) / 35),
          )
        }
        moving={motion.active && !motion.reduced}
      />
    </>
  );
}
