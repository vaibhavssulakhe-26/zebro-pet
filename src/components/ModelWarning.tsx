"use client";

import { useEffect, useState } from "react";
import { PANDA_GLB } from "./creatures/GltfPanda";

// Shown only while the built-in stand-in panda is on screen: the file is missing, or failed to load.
export default function ModelWarning() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch(PANDA_GLB, { method: "HEAD" })
      .then((r) => {
        if (!r.ok || (r.headers.get("content-type") ?? "").includes("text/html")) setMsg("Panda model not found at /models/panda.glb. Showing a temporary built-in panda.");
      })
      .catch(() => setMsg("Panda model not found at /models/panda.glb. Showing a temporary built-in panda."));
    const bad = () => setMsg("Panda model failed to load. Showing the built-in panda.");
    window.addEventListener("zebro:model-failed", bad);
    return () => window.removeEventListener("zebro:model-failed", bad);
  }, []);
  if (!msg) return null;
  return (
    <p role="status" className="pointer-events-none absolute left-1/2 top-14 z-20 hidden sm:block max-w-[90%] -translate-x-1/2 rounded-full border border-amber-300/50 bg-ink/85 px-3 py-1 text-center text-[11px] text-amber-100 backdrop-blur">
      {msg}
    </p>
  );
}
