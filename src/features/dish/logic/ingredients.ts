import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import { productName } from "@/features/fridge/logic/matcher";
import { type Locale, type MessageKey, translate } from "@/i18n/translate";

/**
 * Quantités d'une recette pour un autre nombre de repas (D-064) : la recette est écrite pour `meals` repas, l'app
 * recalcule pour 1, 2 ou 4 (la bulle des repas, D-124).
 */

export type Ingredient = Recipe["ingredients"][number];
export type Unit = NonNullable<Ingredient["unit"]>;

/** Pas d'arrondi par unité : on pèse au gramme près, on compte les pièces et les cuillères par demi. */
const STEP: Record<Unit, number> = {
  g: 5,
  kg: 0.1,
  ml: 5,
  cl: 1,
  l: 0.1,
  unit: 0.5,
  tbsp: 0.5,
  tsp: 0.5,
  clove: 0.5,
  slice: 0.5,
  pinch: 1,
};
const SMALL_GRAMS = 20;

/** Ce qui se compte à la pièce : une pièce entière ne se coupe pas quand le nombre de repas change (D-131). */
const PIECES: (Unit | undefined)[] = [undefined, "unit", "clove", "slice"];

/**
 * La quantité pour `meals` repas, arrondie au pas de l'unité, jamais à zéro. Une pièce entière mise à l'échelle
 * s'arrondit à l'entier (3 œufs pour 2 repas : 2 œufs pour 1, pas 1,5) ; ½ oignon reste ½ (D-131).
 */
export function scaleQuantity(
  quantity: number,
  unit: Unit | undefined,
  recipeMeals: number,
  meals: number,
): number {
  const raw = (quantity * meals) / recipeMeals;
  const wholePiece =
    PIECES.includes(unit) &&
    Number.isInteger(quantity) &&
    meals !== recipeMeals;
  const step = wholePiece
    ? 1
    : (unit === "g" || unit === "ml") && raw < SMALL_GRAMS
      ? 1
      : STEP[unit ?? "unit"];
  return Math.max(step, Math.round(raw / step) * step);
}

/** Les unités qui s'accordent (« 2 gousses ») ; les autres sont des symboles. */
const COUNTED: Unit[] = ["clove", "slice", "pinch"];

function amount(
  locale: Locale,
  quantity: number,
  unit: Unit | undefined,
): string {
  const number = String(Number(quantity.toFixed(2))).replace(
    ".",
    locale === "fr" ? "," : ".",
  );
  if (!unit || unit === "unit") return number;
  const key = COUNTED.includes(unit)
    ? `unit.${unit}.${quantity > 1 ? "many" : "one"}`
    : `unit.${unit}`;
  return `${number} ${translate(locale, key as MessageKey)}`;
}

/** « Riz basmati · 150 g », pour `meals` repas ; un ingrédient sans quantité n'a que son nom (« Sel »). */
export function ingredientLine(
  locale: Locale,
  ingredient: Ingredient,
  catalog: readonly Product[],
  recipeMeals: number,
  meals: number,
): string {
  const product = catalog.find((p) => p.key === ingredient.catalogKey);
  const name = product ? productName(product, locale) : ingredient.catalogKey;
  if (ingredient.quantity === undefined) return name;
  const quantity = scaleQuantity(
    ingredient.quantity,
    ingredient.unit,
    recipeMeals,
    meals,
  );
  return `${name} · ${amount(locale, quantity, ingredient.unit)}`;
}
