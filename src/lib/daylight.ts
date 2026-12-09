"use client";

import { useEffect, useState } from "react";

// 0 = deep night, 1 = full day, following the visitor's local clock.
export function daylightAt(date: Date): number {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h <= 5.5 || h >= 20.5) return 0;
  if (h >= 7.5 && h <= 18.5) return 1;
  if (h < 7.5) return (h - 5.5) / 2; // sunrise
  return (20.5 - h) / 2; // sunset
}

// ?tod=day or ?tod=night forces the look (handy for demos and screenshots).
export function useDaylight(): number {
  const [d, setD] = useState(1);
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("tod");
    const tick = () => setD(forced === "night" ? 0 : forced === "day" ? 1 : daylightAt(new Date()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return d;
}
