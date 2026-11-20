import type { Recipe } from "@/data/recipes";
import { normalize } from "@/features/fridge/logic/matcher";

/** Au plus deux gouttes de recette parmi les suggestions du plat ; les produits suivent. */
export const MAX_RECIPE_DROPS = 2;

const WORD_SPLIT = /[\s'’,-]+/;

/**
 * Les recettes qui correspondent à ce qui est tapé sur le plat (D-105) : titre exact, nom court exact (souvent le
 * plat générique, « Tiramisu »), titre qui commence par la saisie, puis un mot du titre ou du nom court. La
 * meilleure d'abord, l'ordre des recettes à égalité.
 */
export function matchRecipes(
  query: string,
  recipes: readonly Recipe[],
): Recipe[] {
  const q = normalize(query);
  if (!q) return [];
  const scoreOf = (recipe: Recipe): number => {
    const title = normalize(recipe.title);
    const short = normalize(recipe.short);
    if (title === q) return 4;
    if (short === q) return 3;
    if (title.startsWith(q) || short.startsWith(q)) return 2;
    if (
      [...title.split(WORD_SPLIT), ...short.split(WORD_SPLIT)].some((word) =>
        word.startsWith(q),
      )
    )
      return 1;
    return -1;
  };
  return recipes
    .map((recipe, index) => ({ recipe, index, score: scoreOf(recipe) }))
    .filter((m) => m.score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((m) => m.recipe)
    .slice(0, MAX_RECIPE_DROPS);
}
