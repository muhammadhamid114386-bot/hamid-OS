import type { ExpoConfig, ConfigContext } from "expo/config";
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "HAMID OS",
  slug: "hamid-os-mobile",
  owner: "hamid4386",
  version: "1.0.2",
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: "https://u.expo.dev/935795a7-bb25-41ae-8e66-af0b80fb0483",
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
    requestHeaders: {
      "expo-channel-name": process.env.EXPO_UPDATE_CHANNEL ?? "production",
    },
  },
  scheme: "hamidos",
  orientation: "portrait",
  userInterfaceStyle: "dark",
  icon: "./assets/images/icon.png",
  ios: {
    bundleIdentifier: "com.hamidos.app",
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.hamidos.app",
    versionCode: 3,
    allowBackup: false,
    adaptiveIcon: {
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundColor: "#04121E",
    },
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
    permissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.POST_NOTIFICATIONS",
    ],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
    ],
  },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-secure-store",
    [
      "expo-build-properties",
      {
        android: {
          compileSdkVersion: 37,
          buildToolsVersion: "37.0.0",
          ...(process.platform === "win32" ? { cmakeVersion: "3.31.6" } : {}),
          minSdkVersion: 24,
          targetSdkVersion: 36,
        },
      },
    ],
    [
      "expo-splash-screen",
      {
        backgroundColor: "#04121E",
        image: "./assets/images/splash-icon.png",
        imageWidth: 92,
      },
    ],
    ["expo-sqlite", { useSQLCipher: true }],
    [
      "expo-audio",
      {
        microphonePermission:
          "Allow HAMID OS to transcribe a recording only when you tap the microphone.",
        enableBackgroundRecording: false,
        enableBackgroundPlayback: false,
      },
    ],
    [
      "expo-notifications",
      { icon: "./assets/images/notification-icon.png", color: "#8BDDF8" },
    ],
    "./plugins/with-internal-signing",
    "./plugins/with-windows-paths",
  ],
  experiments: { typedRoutes: true },
  extra: {
    eas: { projectId: "935795a7-bb25-41ae-8e66-af0b80fb0483" },
  },
});
