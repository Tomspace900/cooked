import { useEffect, useMemo, useState } from "react";
import {
  decimalHour,
  type Light,
  lightAt,
  type Moment,
  momentAt,
  themeAt,
} from "@/design/light";
import { MOTION, type ThemeName } from "@/design/tokens";

export type Daylight = {
  hour: number;
  light: Light;
  theme: ThemeName;
  moment: Moment;
};

/**
 * Lumière de l'heure, recalculée chaque minute. `forcedHour` sert au mode développeur (paramètre `hour`
 * des routes, comme `?heure=` dans les maquettes).
 */
export function useDaylight(forcedHour?: number): Daylight {
  const [now, setNow] = useState(() => decimalHour(new Date()));
  useEffect(() => {
    if (forcedHour !== undefined) return;
    const timer = setInterval(
      () => setNow(decimalHour(new Date())),
      MOTION.lightTickMs,
    );
    return () => clearInterval(timer);
  }, [forcedHour]);
  const hour = forcedHour ?? now;
  return useMemo(
    () => ({
      hour,
      light: lightAt(hour),
      theme: themeAt(hour),
      moment: momentAt(hour),
    }),
    [hour],
  );
}
