"use client";
import { useEffect, useState } from "react";
import { ForestScene, forestImage } from "@/lib/forest-scenes";
export function ForestBackground({ scene }: { scene: ForestScene }) {
  const [active, setActive] = useState(true);
  useEffect(() => {
    const changed = () => setActive(document.visibilityState !== "hidden");
    changed();
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  const [shown, setShown] = useState<{
    active: ForestScene;
    previous: ForestScene | null;
  }>({ active: scene, previous: null });
  useEffect(() => {
    if (scene === shown.active) return;
    let cancelled = false;
    const preload = new window.Image();
    preload.onload = async () => {
      try {
        await preload.decode();
      } catch {}
      if (!cancelled)
        setShown((prior) => ({ active: scene, previous: prior.active }));
    };
    preload.src = forestImage(
      scene,
      window.matchMedia("(max-width:700px)").matches,
    );
    return () => {
      cancelled = true;
      preload.onload = null;
    };
  }, [scene, shown.active]);
  useEffect(() => {
    if (!shown.previous) return;
    const timer = setTimeout(
      () => setShown((prior) => ({ ...prior, previous: null })),
      1700,
    );
    return () => clearTimeout(timer);
  }, [shown.previous, shown.active]);
  function layer(value: ForestScene, outgoing = false) {
    return (
      <div
        key={value}
        className={`forest-background ${outgoing ? "forest-outgoing" : "forest-current"}`}
        style={{ backgroundImage: "none" }}
        data-image-scene={value}
      >
        <picture>
          <source media="(max-width:700px)" srcSet={forestImage(value, true)} />
          <img
            src={forestImage(value)}
            alt=""
            decoding="async"
            fetchPriority={outgoing ? "auto" : "high"}
          />
        </picture>
      </div>
    );
  }
  return (
    <div className="forest-layers" aria-hidden="true" data-active={active}>
      {layer(shown.active)}
      {shown.previous && layer(shown.previous, true)}
      <div className="forest-mist" />
    </div>
  );
}
