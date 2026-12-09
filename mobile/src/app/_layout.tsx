import "../services/native-crypto";
import { useEffect } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import { Stack, router, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from "@expo-google-fonts/manrope";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import { WorkspaceProvider, useWorkspace } from "../stores/workspace";
import { ForestBackground } from "../components/forest-background";
import { colors } from "../theme";
import { Card, Screen, T, Button } from "../components/ui";
import { supabase } from "../services/supabase";
import { safeNotificationHref } from "../services/notifications";
import { useMotionPolicy } from "../hooks/use-motion-policy";
import { AppUpdatesProvider } from "../stores/app-updates";
import { UpdateNotice } from "../components/update-notice";
void SplashScreen.preventAutoHideAsync();
function Navigator() {
  const { authReady, session, preview, data } = useWorkspace();
  const motion = useMotionPolicy(data?.preferences.reducedMotion);
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    const handled = new Set<string>();
    const consume = (response: Notifications.NotificationResponse) => {
      const key = `${response.notification.request.identifier}:${response.notification.date}:${response.actionIdentifier}`;
      if (handled.has(key)) return;
      handled.add(key);
      // A consumed tap must not redirect a later login or activity restart.
      Notifications.clearLastNotificationResponse();
      const data = response.notification.request.content.data;
      if (data?.userId === userId)
        router.push(
          safeNotificationHref(data.href) as Parameters<typeof router.push>[0],
        );
    };
    const sub = Notifications.addNotificationResponseReceivedListener(consume);
    const response = Notifications.getLastNotificationResponse();
    if (response) consume(response);
    return () => sub.remove();
  }, [userId]);
  useEffect(() => {
    const consume = async (url: string) => {
      try {
        const parsed = new URL(url);
        if (
          parsed.protocol !== "hamidos:" ||
          parsed.hostname !== "auth" ||
          parsed.pathname !== "/reset"
        )
          return;
        const code = parsed.searchParams.get("code");
        if (code) {
          const result = await supabase.auth.exchangeCodeForSession(code);
          if (result.error) throw result.error;
          router.replace("/auth/reset");
        }
      } catch {
        /* Recovery screen gives the user a new-link action. */
      }
    };
    const sub = Linking.addEventListener("url", ({ url }) => void consume(url));
    void Linking.getInitialURL().then((url) => {
      if (url) void consume(url);
    });
    return () => sub.remove();
  }, []);
  if (!authReady)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "transparent" },
        animation: motion.reduced ? "none" : "fade",
      }}
    >
      <Stack.Protected guard={!!session || preview}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/[id]" options={{ presentation: "modal" }} />
        <Stack.Screen name="project/[id]" />
        <Stack.Screen
          name="project/edit/[id]"
          options={{ presentation: "modal" }}
        />
        <Stack.Screen name="planner" />
        <Stack.Screen name="assistant" options={{ presentation: "modal" }} />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="updates" />
        <Stack.Screen name="weather" />
        <Stack.Screen name="sync" />
        <Stack.Screen name="goals" />
        <Stack.Screen name="focus" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="business/[section]" />
      </Stack.Protected>
      <Stack.Protected guard={!session && !preview}>
        <Stack.Screen name="login" />
        <Stack.Screen name="auth/forgot" />
      </Stack.Protected>
      <Stack.Screen name="auth/reset" />
    </Stack>
  );
}
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <WorkspaceProvider>
        <AppUpdatesProvider>
          <View style={s.root}>
            <ForestBackground />
            <StatusBar style="light" />
            <Navigator />
            <UpdateNotice />
          </View>
        </AppUpdatesProvider>
      </WorkspaceProvider>
    </SafeAreaProvider>
  );
}
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen>
      <Card>
        <T>HAMID OS couldn’t open this screen.</T>
        <T>Please retry. Your saved workspace stays on the server.</T>
        <Button onPress={retry}>Try again</Button>
      </Card>
    </Screen>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
