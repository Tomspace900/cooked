import type { Recipe } from "@/data/recipes";
import { normalize } from "@/features/fridge/logic/matcher";

const WORD_SPLIT = /[\s'’,-]+/;

/** Les recettes trouvées : celles nommées par la saisie passent avant les produits, celles qui la contiennent après. */
export type RecipeMatches = { named: Recipe[]; mentioned: Recipe[] };

/**
 * Les recettes qui correspondent à ce qui est tapé sur le plat (D-106). Nommées : titre exact, nom court exact
 * (souvent le plat générique, « Tiramisu »), titre ou nom court qui commence par la saisie ; « tira » nomme toute
 * la famille du tiramisu. Mentionnées : un mot du titre ou du nom court commence par la saisie (« tomates » dans
 * « Pâtes, tomates rôties ») ; elles ne passent pas devant le produit qu'on cherche sans doute. La meilleure
 * d'abord, l'ordre des recettes à égalité.
 */
export function matchRecipes(
  query: string,
  recipes: readonly Recipe[],
): RecipeMatches {
  const q = normalize(query);
  if (!q) return { named: [], mentioned: [] };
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
  const ranked = recipes
    .map((recipe, index) => ({ recipe, index, score: scoreOf(recipe) }))
    .filter((m) => m.score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return {
    named: ranked.filter((m) => m.score >= 2).map((m) => m.recipe),
    mentioned: ranked.filter((m) => m.score === 1).map((m) => m.recipe),
  };
}
