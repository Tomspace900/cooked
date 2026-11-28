import type { Product } from "@/data/products";
import { ingredientLine } from "@/features/dish/logic/ingredients";
import {
  keepNumbersTogether,
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@/i18n/translate";
import {
  type CookSession,
  isRinging,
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
  /**
   * « dans 12 min » : l'étape est à faire plus tard, pendant qu'un minuteur tourne ; `null` quand c'est le moment
   * (D-154, Thomas : « le maintenant, je le comprends pas bien »).
   */
  startsIn: string | null;
  text: string;
  timer: TimerView;
  /**
   * Le minuteur de l'étape, en bulle en tête de la colonne (Thomas, 2026-11-27) : vide et à sa durée avant d'être
   * lancé, pleine puis qui descend ensuite ; `null` sur une étape sans minuteur.
   */
  stepTimer: CookPill | null;
  /** Les minuteurs des autres étapes. */
  pills: CookPill[];
  /** Le liquide de la page : celui du minuteur de l'étape à l'écran, `null` s'il ne tourne pas. */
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

/** La bulle du minuteur de l'étape à l'écran : sa durée tant qu'il n'est pas lancé, son décompte ensuite. */
function stepTimerOf(
  session: CookSession,
  timer: TimerView,
  t: (key: MessageKey, params?: MessageParams) => string,
): CookPill | null {
  const step = session.dish.steps[session.current];
  if (!step || timer.kind === "none") return null;
  const left = timer.kind === "ringing" ? t("cook.pillReady") : timer.text;
  return {
    id: "here",
    step: session.current,
    text: t("cook.pill", { tag: step.timerTag, left }),
    tag: step.timerTag,
    left,
    level: timer.kind === "running" ? timer.level : 0,
    ringing: timer.kind === "ringing",
  };
}

/** Le temps avant le départ d'une étape, à la minute : « 12 min », « 1 h 05 » ; `null` à moins d'une minute. */
function startsIn(
  ms: number,
  t: (key: MessageKey, params?: MessageParams) => string,
): string | null {
  const min = Math.round(ms / 60_000);
  if (min < 1) return null;
  const time =
    min < 60
      ? t("cook.minutes", { min })
      : t("cook.hours", {
          h: Math.floor(min / 60),
          min: String(min % 60).padStart(2, "0"),
        });
  return keepNumbersTogether(t("cook.startsIn", { time }));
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
  // « Prêt vers », le retard et « dans 12 min » suivent l'heure : ils ne changent qu'à la minute, et une étape qu'on
  // tarde à lancer repousse la fin. Seules les barres de la partition attendent le geste suivant (D-155).
  const plan = sessionSchedule(session, now);
  const index = session.current;
  const step = dish.steps[index]!;
  const delayMin = Math.round(plan.delay / 60_000);
  const ingredients = step.ingredients.flatMap((key) => {
    const ingredient = dish.ingredients.find((i) => i.catalogKey === key);
    return ingredient
      ? [
          keepNumbersTogether(
            ingredientLine(
              dish.locale,
              ingredient,
              catalog,
              dish.meals,
              session.meals,
            ),
          ),
        ]
      : [];
  });
  const active = session.timers.filter(
    (timer) =>
      timer.stoppedAt === undefined && timer.acknowledgedAt === undefined,
  );
  const timer = timerView(session, now);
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
    startsIn: startsIn(plan.starts[index]! - now, t),
    text: keepNumbersTogether(step.text),
    timer,
    stepTimer: stepTimerOf(session, timer, t),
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
    liquid:
      timer.kind === "running"
        ? { level: timer.level, urgent: timer.urgent }
        : null,
  };
}
