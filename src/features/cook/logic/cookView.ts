import type { Product } from "@/data/products";
import { ingredientLine } from "@/features/dish/logic/ingredients";
import {
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@/i18n/translate";
import {
  type CookSession,
  isRinging,
  isRunning,
  remainingSec,
  type SessionTimer,
  sessionSchedule,
  timerOf,
} from "./cookSession";
import { timerEnd } from "./schedule";

/** L'état du minuteur de l'étape à l'écran, tel que la vue le dessine. */
export type TimerView =
  | { kind: "none" }
  /** Prêt à lancer : un anneau vide qui respire, sa durée (D-123). */
  | { kind: "ready"; text: string }
  | { kind: "running"; text: string; level: number; urgent: boolean }
  | { kind: "ringing"; text: string }
  /** Arrêté ou fini : il se relance d'un toucher. */
  | { kind: "over"; text: string };

export type CookPill = {
  id: string;
  step: number | null;
  /** « riz · 12:34 », pour TalkBack. */
  text: string;
  tag: string;
  /** Le temps restant, ou « prêt ». */
  left: string;
  /** La part de temps restant (0..1) : le liquide de sa bulle. */
  level: number;
  ringing: boolean;
};

export type CookView = {
  /** « Étape 1/6 · prêt vers 20:06 », et le retard s'il existe. */
  eyebrow: string;
  delay: string | null;
  title: string;
  heat: string;
  ingredients: string[];
  /** « maintenant · 19:45 ». */
  now: string;
  text: string;
  timer: TimerView;
  /** L'étape suivante et son heure, rien sur la dernière. */
  next: { at: string; text: string } | null;
  /** Les autres minuteurs actifs. */
  pills: CookPill[];
  /** Le liquide du minuteur qui mène (le plus proche de sa fin), 0 sans minuteur. */
  liquid: { level: number; urgent: boolean } | null;
};

const URGENT_SEC = 60;

/** « 20:06 », à l'heure du téléphone. */
export function clockAt(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** « 19:43 » (minutes:secondes), ou « 1:02:05 » au-delà d'une heure. */
export function countdown(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

function timerView(session: CookSession, now: number): TimerView {
  const step = session.dish.steps[session.current];
  if (!step || step.timerSec === 0) return { kind: "none" };
  const timer = timerOf(session, session.current);
  if (
    !timer ||
    timer.stoppedAt !== undefined ||
    timer.acknowledgedAt !== undefined
  )
    return timer
      ? { kind: "over", text: countdown(step.timerSec) }
      : { kind: "ready", text: countdown(step.timerSec) };
  if (isRinging(timer, now)) return { kind: "ringing", text: countdown(0) };
  const left = remainingSec(timer, now);
  return {
    kind: "running",
    text: countdown(left),
    level: levelOf(timer, now),
    urgent: left < URGENT_SEC,
  };
}

/** La part de temps restant d'un minuteur (1 au lancement, 0 à la fin). */
export function levelOf(timer: SessionTimer, now: number): number {
  const total = timerEnd(timer) - timer.start;
  return total > 0
    ? Math.min(1, Math.max(0, (timerEnd(timer) - now) / total))
    : 0;
}

/** Ce que la vue cuisine montre, à cet instant. Les textes de l'étape restent dans la langue de la recette (D-053). */
export function cookView(
  session: CookSession,
  now: number,
  locale: Locale,
  catalog: readonly Product[],
): CookView {
  const t = (key: MessageKey, params?: MessageParams) =>
    translate(locale, key, params);
  const { dish } = session;
  const plan = sessionSchedule(session, now);
  const index = session.current;
  const step = dish.steps[index]!;
  const nextStep = dish.steps[index + 1];
  const delayMin = Math.round(plan.delay / 60_000);
  const ingredients = step.ingredients.flatMap((key) => {
    const ingredient = dish.ingredients.find((i) => i.catalogKey === key);
    return ingredient
      ? [
          ingredientLine(
            dish.locale,
            ingredient,
            catalog,
            dish.meals,
            session.meals,
          ),
        ]
      : [];
  });
  const active = session.timers.filter(
    (timer) =>
      timer.stoppedAt === undefined && timer.acknowledgedAt === undefined,
  );
  const leading = active
    .filter((timer) => isRunning(timer, now))
    .sort((a, b) => timerEnd(a) - timerEnd(b))[0];
  return {
    eyebrow: t("cook.eyebrow", {
      n: String(index + 1),
      total: String(dish.steps.length),
      ready: clockAt(plan.ready),
    }),
    delay:
      // Seul un retard se dit (bilan de la Phase 4) : une avance n'apporte rien (D-073).
      delayMin <= 0 ? null : t("cook.delay", { min: `+${delayMin}` }),
    title: dish.title,
    heat: step.heat,
    ingredients,
    now: t("cook.now", { at: clockAt(plan.starts[index]!) }),
    text: step.text,
    timer: timerView(session, now),
    next: nextStep
      ? { at: clockAt(plan.starts[index + 1]!), text: nextStep.text }
      : null,
    pills: active
      .filter((timer) => timer.step !== index)
      .map((timer) => ({
        id: timer.id,
        step: timer.step,
        ringing: isRinging(timer, now),
        tag: timer.tag,
        left: isRinging(timer, now)
          ? t("cook.pillReady")
          : countdown(remainingSec(timer, now)),
        level: isRinging(timer, now) ? 0 : levelOf(timer, now),
        text: t("cook.pill", {
          tag: timer.tag,
          left: isRinging(timer, now)
            ? t("cook.pillReady")
            : countdown(remainingSec(timer, now)),
        }),
      })),
    liquid: leading
      ? {
          level: levelOf(leading, now),
          urgent: remainingSec(leading, now) < URGENT_SEC,
        }
      : null,
  };
}
