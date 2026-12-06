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
  refresh: () => void;
};
const Context = createContext<WeatherStore | null>(null);
const key = "hamid-os.weather.v2";
export function WeatherProvider({ children }: { children: ReactNode }) {
  const [weather, setWeather] = useState<CurrentWeather | null>(null),
    [status, setStatus] = useState("loading"),
    [error, setError] = useState("");
  const last = useRef<CurrentWeather | null>(null),
    pending = useRef(false),
    attempt = useRef(0),
    abort = useRef<AbortController | null>(null);
  const load = useCallback(async (force = false) => {
    if (
      pending.current ||
      Date.now() - attempt.current < 30000 ||
      (!force && last.current && !staleWeather(last.current))
    )
      return;
    attempt.current = Date.now();
    pending.current = true;
    const controller = new AbortController();
    abort.current = controller;
    try {
      if (!navigator.onLine)
        throw Error(
          "You are offline. Last known weather is shown when available.",
        );
      const response = await fetch("/api/weather/current", {
        signal: controller.signal,
      });
      const raw = await response.json();
      if (!response.ok) throw Error(raw.error ?? "Weather unavailable.");
      const w = weatherSchema.parse(raw);
      w.isStale = staleWeather(w);
      last.current = w;
      setWeather(w);
      setStatus(
        w.isStale ? "stale" : raw.dataStatus === "live" ? "live" : "cached",
      );
      setError("");
      try {
        localStorage.setItem(key, JSON.stringify(w));
      } catch {}
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Weather unavailable.");
      setStatus(last.current ? "stale" : "offline");
      if (last.current) setWeather({ ...last.current, isStale: true });
    } finally {
      if (abort.current === controller) pending.current = false;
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
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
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
