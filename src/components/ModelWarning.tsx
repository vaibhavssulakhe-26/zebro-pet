"use client";

import { useEffect, useState } from "react";
import { PANDA_GLB } from "./creatures/GltfPanda";

// Shown while public/models/panda.glb is missing and the temporary procedural panda is in use.
export default function ModelWarning() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch(PANDA_GLB, { method: "HEAD" })
      .then((r) => setMissing(!r.ok || (r.headers.get("content-type") ?? "").includes("text/html")))
      .catch(() => setMissing(true));
  }, []);
  if (!missing) return null;
  return (
    <p role="status" className="pointer-events-none absolute left-1/2 top-14 z-20 max-w-[90%] -translate-x-1/2 rounded-full border border-amber-300/50 bg-ink/85 px-3 py-1 text-center text-[11px] text-amber-100 backdrop-blur">
      Panda model not found at /models/panda.glb. Showing a temporary built-in panda.
    </p>
  );
}
