import type { Product } from "@/data/products";
import { dropPlaces, dropRadius } from "@/features/dish/dishScene";
import { MAX_DROPS } from "@/features/dish/logic/deck";
import { scaleQuantity } from "@/features/dish/logic/ingredients";
import { productName } from "@/features/fridge/logic/matcher";
import { type Locale, translate } from "@/i18n/translate";
import type { CookSession } from "./cookSession";

/** Une goutte de l'écran de fin : un ingrédient principal, son nom seul, sans quantité (D-133). */
export type EndIngredient = {
  key: string;
  product: string;
  label: string;
  color: string;
  x: number;
  y: number;
  r: number;
};

/** Les ingrédients principaux en arc sous le noyau, comme sur le plat (D-104), leur nom seul. */
export function endIngredients(
  session: CookSession,
  catalog: readonly Product[],
  locale: Locale,
): EndIngredient[] {
  const main = session.dish.ingredients
    .filter((i) => i.main)
    .slice(0, MAX_DROPS);
  const places = dropPlaces(main.length);
  return main.map((ingredient, i) => {
    const product = catalog.find((p) => p.key === ingredient.catalogKey);
    return {
      key: `end:${ingredient.catalogKey}`,
      product: ingredient.catalogKey,
      label: product
        ? (product.short?.[locale] ?? productName(product, locale))
        : ingredient.catalogKey,
      color: product?.color ?? session.dish.colors.aura,
      ...places[i]!,
      r: dropRadius(false, main.length),
    };
  });
}

/** Les restes réglés par défaut : repas − 1 (D-133). */
export function defaultLeftovers(session: CookSession): number {
  return Math.max(0, session.meals - 1);
}

/** Les ingrédients pour le nombre de repas de la séance, pour l'appel de fin : « rice 200 g ». */
export function cookedIngredients(
  session: CookSession,
): { product: string; amount: string }[] {
  return session.dish.ingredients.map((ingredient) => ({
    product: ingredient.catalogKey,
    amount:
      ingredient.quantity === undefined
        ? "a little"
        : `${scaleQuantity(ingredient.quantity, ingredient.unit, session.dish.meals, session.meals)} ${ingredient.unit ?? "unit"}`,
  }));
}

/**
 * L'écran de fin pour TalkBack (D-133, D-059) : le noyau a deux actions, « terminer » (le tirer vers l'agent) et
 * « revenir en cuisine » (le toucher) ; la bulle est réglable, « 1 portion à garder ».
 */
export function endA11y(
  locale: Locale,
  title: string,
  leftovers: number,
): {
  core: {
    label: string;
    actions: { name: "finish" | "back"; label: string }[];
  };
  bubble: { label: string; value: string };
} {
  return {
    core: {
      label: translate(locale, "a11y.end.core", { title }),
      actions: [
        { name: "finish", label: translate(locale, "a11y.end.finish") },
        { name: "back", label: translate(locale, "a11y.end.back") },
      ],
    },
    bubble: {
      label: translate(locale, "a11y.end.leftovers", { title }),
      value: translate(
        locale,
        leftovers === 1 ? "a11y.end.keep.one" : "a11y.end.keep.many",
        { count: leftovers },
      ),
    },
  };
}

/** Les gestes de l'écran de fin et leur action (D-059) : vérifié par test. */
export const END_GESTURES = {
  core: { pullToAgent: "finish", touch: "back" },
  bubble: { pullUp: "increment", pullDown: "decrement" },
} as const;
