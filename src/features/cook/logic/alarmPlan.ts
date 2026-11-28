import { type CookSession, isActive } from "./cookSession";
import { timerEnd } from "./schedule";

/** Une alarme que le système garde : son minuteur et sa fin. */
export type Planned = { id: string; at: number };

/**
 * Ce que le système doit garder pour la séance (D-127) : une alarme par minuteur qui tourne encore, à sa fin
 * recalée (+1 min, correction, relance après un arrêt). Rend ce qu'il faut programmer et ce qu'il faut annuler,
 * à comparer avec ce que le système garde déjà. Une alarme dont la fin a changé est annulée puis reprogrammée ;
 * sans séance, tout s'annule.
 */
export function alarmPlan(
  session: CookSession | null,
  scheduled: readonly Planned[],
  now: number,
): { schedule: Planned[]; cancel: string[] } {
  const wanted: Planned[] = (session?.timers ?? [])
    .filter((timer) => isActive(timer) && timerEnd(timer) > now)
    .map((timer) => ({ id: timer.id, at: timerEnd(timer) }));
  const same = (a: Planned) =>
    scheduled.some((s) => s.id === a.id && s.at === a.at);
  return {
    schedule: wanted.filter((alarm) => !same(alarm)),
    cancel: [
      ...scheduled
        .filter((s) => !wanted.some((w) => w.id === s.id && w.at === s.at))
        .map((s) => s.id),
      // Une alarme touchée ou arrêtée qui a déjà sonné : sa notification se retire.
      ...(session?.timers ?? [])
        .filter(
          (timer) =>
            !isActive(timer) && !scheduled.some((s) => s.id === timer.id),
        )
        .map((timer) => timer.id),
    ],
  };
}

/** Les minuteurs qui sonnent : actifs et finis (D-127). */
export function ringingTimers(session: CookSession | null, now: number) {
  return (session?.timers ?? []).filter(
    (timer) => isActive(timer) && timerEnd(timer) <= now,
  );
}

/**
 * Les minuteurs qui vibrent au premier plan : ceux qui sonnent, finis depuis moins de `ringMs` (bilan de la Phase 4 :
 * une alarme finie depuis des heures vibrait sans fin à l'ouverture de l'app).
 */
export function vibratingTimers(
  session: CookSession | null,
  now: number,
  ringMs: number,
) {
  return ringingTimers(session, now).filter(
    (timer) => now - timerEnd(timer) < ringMs,
  );
}
