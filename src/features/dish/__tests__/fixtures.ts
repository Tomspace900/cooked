import type { Item } from "@/data/items";
import type { Recipe } from "@/data/recipes";
import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import { DAY_MS } from "@/features/fridge/logic/fieldItems";
import { demoRecipes } from "../data/demoRecipes";
import { staplesOf } from "../logic/deck";

export { CATALOG };
export const STAPLES = staplesOf(CATALOG);

/** Un vendredi soir, 19h45 (heure locale). */
export const NOW = new Date(2026, 10, 13, 19, 45).getTime();
export const TODAY = new Date(NOW);

const base = demoRecipes("fr")[0]!;

/** Une recette de test : seules ses clés, ses ingrédients principaux et ses étiquettes comptent pour le deck. */
export function recipe(
  key: string,
  uses: string[],
  extra: Partial<Recipe> = {},
): Recipe {
  return {
    ...base,
    key,
    title: `Plat ${key}`,
    short: `Plat ${key}`,
    meals: 1,
    ingredients: uses.map((catalogKey) => ({ catalogKey, main: true })),
    moments: [],
    moods: [],
    variantKey: undefined,
    updatedAt: 0,
    ...extra,
  };
}

/** Un item du frigo (`have`), à finir dans `days` jours ; une autre liste avec `state`. */
export function item(
  catalogKey: string,
  days: number,
  extra: Partial<Item> = {},
): Item {
  const product = CATALOG.find((p) => p.key === catalogKey)!;
  return {
    clientId: `${catalogKey}-${days}-${extra.state ?? "have"}`,
    catalogKey,
    aisle: product.aisle,
    state: "have",
    color: product.color,
    quantity: 1,
    isReserve: false,
    expiresAt: NOW + days * DAY_MS,
    why: "Coché au magasin le 10/11",
    source: "shopping",
    updatedAt: 0,
    ...extra,
  };
}
