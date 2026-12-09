import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  type TextProps,
  type ViewStyle,
  type StyleProp,
  type TextInputProps,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import type { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
import { colors, fonts } from "../theme";
export function T({ style, ...props }: TextProps) {
  return <Text {...props} style={[styles.text, style]} />;
}
export function Card({
  children,
  style,
  testID,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <LinearGradient
      testID={testID}
      colors={["rgba(25,49,65,0.995)", "rgba(11,30,44,0.995)"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, style]}
    >
      {children}
    </LinearGradient>
  );
}
export function Screen({
  children,
  title,
  subtitle,
  action,
  refreshing,
  onRefresh,
  noBack = false,
}: {
  children?: ReactNode;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  noBack?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 18,
          paddingBottom: insets.bottom + 126,
          gap: 16,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          ) : undefined
        }
      >
        {title && (
          <View style={styles.pageHeader}>
            {!noBack && (
              <IconButton
                label="Go back"
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace("/")
                }
              >
                <ChevronLeft size={22} color={colors.text} />
              </IconButton>
            )}
            <View style={{ flex: 1 }}>
              <T style={styles.pageTitle}>{title}</T>
              {subtitle && <T style={styles.caption}>{subtitle}</T>}
            </View>
            {action}
          </View>
        )}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Button({
  children,
  onPress,
  disabled,
  busy,
  secondary = false,
  destructive = false,
  testID,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  secondary?: boolean;
  destructive?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.secondary : {},
        destructive ? { backgroundColor: "#582f3b" } : {},
        (disabled || busy) && { opacity: 0.45 },
        pressed && { opacity: 0.86 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? colors.accent : colors.deep} />
      ) : typeof children === "string" ? (
        <T
          style={{
            fontFamily: fonts.semibold,
            color: secondary || destructive ? colors.text : colors.deep,
            textAlign: "center",
          }}
        >
          {children}
        </T>
      ) : (
        children
      )}
    </Pressable>
  );
}
export function IconButton({
  children,
  label,
  onPress,
  disabled,
}: {
  children: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={3}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.4 },
      ]}
    >
      {children}
    </Pressable>
  );
}
export function Field({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 7 }}>
      <T style={styles.label}>{label}</T>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          props.multiline && { minHeight: 100, textAlignVertical: "top" },
          style,
        ]}
      />
      {error && <T style={styles.error}>{error}</T>}
    </View>
  );
}
export function Message({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <T
      accessibilityLiveRegion="polite"
      style={[styles.caption, error && styles.error]}
    >
      {children}
    </T>
  );
}
export function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ gap: 10, paddingVertical: 14 }}>
      <T style={{ fontFamily: fonts.semibold }}>{title}</T>
      {detail && <T style={styles.caption}>{detail}</T>}
      {action}
    </View>
  );
}
export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.separator }} />;
}
export const styles = StyleSheet.create({
  text: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 19,
  },
  card: {
    backgroundColor: colors.cardDark,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 14,
    boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
  },
  pageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  pageTitle: { fontFamily: fonts.semibold, fontSize: 25, lineHeight: 34 },
  button: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  secondary: {
    backgroundColor: "#1d3c4e",
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconButton: {
    minWidth: 46,
    minHeight: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(25,53,70,.96)",
  },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.secondary },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 12,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    backgroundColor: "rgba(7,26,41,.98)",
  },
  error: { color: colors.danger, fontSize: 13, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontFamily: fonts.semibold, fontSize: 18 },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: "#214558",
    color: colors.accent,
    fontSize: 11,
  },
});
