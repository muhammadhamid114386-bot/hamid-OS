"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from "react";
import {
  CurrentWeather,
  weatherSchema,
  staleWeather,
  WEATHER_TTL,
} from "@/lib/weather";
type WeatherStore = {
  weather: CurrentWeather | null;
  status: string;
  error: string;
  refreshing: boolean;
  retryAfter: number;
  refresh: () => void;
};
const Context = createContext<WeatherStore | null>(null);
const key = "hamid-os.weather.v2";
export function WeatherProvider({ children }: { children: ReactNode }) {
  const [weather, setWeather] = useState<CurrentWeather | null>(null),
    [status, setStatus] = useState("loading"),
    [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false),
    [retryAfter, setRetryAfter] = useState(0);
  const last = useRef<CurrentWeather | null>(null),
    pending = useRef(false),
    attempt = useRef(0),
    abort = useRef<AbortController | null>(null);
  const load = useCallback(async (force = false) => {
    if (pending.current) return;
    if (Date.now() - attempt.current < 30000) {
      if (force)
        setError(
          "Weather was just checked. Wait 30 seconds before refreshing again.",
        );
      return;
    }
    if (!force && last.current && !staleWeather(last.current)) return;
    attempt.current = Date.now();
    setRefreshing(true);
    setRetryAfter(Date.now() + 30000);
    pending.current = true;
    const controller = new AbortController();
    abort.current = controller;
    try {
      if (!navigator.onLine)
        throw Error(
          "You are offline. Last known weather is shown when available.",
        );
      const response = await fetch(
        force ? "/api/weather/current?refresh=1" : "/api/weather/current",
        {
          signal: controller.signal,
        },
      );
      const raw = await response.json();
      if (!response.ok) throw Error(raw.error ?? "Weather unavailable.");
      const w = weatherSchema.parse(raw);
      w.isStale = raw.isStale || staleWeather(w);
      last.current = w;
      setWeather(w);
      setStatus(
        w.isStale ? "stale" : raw.dataStatus === "live" ? "live" : "cached",
      );
      setError(raw.error ?? "");
      try {
        localStorage.setItem(key, JSON.stringify(w));
      } catch {}
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Weather unavailable.");
      setStatus(last.current ? "stale" : "offline");
      if (last.current) setWeather({ ...last.current, isStale: true });
    } finally {
      if (abort.current === controller) {
        pending.current = false;
        setRefreshing(false);
      }
    }
  }, []);
  useEffect(() => {
    try {
      const parsed = weatherSchema.safeParse(
        JSON.parse(localStorage.getItem(key) ?? "null"),
      );
      if (parsed.success) {
        last.current = parsed.data;
        setWeather({ ...parsed.data, isStale: staleWeather(parsed.data) });
        setStatus(staleWeather(parsed.data) ? "stale" : "cached");
      }
    } catch {}
    void load();
    const wake = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - attempt.current > 5 * 60000
      )
        void load();
    };
    const interval = setInterval(wake, 60000);
    const unlocked = () => {
      attempt.current = 0;
      void load(true);
    };
    window.addEventListener("hamid-weather-refresh", unlocked);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("hamid-weather-refresh", unlocked);
      document.removeEventListener("visibilitychange", wake);
      abort.current?.abort();
      pending.current = false;
      attempt.current = 0;
    };
  }, [load]);
  // Cache ages even when the tab stays open; focus/interval only revalidates stale data.
  useEffect(() => {
    if (!weather) return;
    const delay = Math.max(
      0,
      WEATHER_TTL - (Date.now() - Date.parse(weather.fetchedAt)),
    );
    const timer = setTimeout(() => setStatus("stale"), delay);
    return () => clearTimeout(timer);
  }, [weather]);
  return (
    <Context.Provider
      value={{
        weather,
        status,
        error,
        refreshing,
        retryAfter,
        refresh: () => {
          void load(true);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWeather() {
  const value = useContext(Context);
  if (!value) throw Error("WeatherProvider is required");
  return value;
}
