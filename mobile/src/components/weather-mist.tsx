import { memo, useEffect, useId } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  useAnimatedValue,
  useWindowDimensions,
} from "react-native";
import Svg, { Defs, RadialGradient, Stop, Ellipse } from "react-native-svg";

export const WeatherMist = memo(function WeatherMist({
  density,
  moving,
}: {
  density: number;
  moving: boolean;
}) {
  const travel = useAnimatedValue(0);
  const id = useId();
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    if (!moving || !density) {
      travel.stopAnimation();
      travel.setValue(0.45);
      return;
    }
    const cycle = Animated.loop(
      Animated.sequence([
        Animated.timing(travel, {
          toValue: 1,
          duration: 26000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(travel, {
          toValue: 0,
          duration: 32000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    cycle.start();
    return () => cycle.stop();
  }, [moving, density, travel]);
  if (!density) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      renderToHardwareTextureAndroid
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: density,
          transform: [
            {
              translateX: travel.interpolate({
                inputRange: [0, 1],
                outputRange: [-width * 0.28, width * 0.18],
              }),
            },
          ],
        },
      ]}
    >
      <Svg
        width={width * 1.65}
        height={height}
        viewBox="0 0 700 1000"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#c5e2ed" stopOpacity="0.75" />
            <Stop offset="0.5" stopColor="#a9d4e4" stopOpacity="0.3" />
            <Stop offset="1" stopColor="#a9d4e4" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="245" cy="330" rx="340" ry="150" fill={`url(#${id})`} />
        <Ellipse cx="525" cy="620" rx="365" ry="135" fill={`url(#${id})`} />
        <Ellipse cx="175" cy="850" rx="280" ry="100" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
});
