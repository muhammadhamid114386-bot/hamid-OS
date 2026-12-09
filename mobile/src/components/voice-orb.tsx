import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  useAnimatedValue,
  Pressable,
  AppState,
  AccessibilityInfo,
  StyleSheet,
} from "react-native";
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Circle,
  Path,
  LinearGradient,
} from "react-native-svg";
export type VoiceState =
  "idle" | "listening" | "thinking" | "speaking" | "error";
export function HamidVoiceOrb({
  onPress,
  state = "idle",
  size = 70,
  reducedMotion = false,
}: {
  onPress: () => void;
  state?: VoiceState;
  size?: number;
  reducedMotion?: boolean;
}) {
  const pulse = useAnimatedValue(1);
  const rotation = useAnimatedValue(0);
  const [active, setActive] = useState(AppState.currentState === "active"),
    [reduce, setReduce] = useState(reducedMotion);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) =>
      setActive(s === "active"),
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      sub.remove();
      motion.remove();
    };
  }, []);
  useEffect(() => {
    if (!active || reduce || reducedMotion || state === "error") {
      pulse.setValue(1);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue:
            state === "idle"
              ? 0.98
              : state === "listening"
                ? 1.05
                : state === "speaking"
                  ? 1.035
                  : 1.01,
          duration:
            state === "idle"
              ? 2400
              : state === "listening"
                ? 650
                : state === "speaking"
                  ? 240
                  : 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration:
            state === "idle"
              ? 2400
              : state === "listening"
                ? 650
                : state === "speaking"
                  ? 350
                  : 1200,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse, active, reduce, reducedMotion, state]);
  useEffect(() => {
    rotation.setValue(0);
    if (!active || reduce || reducedMotion || state !== "thinking") return;
    const animation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [rotation, active, reduce, reducedMotion, state]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`HAMID AI, ${state}. Open assistant`}
      onPress={onPress}
      style={{
        width: size + 12,
        height: size + 12,
        alignItems: "center",
        justifyContent: "center",
      }}
      testID="hamid-ai-orb"
    >
      <Animated.View
        style={[
          s.glow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            transform: [
              { scale: pulse },
              {
                rotate: rotation.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "360deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="sphere" cx="40%" cy="30%" r="75%">
              <Stop offset="0" stopColor="#478db8" stopOpacity=".72" />
              <Stop offset="0.42" stopColor="#0a3354" />
              <Stop offset="0.72" stopColor="#235e85" />
              <Stop offset="1" stopColor="#a3edff" />
            </RadialGradient>
            <LinearGradient id="wave" x1="0" y1="0" x2="1" y2="0">
              <Stop stopColor="#93e9ff" stopOpacity=".08" />
              <Stop offset="0.5" stopColor="#9defff" stopOpacity=".85" />
              <Stop offset="1" stopColor="#8be8ff" stopOpacity=".12" />
            </LinearGradient>
          </Defs>
          <Circle
            cx="50"
            cy="50"
            r="46"
            fill="url(#sphere)"
            stroke={state === "error" ? "#E68F96" : "#9deaff"}
            strokeWidth="1.4"
          />
          <Path
            d="M5 53 C23 50 27 33 48 50 S78 64 95 48 C72 57 68 37 48 50 S22 64 5 53"
            fill="url(#wave)"
            stroke="#90eaff"
            strokeOpacity=".75"
            strokeWidth=".8"
          />
          <Path
            d="M15 25 Q36 6 57 12"
            fill="none"
            stroke="#d9faff"
            strokeOpacity=".3"
            strokeWidth="2"
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
const s = StyleSheet.create({
  glow: {
    boxShadow: "0 0 23px rgba(81,189,235,.56)",
    backgroundColor: "#0d314b",
  },
});
