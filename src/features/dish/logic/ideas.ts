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

/** La demande d'une variante inventée en maintenant le plat (D-142) : le plat au centre, avec ce qu'il y a chez toi. */
export function variantRequest(
  title: string,
  atHome: readonly string[],
): string {
  return `Invent a new version of "${title}": the same dish, changed in a way worth trying, with what is at home (${atHome.join(", ")}), at most one or two small ingredients to buy.`;
}
