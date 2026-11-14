import { DISH } from "@/design/tokens";

/**
 * Le scrub de l'heure (D-058), pur : ce que devient l'heure quand on la glisse, quand elle revient seule à l'heure
 * réelle, et le chemin du retour. La lumière, le moment, le deck et le bandeau suivent l'heure simulée ; les plats
 * poussés restent sous leur vrai moment.
 */

const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;

export function wrapHour(hour: number): number {
  return ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
}

/** L'heure sous le doigt : celle du début du geste, plus le glissé (vers la droite = plus tard), au pas de 5 min. */
export function scrubHour(startHour: number, dxFrame: number): number {
  const step = DISH.scrub.stepMinutes / MINUTES_PER_HOUR;
  const raw = startHour + dxFrame / DISH.scrub.pxPerHour;
  return wrapHour(Math.round(raw / step) * step);
}

/** Plus tard ou plus tôt d'une demi-heure (TalkBack). */
export function nudgeHour(hour: number, direction: 1 | -1): number {
  return wrapHour(hour + direction * DISH.scrub.a11yStepHours);
}

/** Trente secondes sans toucher l'écran : l'heure simulée repart vers l'heure réelle. */
export function returnDue(lastTouchAt: number, now: number): boolean {
  return now - lastTouchAt >= DISH.scrub.returnMs;
}

/**
 * Le retour à l'heure réelle, `t` de 0 à 1 : la lumière glisse par le plus court chemin autour du cadran (de 23 h
 * à 1 h, on passe par minuit), avec un départ et une arrivée en douceur.
 */
export function glideHour(from: number, to: number, t: number): number {
  let delta = wrapHour(to - from);
  if (delta > HOURS_PER_DAY / 2) delta -= HOURS_PER_DAY;
  const x = Math.max(0, Math.min(1, t));
  const eased = x * x * (3 - 2 * x);
  return wrapHour(from + delta * eased);
}

const PAD = 2;

/** « 19:45 » */
export function clockText(hour: number): string {
  const minutes =
    Math.round(wrapHour(hour) * MINUTES_PER_HOUR) %
    (HOURS_PER_DAY * MINUTES_PER_HOUR);
  return `${String(Math.floor(minutes / MINUTES_PER_HOUR)).padStart(PAD, "0")}:${String(minutes % MINUTES_PER_HOUR).padStart(PAD, "0")}`;
}
