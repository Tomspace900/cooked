import type { Item } from "@/data/items";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import { daysLeftOf } from "@/features/fridge/logic/fieldItems";
import { isAssemblyKey } from "./assembly";
import { fitDish, MAX_MISSING, usesOf } from "./deck";

/**
 * Les idées de l'agent (D-142) : un item à finir appelle une idée quand aucune recette ne peut le finir (aucune
 * recette de la base, les assemblages ne comptent pas, qui l'utilise et à qui il manque au plus 2 ingrédients) et
 * qu'aucune idée n'a été demandée pour lui. Un reste au rôle simple entre dans les assemblages (D-141) : pas d'idée.
 * Le plus urgent d'abord.
 */
export function itemsNeedingIdea(
  items: readonly Item[],
  recipes: readonly Recipe[],
  catalog: readonly Product[],
  now: number,
  staples: ReadonlySet<string>,
  urgentDays: number,
): Item[] {
  const real = recipes.filter((recipe) => !isAssemblyKey(recipe.key));
  return items
    .filter((item) => {
      if (
        item.state !== "have" ||
        item.removedAt !== undefined ||
        item.isReserve ||
        item.ideaAskedAt !== undefined ||
        !item.catalogKey ||
        daysLeftOf(item, now) > urgentDays
      )
        return false;
      const product = catalog.find((p) => p.key === item.catalogKey);
      if (!product || staples.has(product.key)) return false;
      if (product.leftover && product.role) return false;
      return !real.some(
        (recipe) =>
          usesOf(recipe).includes(product.key) &&
          fitDish(recipe, items, now, staples).missing.length <= MAX_MISSING,
      );
    })
    .sort((a, b) => daysLeftOf(a, now) - daysLeftOf(b, now));
}

/** La demande à l'écrivain de recettes, en anglais (D-078) : finir ce produit avec ce qu'il y a chez toi. */
export function ideaRequest(
  product: Product,
  atHome: readonly string[],
): string {
  return `Invent a recipe that uses up ${product.name.en} (${product.key}), which must be finished soon. Use what is at home (${atHome.join(", ")}), with at most one or two small ingredients to buy. A real dish a good home cook would make; quantities for a hungry active man.`;
}

/**
 * Le temps à attendre avant la prochaine idée (bilan de la Phase 4 : six idées en 30 s, 0,15 €) : 0 quand elle peut
 * partir. Compté depuis la dernière idée demandée, gardée sur l'item (`ideaAskedAt`) : le délai tient même quand
 * l'app redémarre.
 */
export function ideaWait(
  items: readonly Item[],
  now: number,
  gapMs: number,
): number {
  const last = Math.max(0, ...items.map((item) => item.ideaAskedAt ?? 0));
  return Math.max(0, last + gapMs - now);
}
