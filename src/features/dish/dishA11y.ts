import type { Product } from "@/data/products";
import { type Locale, type MessageKey, translate } from "@/i18n/translate";
import { ingredientName, moodLabel } from "./dishMessages";
import { isAssemblyKey } from "./logic/assembly";
import type { DishFit, HangingDrop, Mood } from "./logic/deck";

/**
 * L'équivalent accessible des gestes du plat (D-059) : chaque élément de matière a un libellé et des actions
 * nommées pour TalkBack. `activate` est le double toucher ; les autres sont des actions personnalisées.
 */
export type A11yAction = { name: string; label: string };
export type A11yElement = { label: string; actions: A11yAction[] };

/** Les gestes de chaque élément, et l'action qui les remplace. Vérifié par test : chaque geste a son action. */
export const DISH_GESTURES = {
  core: {
    touch: "activate",
    pullDown: "activate",
    hold: "variant",
    pushAside: "next",
  },
  satellite: { touch: "activate", pullToCore: "activate" },
  mood: { touch: "activate", dragIntoCore: "activate" },
  drop: { touch: "activate" },
  /** Une goutte d'assemblage se jette aussi : remplacée, ou enlevée pour une garniture (D-147). */
  assemblyDrop: { touch: "activate", throw: "throw" },
  agent: { touch: "activate" },
  /** Des restes au centre (D-135) : toucher les réchauffe, les tirer vers l'agent veut dire « mangé ». */
  leftoverCore: { touch: "activate", pullDown: "eat" },
  /** La bulle des repas (D-132) : un élément réglable. */
  meals: { pullUp: "increment", pullDown: "decrement" },
  hour: { dragRight: "increment", dragLeft: "decrement", touch: "now" },
} as const;

/** L'heure du plat (D-058) : un élément réglable, ± 30 min, et revenir à maintenant. */
export function hourA11y(
  locale: Locale,
  time: string,
  simulated: boolean,
): A11yElement {
  return {
    label: translate(
      locale,
      simulated ? "a11y.dish.hourSimulated" : "a11y.dish.hour",
      { time },
    ),
    actions: [
      { name: "increment", label: translate(locale, "a11y.action.later") },
      { name: "decrement", label: translate(locale, "a11y.action.earlier") },
      { name: "now", label: translate(locale, "a11y.action.now") },
    ],
  };
}

/** L'agent : parler au copilote arrive avec l'IA (Phase 4 et 5). */
export function agentA11y(locale: Locale): A11yElement {
  return {
    label: translate(locale, "a11y.dish.agent"),
    actions: [
      { name: "activate", label: translate(locale, "a11y.dish.agent") },
    ],
  };
}

/** Le noyau : son titre et sa raison tirée du frigo (D-067) ; toucher = cuisiner, ou reprendre la séance (D-122). */
export function coreA11y(
  locale: Locale,
  fit: DishFit,
  reason: string,
  cooking = false,
  /** Des restes au centre (D-135) : le tirer vers l'agent veut dire « mangé ». */
  leftover = false,
  /** Maintenir fera inventer l'agent (D-142) : l'action s'appelle « nouvelle idée ». */
  invents = false,
): A11yElement {
  return {
    label: translate(locale, "a11y.dish.core", {
      title: fit.recipe.title,
      reason,
    }),
    actions: [
      {
        name: "activate",
        label: translate(
          locale,
          cooking ? "a11y.action.resumeCooking" : "a11y.action.cook",
        ),
      },
      {
        name: "variant",
        label: translate(
          locale,
          invents
            ? "a11y.action.newIdea"
            : isAssemblyKey(fit.recipe.key)
              ? "a11y.action.addSide"
              : "a11y.action.variant",
        ),
      },
      { name: "next", label: translate(locale, "a11y.action.nextDish") },
      ...(leftover
        ? [{ name: "eat", label: translate(locale, "a11y.action.eaten") }]
        : []),
    ],
  };
}

export function satelliteA11y(locale: Locale, fit: DishFit): A11yElement {
  return {
    label: translate(locale, "a11y.dish.satellite", {
      title: fit.recipe.title,
    }),
    actions: [
      { name: "activate", label: translate(locale, "a11y.action.toCenter") },
    ],
  };
}

export function moodA11y(
  locale: Locale,
  mood: Mood,
  fit: DishFit,
): A11yElement {
  return {
    label: translate(locale, "a11y.dish.mood", {
      mood: moodLabel(locale, mood),
      title: fit.recipe.title,
    }),
    actions: [
      { name: "activate", label: translate(locale, "a11y.action.changeDish") },
    ],
  };
}

/**
 * Une goutte du plat. Sur un assemblage (D-147), elle se jette : « remplacer » (« enlever » pour une garniture) ;
 * sur une recette, elle ne se jette pas.
 */
export function dropA11y(
  locale: Locale,
  drop: HangingDrop,
  catalog: readonly Product[],
  inAssembly = false,
): A11yElement {
  const element = dropElement(locale, drop, catalog);
  if (!inAssembly) return element;
  const topping =
    catalog.find((p) => p.key === drop.catalogKey)?.role === "topping";
  return {
    ...element,
    actions: [
      ...element.actions,
      {
        name: "throw",
        label: translate(
          locale,
          topping ? "a11y.action.removeSide" : "a11y.action.replace",
        ),
      },
    ],
  };
}

function dropElement(
  locale: Locale,
  drop: HangingDrop,
  catalog: readonly Product[],
): A11yElement {
  const label = ingredientName(locale, catalog, drop.catalogKey);
  if (drop.kind === "present")
    return {
      label: translate(
        locale,
        drop.orange ? "a11y.dish.drop.orange" : "a11y.dish.drop.present",
        { label },
      ),
      actions: [
        { name: "activate", label: translate(locale, "a11y.action.why") },
      ],
    };
  if (drop.listed)
    return {
      label: translate(locale, "a11y.dish.drop.listed", { label }),
      actions: [
        {
          name: "activate",
          label: translate(
            locale,
            drop.listed.source === "recipe"
              ? "a11y.action.removeFromList"
              : "a11y.action.why",
          ),
        },
      ],
    };
  return {
    label: translate(locale, "a11y.dish.drop.missing", { label }),
    actions: [
      { name: "activate", label: translate(locale, "a11y.action.addToList") },
    ],
  };
}

/** Le mot sous le nombre : « repas », ou « parts » pour un dessert (D-096, D-132). */
export function mealsWord(
  locale: Locale,
  count: number,
  notADish: boolean,
): string {
  const kind = notADish ? "portions" : "meals";
  return translate(
    locale,
    `meals.${kind}.${count > 1 ? "many" : "one"}` as MessageKey,
  );
}

/**
 * La bulle des repas (D-132) : réglable de 1 à 6, « 2 repas » ; figée pendant une séance, un texte sans action.
 */
export function mealsA11y(
  locale: Locale,
  count: number,
  notADish: boolean,
  frozen: boolean,
): A11yElement & { value: string } {
  return {
    label: translate(
      locale,
      notADish ? "a11y.meals.portions" : "a11y.meals.meals",
    ),
    value: `${count} ${mealsWord(locale, count, notADish)}`,
    actions: frozen
      ? []
      : [
          { name: "increment", label: translate(locale, "a11y.action.more") },
          { name: "decrement", label: translate(locale, "a11y.action.less") },
        ],
  };
}
