import type { Doc } from "../../../../convex/_generated/dataModel";

/**
 * Exception d'architecture : importé par l'agent dans Convex (écriture de recettes, D-085), ce module n'importe
 * que des types, par chemin relatif (le bundler de Convex ne connaît pas l'alias `@/`).
 */
type RecipeInput = Omit<
  Doc<"recipes">,
  "_id" | "_creationTime" | "userId" | "lastCookedAt" | "updatedAt"
>;

/**
 * Validation d'une recette avant import (D-052, D-054, D-064), au-delà des types que Convex vérifie déjà : ce
 * que l'app suppose pour la dessiner et la cuisiner. C'est aussi le garde-fou de ce que l'agent écrira (D-062).
 * Rend la liste des problèmes, en anglais pour le script d'import ; une liste vide veut dire « valide ».
 */

const KEY = /^[a-z][a-zA-Z0-9]*$/;
const COLOR =
  /^#[0-9a-fA-F]{6}$|^rgba\(\d{1,3},\s*\d{1,3},\s*\d{1,3},\s*(0|1|0?\.\d+)\)$/;
const MOMENTS = ["night", "morning", "midday", "dusk", "evening"];
const MOODS = ["lazy", "light", "indulgent"];
export const VISUALS = [
  "pot",
  "rice",
  "pan",
  "cooker",
  "oven",
  "board",
  "bowl",
  "plate",
  "mixer",
];
/** Les postes (D-129), mêmes clés que `station` dans convex/schema.ts. */
export const STATIONS = ["you", "pot", "pan", "oven", "riceCooker", "fridge"];
const MAX_MEALS = 12;
const EM_DASH = "—";

const isUnit = (n: number) => n >= 0 && n <= 1;
const isWhole = (n: number) => Number.isInteger(n) && n >= 0;
const duplicates = (values: readonly string[]) =>
  values.filter((value, i) => values.indexOf(value) !== i);

/** Les textes affichés d'une recette : non vides, sans tiret cadratin (`CLAUDE.md`). */
function textProblems(recipe: RecipeInput): string[] {
  const texts: [string, string][] = [
    ["title", recipe.title],
    ["short", recipe.short],
    ...recipe.steps.flatMap((step, i): [string, string][] => [
      [`steps[${i}].text`, step.text],
      [`steps[${i}].heat`, step.heat],
      [`steps[${i}].timerTag`, step.timerTag],
    ]),
  ];
  const required = new Set(["title", "short"]);
  return texts.flatMap(([field, text]) => [
    ...(text.includes(EM_DASH) ? [`${field} contains an em dash`] : []),
    ...((required.has(field) || /\.text$/.test(field)) && !text.trim()
      ? [`${field} is empty`]
      : []),
  ]);
}

function colorProblems(colors: RecipeInput["colors"]): string[] {
  const named = [
    ["aura", colors.aura],
    ["aura2", colors.aura2],
    ["ink", colors.ink],
  ].filter(([, color]) => !COLOR.test(color ?? ""));
  return [
    ...named.map(([field]) => `colors.${field} is not a #rrggbb color`),
    ...(colors.gradients.length ? [] : ["colors.gradients is empty"]),
    ...colors.gradients.flatMap((layer, i) => [
      ...(isUnit(layer.x) && isUnit(layer.y)
        ? []
        : [`colors.gradients[${i}] center is outside 0..1`]),
      ...(layer.stops.length >= 2
        ? []
        : [`colors.gradients[${i}] needs at least 2 stops`]),
      ...layer.stops.flatMap((stop, j) => [
        ...(COLOR.test(stop.color)
          ? []
          : [`colors.gradients[${i}].stops[${j}] has an unknown color`]),
        ...(isUnit(stop.at) && (j === 0 || stop.at >= layer.stops[j - 1]!.at)
          ? []
          : [`colors.gradients[${i}].stops[${j}] is out of order`]),
      ]),
    ]),
  ];
}

