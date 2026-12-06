"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CloudSun,
  Cloud,
  CloudRain,
  CloudFog,
  CloudLightning,
  Snowflake,
  RefreshCw,
  X,
} from "lucide-react";
import { useWeather } from "./weather-provider";
import { useWorkspace } from "./provider";
export function WeatherWidget() {
  const { weather: w, status, error, refresh, refreshing } = useWeather(),
    { data } = useWorkspace(),
    [open, setOpen] = useState(false);
  const preview = data.preferences.weather !== "live";
  const Icon =
    w?.category === "rain"
      ? CloudRain
      : w?.category === "storm"
        ? CloudLightning
        : w?.category === "snow"
          ? Snowflake
          : w?.category === "fog"
            ? CloudFog
            : w?.category === "cloudy"
              ? Cloud
              : CloudSun;
  return (
    <>
      <button
        className="weather-widget"
        onClick={() => setOpen(true)}
        aria-label="Islamabad weather details"
      >
        <Icon size={32} />
        <span>
          <strong>Islamabad</strong>
          <small>
            {w ? `${Math.round(w.temperatureC)}°C` : "—"} ·{" "}
            {preview
              ? "Preview"
              : status === "loading"
                ? "Loading"
                : w
                  ? w.conditionText
                  : "Offline"}
          </small>
          <span className="weather-status">
            {preview
              ? "Simulated atmosphere · " + status
              : status === "live"
                ? "Live"
                : status === "cached"
                  ? "Live weather · cached"
                  : status === "stale"
                    ? "Stale weather"
                    : status === "offline"
                      ? "Weather unavailable"
                      : "Connecting"}
          </span>
        </span>
      </button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="modal-overlay" />
          <Dialog.Content
            className="weather-details modal"
            aria-describedby="weather-help"
          >
            <Dialog.Close
              className="icon-button close-button"
              aria-label="Close weather details"
            >
              <X size={20} />
            </Dialog.Close>
            <Dialog.Title>Islamabad weather</Dialog.Title>
            <Dialog.Description id="weather-help">
              {preview
                ? `Atmosphere preview: ${data.preferences.weather}. `
                : ""}
              {status === "live"
                ? "Fresh provider observation."
                : status === "cached"
                  ? "Using a saved provider response."
                  : status === "stale"
                    ? "Last known weather; current conditions may differ."
                    : "Weather is not currently available."}
            </Dialog.Description>
            {w && (
              <>
                <div className="weather-temperature">
                  <Icon size={38} />
                  <strong>{Math.round(w.temperatureC)}°C</strong>
                  <span>{w.conditionText}</span>
                </div>
                <dl className="weather-grid">
                  {[
                    ["Feels like", `${w.feelsLikeC}°C`],
                    ["Humidity", `${w.humidity}%`],
                    ["Wind", `${w.windKph} km/h`],
                    ["Cloud cover", `${w.cloudCover}%`],
                    ["Rainfall", `${w.precipitationMm} mm`],
                    ["Daylight", w.isDay ? "Day" : "Night"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="small muted">
                  Observed:{" "}
                  {new Date(w.observedAt).toLocaleString("en-PK", {
                    timeZone: "Asia/Karachi",
                  })}
                  <br />
                  Last successful fetch:{" "}
                  {new Date(w.fetchedAt).toLocaleString("en-PK", {
                    timeZone: "Asia/Karachi",
                  })}{" "}
                  · Asia/Karachi
                </p>
              </>
            )}
            {error && (
              <p className="integration-error" role="status">
                {error}
              </p>
            )}
            <div className="weather-detail-actions">
              <button
                className="secondary"
                onClick={refresh}
                disabled={refreshing}
                title="Weather checks are spaced by 30 seconds to protect the provider quota."
              >
                <RefreshCw size={14} />
                {refreshing ? "Refreshing…" : "Refresh weather"}
              </button>
              <a
                href="https://www.weatherapi.com/"
                target="_blank"
                rel="noreferrer"
              >
                WeatherAPI.com
              </a>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
