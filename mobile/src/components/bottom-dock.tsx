import { View, Pressable, StyleSheet, Keyboard } from "react-native";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Home, SquareCheck, Layers, Grid2X2 } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { T } from "./ui";
import { HamidVoiceOrb } from "./voice-orb";
import { colors, fonts } from "../theme";
const items = [
  { name: "index", label: "Home", Icon: Home },
  { name: "tasks", label: "Tasks", Icon: SquareCheck },
  { name: "assistant", label: "HAMID AI", Icon: Home },
  { name: "projects", label: "Projects", Icon: Layers },
  { name: "more", label: "More", Icon: Grid2X2 },
] as const;
export function FloatingBottomDock({
  selected,
  onSelect,
  reducedMotion,
}: {
  selected: string;
  onSelect: (name: string) => void;
  reducedMotion?: boolean;
}) {
  const insets = useSafeAreaInsets(),
    [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
        setKeyboard(true),
      ),
      hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (keyboard) return null;
  return (
    <LinearGradient
      colors={["rgba(24,48,63,.98)", "rgba(5,23,36,.98)"]}
      style={[s.dock, { bottom: Math.max(insets.bottom, 8) + 6 }]}
    >
      {items.map((item) =>
        item.name === "assistant" ? (
          <View key={item.name} style={s.orb}>
            <HamidVoiceOrb
              onPress={() => router.push("/assistant")}
              reducedMotion={reducedMotion}
            />
          </View>
        ) : (
          <Pressable
            key={item.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: selected === item.name }}
            accessibilityLabel={item.label}
            onPress={() => onSelect(item.name)}
            style={({ pressed }) => [
              s.item,
              selected === item.name && s.active,
              pressed && { opacity: 0.65 },
            ]}
          >
            <item.Icon
              size={23}
              color={selected === item.name ? colors.accent : colors.secondary}
              fill={
                item.name === "index" && selected === item.name
                  ? colors.accent
                  : "none"
              }
              strokeWidth={1.6}
            />
            <T
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              style={[
                s.label,
                selected === item.name && { color: colors.accent },
              ]}
            >
              {item.label}
            </T>
          </Pressable>
        ),
      )}
    </LinearGradient>
  );
}
const s = StyleSheet.create({
  dock: {
    position: "absolute",
    left: 12,
    right: 12,
    height: 74,
    padding: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 32,
    flexDirection: "row",
    alignItems: "center",
    boxShadow: "0 8px 24px rgba(0,0,0,.4)",
  },
  item: {
    flex: 1,
    minHeight: 58,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  active: {
    backgroundColor: "rgba(78,142,171,.22)",
    borderWidth: 1,
    borderColor: "rgba(139,221,248,.14)",
  },
  label: { fontSize: 11, fontFamily: fonts.medium, color: colors.secondary },
  orb: {
    width: 82,
    alignItems: "center",
    height: 74,
    justifyContent: "center",
    transform: [{ translateY: -22 }],
  },
});
