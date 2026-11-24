import type { Product } from "@/data/products";
import type { Locale } from "@/i18n/translate";
import {
  composeAssembly,
  moodAssembly,
  parseAssemblyKey,
  type Stock,
} from "./assembly";
import { type DishFit, fitDish, MOODS, type Mood } from "./deck";
import { variantKeysOf } from "./variants";

/**
 * Une humeur cherche d'abord dans la famille du plat au centre (D-138) : les variantes d'une recette qui portent
 * l'étiquette (la mieux classée), ou la même base assemblée autrement (D-145). Les humeurs absentes cherchent
 * ensuite dans toute la base, comme avant (`moodChoices`).
 */
export function familyMoods(
  core: DishFit | undefined,
  ranked: readonly DishFit[],
  catalog: readonly Product[],
  stock: Stock,
  locale: Locale,
): Partial<Record<Mood, DishFit>> {
  if (!core) return {};
  const assembled = parseAssemblyKey(core.recipe.key, catalog);
  const variants = assembled
    ? []
    : variantKeysOf(
        core.recipe,
        ranked.map((f) => f.recipe),
      );
  const fits: Partial<Record<Mood, DishFit>> = {};
  MOODS.forEach((mood) => {
    if (assembled) {
      const next = moodAssembly(assembled, mood, catalog, stock);
      if (next)
        fits[mood] = fitDish(
          composeAssembly(next, catalog, locale),
          stock.items,
          stock.now,
          stock.staples,
        );
      return;
    }
    const near = ranked.find(
      (f) => variants.includes(f.recipe.key) && f.recipe.moods.includes(mood),
    );
    if (near) fits[mood] = near;
  });
  return fits;
}
