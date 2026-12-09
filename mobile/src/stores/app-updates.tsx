import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import * as Application from "expo-application";
import * as Updates from "expo-updates";
import * as Notifications from "expo-notifications";
import { useWorkspace } from "./workspace";
import { api } from "../services/api";
import {
  releaseSchema,
  newerAndroidBuild,
  type AppAnnouncement,
  type AppRelease,
} from "../lib/app-update";

type UpdateState = {
  available: boolean;
  native: boolean;
  ready: boolean;
  announcement: AppAnnouncement | null;
  dismissed: boolean;
  dismiss: () => void;
};
const Context = createContext<UpdateState>({
  available: false,
  native: false,
  ready: false,
  announcement: null,
  dismissed: false,
  dismiss: () => {},
});
export function AppUpdatesProvider({ children }: { children: ReactNode }) {
  const store = useWorkspace();
  const updates = Updates.useUpdates();
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [announcement, setAnnouncement] = useState<AppAnnouncement | null>(
    null,
  );
  const [dismissedKey, setDismissedKey] = useState("");
  const lastCheck = useRef(0);
  const inFlight = useRef<string | undefined>(undefined);
  const userId = store.session?.user.id;
  const currentUser = useRef(userId);
  const refresh = useCallback(
    async (force = false) => {
      if (
        !userId ||
        !store.online ||
        store.preview ||
        inFlight.current === userId ||
        (!force && Date.now() - lastCheck.current < 120000)
      )
        return;
      inFlight.current = userId;
      const firstCheck = lastCheck.current === 0;
      lastCheck.current = Date.now();
      try {
        const response = releaseSchema.parse(
          await api<unknown>("/api/mobile/release"),
        );
        if (currentUser.current !== userId) return;
        setRelease(response.android);
        setAnnouncement(response.announcement ?? null);
        if (!firstCheck && Updates.isEnabled && !__DEV__) {
          const result = await Updates.checkForUpdateAsync();
          if (result.isAvailable) await Updates.fetchUpdateAsync();
        }
      } catch {
        /* Saved app and workspace remain usable when update services are offline. */
      } finally {
        if (inFlight.current === userId) inFlight.current = undefined;
      }
    },
    [userId, store.online, store.preview],
  );
  useEffect(() => {
    currentUser.current = userId;
    setRelease(null);
    setAnnouncement(null);
    setDismissedKey("");
    lastCheck.current = 0;
  }, [userId]);
  useEffect(() => {
    let active = true;
    void refresh();
    const timer = setInterval(() => {
      if (active && AppState.currentState === "active") void refresh();
    }, 300000);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    const push = Notifications.addNotificationReceivedListener(
      (notification) => {
        if (
          notification.request.content.data?.userId === userId &&
          notification.request.content.data?.kind === "app_update"
        )
          void refresh(true);
      },
    );
    return () => {
      active = false;
      clearInterval(timer);
      app.remove();
      push.remove();
    };
  }, [refresh, userId]);
  const native =
    Platform.OS === "android" &&
    newerAndroidBuild(Application.nativeBuildVersion, release);
  const compatible =
    !!announcement &&
    announcement.kind === "ota" &&
    announcement.runtimeVersion === Updates.runtimeVersion &&
    Date.parse(announcement.createdAt) > (Updates.createdAt?.getTime() ?? 0) &&
    announcement.updateId !== Updates.updateId;
  const available =
    !!userId &&
    (native ||
      compatible ||
      updates.isUpdateAvailable ||
      updates.isUpdatePending);
  const key = `${announcement?.id ?? ""}:${release?.build ?? ""}:${updates.isUpdatePending}`;
  const value = useMemo(
    () => ({
      available,
      native,
      ready: updates.isUpdatePending,
      announcement,
      dismissed: dismissedKey === key,
      dismiss: () => setDismissedKey(key),
    }),
    [
      available,
      native,
      updates.isUpdatePending,
      announcement,
      dismissedKey,
      key,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useAppUpdates = () => useContext(Context);
