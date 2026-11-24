import { useEffect, useState } from "react";

/**
 * L'heure, relue à chaque `everyMs` : la cuisine et les pastilles se recalculent une fois par seconde, ce qui
 * suffit pour des minutes (bilan de la Phase 4). Pas de rendu à chaque image.
 */
export function useNow(everyMs: number, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs, active]);
  return now;
}
