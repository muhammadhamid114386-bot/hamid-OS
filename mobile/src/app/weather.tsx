import { useState } from "react";
import { Screen, Card, T, Button, Message, styles } from "../components/ui";
import { useWorkspace } from "../stores/workspace";
export default function Weather() {
  const store = useWorkspace(),
    w = store.weather,
    [message, setMessage] = useState("");
  return (
    <Screen
      title="Weather"
      subtitle={w?.location ?? "Configured founder location"}
    >
      <Card>
        {w ? (
          <>
            <T style={{ fontSize: 44 }}>{Math.round(w.temperatureC)}°C</T>
            <T style={styles.title}>{w.conditionText}</T>
            <Message>
              {w.isStale
                ? "Cached observation · current weather may differ."
                : "Provider observation"}
            </Message>
            <T>Feels like {Math.round(w.feelsLikeC)}°C</T>
            <T>
              Humidity {w.humidity}% · wind {w.windKph} km/h
            </T>
            <T style={styles.caption}>
              Observed{" "}
              {new Date(w.observedAt).toLocaleString(undefined, {
                timeZone: w.timezone,
              })}
            </T>
          </>
        ) : (
          <Message>
            Weather is unavailable. No substitute temperature is shown.
          </Message>
        )}
        <Message>
          Location is inherited from the existing Islamabad weather service.
          Device location permission is not required.
        </Message>
        <Button
          secondary
          disabled={!store.online}
          onPress={() =>
            void store
              .refreshWeather()
              .then(() => setMessage("Observation refreshed."))
              .catch((e) => setMessage(e.message))
          }
        >
          Refresh observation
        </Button>
        <Message>{message}</Message>
      </Card>
    </Screen>
  );
}
