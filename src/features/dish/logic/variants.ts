import type { Doc } from "../../../../convex/_generated/dataModel";

/**
 * Les variantes d'un plat (D-105) : un lien entre deux recettes, plusieurs par recette, valable dans les deux sens.
 * Fonctions pures, partagées par le plat (maintenir le noyau) et par les outils de l'agent (lier, détacher).
 *
 * Exception d'architecture : importé par l'agent dans Convex, ce module n'importe que des types, par chemin
 * relatif (le bundler de Convex ne connaît pas l'alias `@/`).
 */

export type Linked = Pick<Doc<"recipes">, "key" | "variantKeys" | "variantKey">;

/** Les clés écrites sur la recette elle-même : la liste, plus l'ancien champ unique (D-052). */
export function ownVariantKeys(recipe: Linked): string[] {
  const keys = recipe.variantKeys ?? [];
  return recipe.variantKey && !keys.includes(recipe.variantKey)
    ? [...keys, recipe.variantKey]
    : [...keys];
}

/**
 * Les variantes d'une recette, dans les deux sens : ses clés, plus chaque recette qui la nomme. Seulement celles
 * qui existent, sans elle-même, sans doublon.
 */
export function variantKeysOf(
  recipe: Linked,
  recipes: readonly Linked[],
): string[] {
  const named = recipes
    .filter((other) => ownVariantKeys(other).includes(recipe.key))
    .map((other) => other.key);
  return [...new Set([...ownVariantKeys(recipe), ...named])].filter(
    (key) => key !== recipe.key && recipes.some((r) => r.key === key),
  );
}

/** Ce qui s'écrit sur une recette pour la lier à une autre : la liste à jour, l'ancien champ effacé. */
export function linkedFields(
  recipe: Linked,
  other: string,
): { variantKeys: string[]; variantKey: undefined } {
  const keys = ownVariantKeys(recipe);
  return {
    variantKeys: keys.includes(other) ? keys : [...keys, other],
    variantKey: undefined,
  };
}

/** Ce qui s'écrit sur une recette pour la détacher d'une autre (à faire des deux côtés). */
export function unlinkedFields(
  recipe: Linked,
  other: string,
): { variantKeys: string[]; variantKey: undefined } {
  return {
    variantKeys: ownVariantKeys(recipe).filter((key) => key !== other),
    variantKey: undefined,
  };
}
