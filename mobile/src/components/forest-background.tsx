import { StyleSheet } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
export function ForestBackground() {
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
    </>
  );
}
