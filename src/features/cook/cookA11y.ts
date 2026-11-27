import { type Locale, type MessageKey, translate } from "@/i18n/translate";
import type { CookView } from "./logic/cookView";

/**
 * L'équivalent TalkBack de la vue cuisine (D-059) : chaque geste de D-123 et D-152 a son action nommée, selon l'état du
 * minuteur. Pur, pour qu'un test vérifie que chaque geste a son action et que chaque libellé existe en fr et en.
 */
export type CookActionName =
  | "next"
  | "previous"
  | "startTimer"
  | "addMinute"
  | "stopTimer"
  | "exit";

/** Le geste de chaque action. */
export const COOK_GESTURE_ACTIONS: Record<CookActionName, string> = {
  next: "← ou toucher à droite",
  previous: "→ ou toucher à gauche",
  startTimer: "toucher la bulle du minuteur",
  addMinute: "↑",
  stopTimer: "maintenir la bulle 800 ms",
  exit: "↓",
};

const LABELS: Record<CookActionName, MessageKey> = {
  next: "a11y.cook.next",
  previous: "a11y.cook.previous",
  startTimer: "a11y.cook.startTimer",
  addMinute: "a11y.cook.addMinute",
  stopTimer: "a11y.cook.stopTimer",
  exit: "a11y.cook.exit",
};

export function cookA11y(
  locale: Locale,
  view: CookView,
  current: number,
): {
  label: string;
  actions: { name: CookActionName; label: string }[];
} {
  const timer = view.timer;
  const names: CookActionName[] = [
    "next",
    ...(current > 0 ? (["previous"] as const) : []),
    ...(timer.kind === "ready" || timer.kind === "over"
      ? (["startTimer"] as const)
      : []),
    ...(timer.kind === "running" ? (["addMinute", "stopTimer"] as const) : []),
    "exit",
  ];
  const timerText =
    timer.kind === "running"
      ? translate(locale, "a11y.cook.timerRunning", { left: timer.text })
      : timer.kind === "ready"
        ? translate(locale, "a11y.cook.timerReady", { length: timer.text })
        : "";
  return {
    label: [
      view.eyebrow,
      view.title,
      view.heat,
      view.ingredients.join(", "),
      view.text,
      timerText,
    ]
      .filter(Boolean)
      .join(". "),
    actions: names.map((name) => ({
      name,
      label: translate(locale, LABELS[name]),
    })),
  };
}
