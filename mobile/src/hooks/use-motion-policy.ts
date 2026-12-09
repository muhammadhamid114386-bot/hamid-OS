import { useEffect, useState } from "react";
import { AccessibilityInfo, AppState } from "react-native";

export function useMotionPolicy(preferredReduced = false) {
  const [systemReduced, setSystemReduced] = useState(true);
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (current) setSystemReduced(value);
    });
    const reduced = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setSystemReduced,
    );
    const app = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => {
      current = false;
      reduced.remove();
      app.remove();
    };
  }, []);
  return { reduced: preferredReduced || systemReduced, active };
}