/** Les ingrédients (D-064) : des produits connus, une fois chacun, des quantités positives, au moins un principal. */
function ingredientProblems(
  recipe: RecipeInput,
  knownKeys: ReadonlySet<string>,
): string[] {
  const keys = recipe.ingredients.map((ingredient) => ingredient.catalogKey);
  return [
    ...(Number.isInteger(recipe.meals) &&
    recipe.meals >= 1 &&
    recipe.meals <= MAX_MEALS
      ? []
      : [`meals must be a whole number from 1 to ${MAX_MEALS}`]),
    ...(recipe.ingredients.some((ingredient) => ingredient.main)
      ? []
      : ["no main ingredient"]),
    ...keys
      .filter((key) => !knownKeys.has(key))
      .map((key) => `ingredient ${key} is not a known product`),
    ...duplicates(keys).map((key) => `ingredient ${key} twice`),
    ...recipe.ingredients.flatMap((ingredient) => [
      ...(ingredient.quantity === undefined || ingredient.quantity > 0
        ? []
        : [
            `ingredient ${ingredient.catalogKey} has a quantity of zero or less`,
          ]),
      ...(ingredient.unit !== undefined && ingredient.quantity === undefined
        ? [`ingredient ${ingredient.catalogKey} has a unit but no quantity`]
        : []),
    ]),
    ...recipe.steps.flatMap((step, i) =>
      step.ingredients
        .filter((key) => !keys.includes(key))
        .map((key) => `steps[${i}] uses ${key}, which is not in ingredients`),
    ),
  ];
}

function stepProblems(steps: RecipeInput["steps"]): string[] {
  if (!steps.length) return ["steps is empty"];
  return [
    ...(steps[0]!.plannedStartSec === 0 ? [] : ["steps[0] must start at 0 s"]),
    ...steps.flatMap((step, i) => [
      ...([step.timerSec, step.plannedStartSec, step.workSec].every(isWhole)
        ? []
        : [`steps[${i}] has a negative or fractional duration`]),
      ...(i > 0 && step.plannedStartSec < steps[i - 1]!.plannedStartSec
        ? [`steps[${i}] starts before steps[${i - 1}]`]
        : []),
      ...(step.timerSec > 0 === (step.timerTag.trim() !== "")
        ? []
        : [`steps[${i}] needs a timerTag exactly when it has a timer`]),
      ...(VISUALS.includes(step.visual)
        ? []
        : [`steps[${i}].visual is unknown`]),
      ...(STATIONS.includes(step.station)
        ? []
        : [`steps[${i}].station is unknown`]),
    ]),
  ];
}

/** `knownKeys` : les produits connus (Convex, ou ceux du même fichier d'import). */
export function validateRecipe(
  recipe: RecipeInput,
  knownKeys: ReadonlySet<string>,
): string[] {
  return [
    ...(KEY.test(recipe.key) ? [] : ["key must be camelCase ASCII"]),
    ...(recipe.locale === "fr" || recipe.locale === "en"
      ? []
      : ["locale must be fr or en"]),
    ...(typeof recipe.scalable === "boolean" ? [] : ["scalable is missing"]),
    ...textProblems(recipe),
    ...recipe.moments
      .filter((moment) => !MOMENTS.includes(moment))
      .map((moment) => `unknown moment ${moment}`),
    ...duplicates(recipe.moments).map((moment) => `moment ${moment} twice`),
    ...recipe.moods
      .filter((mood) => !MOODS.includes(mood))
      .map((mood) => `unknown mood ${mood}`),
    ...duplicates(recipe.moods).map((mood) => `mood ${mood} twice`),
    ...ingredientProblems(recipe, knownKeys),
    ...((recipe.variantKeys ?? []).includes(recipe.key)
      ? ["a recipe is not its own variant"]
      : []),
    ...duplicates(recipe.variantKeys ?? []).map(
      (key) => `variant ${key} twice`,
    ),
    ...colorProblems(recipe.colors),
    ...stepProblems(recipe.steps),
  ];
}

/**
 * Un fichier d'import entier : chaque recette, plus des clés uniques et des variantes présentes dans le même
 * fichier. Rend les problèmes préfixés par la clé de la recette.
 */
export function validateRecipes(
  recipes: readonly RecipeInput[],
  knownKeys: ReadonlySet<string>,
): string[] {
  const keys = recipes.map((recipe) => recipe.key);
  return [
    ...duplicates(keys).map((key) => `${key}: key used twice`),
    ...recipes.flatMap((recipe) => [
      ...validateRecipe(recipe, knownKeys).map(
        (problem) => `${recipe.key}: ${problem}`,
      ),
      ...(recipe.variantKeys ?? [])
        .filter((key) => !keys.includes(key))
        .map((key) => `${recipe.key}: variant ${key} is not in the file`),
    ]),
  ];
}
