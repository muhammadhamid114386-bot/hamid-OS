import { View, Pressable, StyleSheet } from "react-native";
import { DownloadCloud, X } from "lucide-react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppUpdates } from "../stores/app-updates";
import { T } from "./ui";
import { colors, fonts } from "../theme";
export function UpdateNotice() {
  const update = useAppUpdates();
  const insets = useSafeAreaInsets();
  if (!update.available || update.dismissed) return null;
  return (
    <View
      accessibilityRole="alert"
      style={[s.notice, { bottom: insets.bottom + 106 }]}
    >
      <DownloadCloud size={20} color={colors.accent} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View app update"
        onPress={() => router.push("/updates")}
        style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
      >
        <T style={{ fontFamily: fonts.semibold }}>
          {update.native
            ? "A new Android version is available"
            : update.ready
              ? "Your update is ready"
              : "New improvements are available"}
        </T>
        <T style={{ color: colors.secondary, fontSize: 12, marginTop: 3 }}>
          View update
        </T>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss update notice"
        onPress={update.dismiss}
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <X size={18} color={colors.secondary} />
      </Pressable>
    </View>
  );
}
const s = StyleSheet.create({
  notice: {
    position: "absolute",
    left: 18,
    right: 18,
    zIndex: 100,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#102b3e",
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: "0 5px 20px #00000055",
  },
});
