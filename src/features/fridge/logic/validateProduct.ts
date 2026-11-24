import type { Doc } from "../../../../convex/_generated/dataModel";
import { AISLES } from "../../../design/tokens";
import { STATIONS, VISUALS } from "../../dish/logic/validateRecipe";

/**
 * Validation d'un produit avant import (D-063), au-delà des types que Convex vérifie : garde-fou de ce que la
 * session recettes ou l'agent écrivent. Rend les problèmes, en anglais pour le script ; vide = valide.
 */

const KEY = /^[a-z][a-zA-Z0-9]*$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const EM_DASH = "—";
const MOODS = ["lazy", "light", "indulgent"];
const ROLES = ["base", "starch", "vegetable", "topping"];
/** Ce qui accompagne une base (D-137, D-145). */
const SIDE_ROLES = ["starch", "vegetable", "topping"];
const MAX_PREP_STEPS = 3;

/**
 * Exception d'architecture : importé par les outils de l'agent dans Convex, ce module n'importe que des valeurs
 * pures, par chemin relatif (le bundler de Convex ne connaît pas l'alias `@/`).
 */
export type ProductInput = Omit<
  Doc<"products">,
  "_id" | "_creationTime" | "updatedAt"
>;

type Prep = NonNullable<ProductInput["preps"]>[number];
/** Ce que la validation d'une préparation ou d'un accord doit savoir des autres produits. */
export type CatalogEntry = Pick<ProductInput, "key" | "role">;

const isWhole = (n: number) => Number.isInteger(n) && n >= 0;
const duplicates = (values: readonly string[]) =>
  values.filter((value, i) => values.indexOf(value) !== i);
const badText = (text: string) => !text.trim() || text.includes(EM_DASH);

/** Une préparation (D-144) : une à trois étapes, au format d'une étape de recette, pour un repas. */
function prepProblems(
  productKey: string,
  prep: Prep,
  known: ReadonlySet<string> | null,
): string[] {
  const at = `prep ${prep.key}`;
  const usable = [productKey, ...prep.ingredients.map((i) => i.catalogKey)];
  return [
    ...(KEY.test(prep.key) ? [] : [`${at}: key must be camelCase ASCII`]),
    ...(badText(prep.name.fr) || badText(prep.name.en)
      ? [`${at}: a name is empty or has an em dash`]
      : []),
    ...(prep.quantity > 0 ? [] : [`${at}: quantity must be positive`]),
    ...prep.moods
      .filter((mood) => !MOODS.includes(mood))
      .map((mood) => `${at}: unknown mood ${mood}`),
    ...duplicates(prep.moods).map((mood) => `${at}: mood ${mood} twice`),
    ...duplicates(prep.ingredients.map((i) => i.catalogKey)).map(
      (key) => `${at}: ingredient ${key} twice`,
    ),
    ...prep.ingredients.flatMap((ingredient) => [
      ...(known && !known.has(ingredient.catalogKey)
        ? [`${at}: ingredient ${ingredient.catalogKey} is not a known product`]
        : []),
      ...(ingredient.catalogKey === productKey
        ? [`${at}: the product itself is not an extra ingredient`]
        : []),
      ...(ingredient.quantity === undefined || ingredient.quantity > 0
        ? []
        : [
            `${at}: ingredient ${ingredient.catalogKey} has a quantity of zero or less`,
          ]),
    ]),
    ...(prep.steps.length >= 1 && prep.steps.length <= MAX_PREP_STEPS
      ? []
      : [`${at}: needs 1 to ${MAX_PREP_STEPS} steps`]),
    ...(prep.steps[0] && prep.steps[0].plannedStartSec !== 0
      ? [`${at}: steps[0] must start at 0 s`]
      : []),
    ...prep.steps.flatMap((step, i) => [
      ...(badText(step.text.fr) || badText(step.text.en)
        ? [`${at}: steps[${i}].text is empty or has an em dash`]
        : []),
      ...([step.timerSec, step.plannedStartSec, step.workSec].every(isWhole)
        ? []
        : [`${at}: steps[${i}] has a negative or fractional duration`]),
      ...(i > 0 && step.plannedStartSec < prep.steps[i - 1]!.plannedStartSec
        ? [`${at}: steps[${i}] starts before steps[${i - 1}]`]
        : []),
      ...([step.timerTag.fr, step.timerTag.en].every(
        (tag) => step.timerSec > 0 === (tag.trim() !== ""),
      )
        ? []
        : [`${at}: steps[${i}] needs a timerTag exactly when it has a timer`]),
      ...(STATIONS.includes(step.station)
        ? []
        : [`${at}: steps[${i}].station is unknown`]),
      ...(VISUALS.includes(step.visual)
        ? []
        : [`${at}: steps[${i}].visual is unknown`]),
      ...([step.heat.fr, step.heat.en].some((text) => text.includes(EM_DASH))
        ? [`${at}: steps[${i}].heat has an em dash`]
        : []),
      ...step.ingredients
        .filter((key) => !usable.includes(key))
        .map(
          (key) => `${at}: steps[${i}] uses ${key}, which is not in the prep`,
        ),
    ]),
  ];
}

