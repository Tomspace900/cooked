import { type Locale, type MessageKey, translate } from "@/i18n/translate";
import {
  type CookSession,
  isRunning,
  sessionSchedule,
  timerOf,
} from "./cookSession";
import { clockAt } from "./cookView";
import { timerEnd } from "./schedule";

/** Une barre de la partition : son étape, sa place et sa largeur (parts de la fenêtre, 0..1), son avancée. */
export type ScoreBar = {
  step: number;
  x: number;
  width: number;
  /** L'étape à l'écran, une étape passée, ou à venir. */
  tense: "current" | "past" | "future";
  /** La part faite (0..1). */
  progress: number;
};

export type ScoreLane = { key: string; label: string; bars: ScoreBar[] };

export type Score = {
  lanes: ScoreLane[];
  /** La tête de lecture, maintenant (0..1). */
  now: number;
  start: string;
  ready: string;
};

/** Une barre d'au moins cette part de la fenêtre, pour rester lisible. */
const MIN_WIDTH = 0.03;

/**
 * La partition (D-121, handoff/docs/05) : une ligne par poste (D-129), « toi » d'abord, une barre par étape, la
 * tête de lecture à maintenant, de l'entrée en cuisine à « prêt vers ». Deux éléments d'un assemblage au même poste
 * font deux lignes (D-140). Recalculée une fois par seconde.
 */
export function scoreOf(
  session: CookSession,
  now: number,
  locale: Locale,
): Score {
  // Le plan du dernier geste (D-155) : les barres restent en place entre deux gestes, la tête de lecture avance.
  // « Prêt vers », lui, suit l'heure, comme en haut de la page.
  const plan = sessionSchedule(session, session.touchedAt);
  const live = sessionSchedule(session, now);
  const start = session.t0;
  const end = Math.max(plan.ready, now + 1000);
  const span = end - start;
  const laneOf = (i: number) => {
    const step = session.dish.steps[i]!;
    return step.fromProduct
      ? `${step.station}:${step.fromProduct}`
      : step.station;
  };
  const keys = session.dish.steps
    .map((_, i) => laneOf(i))
    .filter((key, i, all) => all.indexOf(key) === i)
    .sort(
      (a, b) => Number(!a.startsWith("you")) - Number(!b.startsWith("you")),
    );
  const progressOf = (i: number): number => {
    const timer = timerOf(session, i);
    // Un minuteur arrêté est annulé (D-153) : sa barre redevient vide, comme sa bulle.
    if (timer && timer.stoppedAt === undefined) {
      if (!isRunning(timer, now)) return 1;
      const total = timerEnd(timer) - timer.start;
      return total > 0
        ? Math.min(1, Math.max(0, (now - timer.start) / total))
        : 1;
    }
    if (i < session.current) return 1;
    // L'étape à l'écran sans minuteur se remplit avec le temps passé dessus (D-154).
    if (i === session.current && !timer) {
      const total = plan.ends[i]! - plan.starts[i]!;
      return total > 0
        ? Math.min(1, Math.max(0, (now - plan.starts[i]!) / total))
        : 0;
    }
    return 0;
  };
  return {
    lanes: keys.map((key) => ({
      key,
      label: translate(locale, `station.${key.split(":")[0]}` as MessageKey),
      bars: session.dish.steps.flatMap((_, i) =>
        laneOf(i) === key
          ? [
              {
                step: i,
                x: (plan.starts[i]! - start) / span,
                width: Math.max(
                  MIN_WIDTH,
                  (plan.ends[i]! - plan.starts[i]!) / span,
                ),
                tense:
                  i === session.current
                    ? ("current" as const)
                    : i < session.current
                      ? ("past" as const)
                      : ("future" as const),
                progress: progressOf(i),
              },
            ]
          : [],
      ),
    })),
    now: Math.min(1, Math.max(0, (now - start) / span)),
    start: clockAt(start),
    ready: clockAt(live.ready),
  };
}
