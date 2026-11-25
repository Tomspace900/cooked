import type { CookingContext } from "@/data/agent";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import {
  assemblySteps,
  isAssemblyKey,
  parseAssemblyKey,
} from "@/features/dish/logic/assembly";
import type { Locale } from "@/i18n/translate";
import {
  addMinute,
  type CookSession,
  type CookStep,
  goToStep,
  isActive,
  nextStep,
  previousStep,
  remainingSec,
  startTimer,
  stopTimer,
} from "./cookSession";
import { countdown } from "./cookView";

/** L'étape en cours, pour l'agent (D-127, D-128) : la recette, l'étape, les minuteurs et leur temps restant. */
export function cookingContext(
  session: CookSession,
  now: number,
): CookingContext {
  const step = session.dish.steps[session.current]!;
  return {
    recipe: session.dish.key,
    title: session.dish.title,
    assembly: isAssemblyKey(session.dish.key),
    step: session.current + 1,
    steps: session.dish.steps.length,
    text: step.text,
    fromProduct: step.fromProduct ?? null,
    timers: session.timers.filter(isActive).map((timer) => ({
      tag: timer.tag,
      left: countdown(remainingSec(timer, now)),
      step: timer.step === null ? null : timer.step + 1,
    })),
    ending: session.ending,
  };
}

/** Ce qui compte d'une étape pour la séance : ses temps et son texte. */
const shape = (steps: readonly CookStep[]) =>
  JSON.stringify(
    steps.map((s) => [s.text, s.timerSec, s.plannedStartSec, s.workSec]),
  );

/**
 * Les étapes corrigées du plat en cuisine (D-128, D-140) : la recette telle que Convex la rend après une correction,
 * ou l'assemblage recomposé après une préparation corrigée. `null` : rien n'a changé.
 */
export function correctedSteps(
  session: CookSession,
  recipes: readonly Recipe[],
  catalog: readonly Product[],
  locale: Locale,
): CookStep[] | null {
  const assembled = parseAssemblyKey(session.dish.key, catalog);
  const steps = assembled
    ? assemblySteps(assembled, catalog, locale)
    : recipes.find((r) => r.key === session.dish.key)?.steps;
  if (!steps?.length) return null;
  return shape(steps) === shape(session.dish.steps) ? null : steps;
}

export type CookCommand =
  | "next"
  | "previous"
  | "startTimer"
  | "addMinute"
  | "stopTimer"
  | "exit"
  | "finish";

/** Ce que devient une commande dite : une nouvelle séance, un refus, sortir, ou terminer depuis l'écran de fin. */
export type CommandOutcome =
  | { kind: "session"; session: CookSession }
  | { kind: "refused" }
  | { kind: "exit" }
  | { kind: "finish" };

/**
 * Une commande de cuisine comprise par l'agent (D-128), exécutée par la séance comme le geste qui lui correspond.
 * « Lance le riz » va d'abord à l'étape du minuteur nommé ; « c'est fini » ouvre l'écran de fin, ou y termine
 * (D-133). Une commande impossible est refusée, sans erreur rouge.
 */
export function runCookCommand(
  session: CookSession,
  command: CookCommand,
  timerTag: string | null,
  now: number,
): CommandOutcome {
  const wrap = (next: CookSession | null): CommandOutcome =>
    next ? { kind: "session", session: next } : { kind: "refused" };
  if (command === "exit") return { kind: "exit" };
  if (command === "finish")
    return session.ending
      ? { kind: "finish" }
      : {
          kind: "session",
          session: {
            ...goToStep(session, session.dish.steps.length - 1, now),
            ending: true,
          },
        };
  if (command === "next") return wrap(nextStep(session, now));
  if (command === "previous") return wrap(previousStep(session, now));
  const tagged =
    timerTag === null
      ? -1
      : session.dish.steps.findIndex(
          (step) =>
            step.timerSec > 0 &&
            step.timerTag.toLowerCase() === timerTag.toLowerCase(),
        );
  const here = tagged >= 0 ? goToStep(session, tagged, now) : session;
  if (command === "startTimer") return wrap(startTimer(here, now));
  if (command === "addMinute") return wrap(addMinute(here, now));
  return wrap(stopTimer(here, now));
}
