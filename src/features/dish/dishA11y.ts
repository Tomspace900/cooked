import type { Product } from "@/data/products";
import { type Locale, translate } from "@/i18n/translate";
import { ingredientName, moodLabel } from "./dishMessages";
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
  breath: { touch: "activate" },
  seed: { touch: "activate", pullToCenter: "activate" },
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

/** Le point du frigo (D-057) : toucher ou tirer ouvre le portail. */
export function seedA11y(locale: Locale): A11yElement {
  const place = translate(locale, "destination.fridge");
  return {
    label: translate(locale, "destination.goTo", { place }),
    actions: [
      {
        name: "activate",
        label: translate(locale, "destination.goTo", { place }),
      },
    ],
  };
}

/** Le souffle : parler au copilote arrive avec l'IA (Phase 4 et 5). */
export function breathA11y(locale: Locale): A11yElement {
  return {
    label: translate(locale, "a11y.dish.breath"),
    actions: [
      { name: "activate", label: translate(locale, "a11y.dish.breath") },
    ],
  };
}

/** Le noyau : son titre, son accroche et sa raison ; toucher = la cuisine arrive bientôt (D-056). */
export function coreA11y(
  locale: Locale,
  fit: DishFit,
  reason: string,
): A11yElement {
  return {
    label: translate(locale, "a11y.dish.core", {
      title: fit.recipe.title,
      hook: fit.recipe.hook,
      reason,
    }),
    actions: [
      { name: "activate", label: translate(locale, "a11y.action.cookSoon") },
      { name: "variant", label: translate(locale, "a11y.action.variant") },
      { name: "next", label: translate(locale, "a11y.action.nextDish") },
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

export function dropA11y(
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