/** Le rôle, les préparations et les accords (D-137, D-144, D-145). */
function cookingProblems(
  product: ProductInput,
  catalog: readonly CatalogEntry[] | undefined,
): string[] {
  const preps = product.preps ?? [];
  const pairs = product.pairsWith ?? [];
  const known = catalog ? new Set(catalog.map((p) => p.key)) : null;
  const roleOf = (key: string) => catalog?.find((p) => p.key === key)?.role;
  return [
    ...(product.role === undefined || ROLES.includes(product.role)
      ? []
      : ["unknown role"]),
    ...(product.role !== undefined && !preps.length
      ? ["a product with a role needs a prep"]
      : []),
    ...duplicates(preps.map((prep) => prep.key)).map(
      (key) => `prep ${key} twice`,
    ),
    ...preps.flatMap((prep) => prepProblems(product.key, prep, known)),
    ...(pairs.length && product.role !== "base"
      ? ["only a base pairs with other products"]
      : []),
    ...duplicates(pairs).map((key) => `pairs with ${key} twice`),
    ...(pairs.includes(product.key)
      ? ["a product does not pair with itself"]
      : []),
    ...(catalog
      ? pairs
          .filter((key) => !SIDE_ROLES.includes(roleOf(key) ?? ""))
          .map(
            (key) =>
              `pairs with ${key}, which is not a side (starch, vegetable, topping)`,
          )
      : []),
  ];
}

/**
 * `catalog` : les autres produits (Convex, ou ceux du même fichier), pour vérifier les ingrédients d'une
 * préparation et les accords ; sans lui, ces renvois ne sont pas vérifiés.
 */
export function validateProduct(
  product: ProductInput,
  catalog?: readonly CatalogEntry[],
): string[] {
  const texts = [
    product.name.fr,
    product.name.en,
    product.short?.fr ?? "x",
    product.short?.en ?? "x",
  ];
  return [
    ...(KEY.test(product.key) ? [] : ["key must be camelCase ASCII"]),
    ...(AISLES.some((a) => a.id === product.aisle) ? [] : ["unknown aisle"]),
    ...(COLOR.test(product.color) ? [] : ["color is not a #rrggbb color"]),
    ...(texts.some((t) => !t.trim()) ? ["a name is empty"] : []),
    ...(texts.some((t) => t.includes(EM_DASH))
      ? ["a name contains an em dash"]
      : []),
    ...(product.shelfLifeDays === undefined || product.shelfLifeDays > 0
      ? []
      : ["shelfLifeDays must be positive"]),
    ...cookingProblems(product, catalog),
  ];
}
