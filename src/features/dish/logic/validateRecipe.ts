import type { RecipeInput } from "@/data/recipes";
import { CATALOG } from "@/features/fridge/data/catalog";

/**
 * Validation d'une recette avant import (D-052, D-054), au-delà des types que Convex vérifie déjà : ce que
 * l'app suppose pour la dessiner et la cuisiner. Rend la liste des problèmes, en anglais pour le script
 * d'import ; une liste vide veut dire « valide ».
 */

const KEY = /^[a-z][a-zA-Z0-9]*$/;
const COLOR =
  /^#[0-9a-fA-F]{6}$|^rgba\(\d{1,3},\s*\d{1,3},\s*\d{1,3},\s*(0|1|0?\.\d+)\)$/;
const MOMENTS = ["night", "morning", "midday", "dusk", "evening"];
const MOODS = ["lazy", "light", "indulgent"];
const VISUALS = [
  "pot",
  "rice",
  "pan",
  "cooker",
  "oven",
  "board",
  "bowl",
  "plate",
];
const CATALOG_KEYS = new Set(CATALOG.map((product) => product.key));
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
    ["hook", recipe.hook],
    ...recipe.steps.flatMap((step, i): [string, string][] => [
      [`steps[${i}].text`, step.text],
      [`steps[${i}].lane`, step.lane],
      [`steps[${i}].heat`, step.heat],
      [`steps[${i}].timerTag`, step.timerTag],
      ...step.ingredients.map((text, j): [string, string] => [
        `steps[${i}].ingredients[${j}]`,
        text,
      ]),
    ]),
  ];
  const required = new Set(["title", "short", "hook"]);
  return texts.flatMap(([field, text]) => [
    ...(text.includes(EM_DASH) ? [`${field} contains an em dash`] : []),
    ...((required.has(field) || /\.(text|lane)$/.test(field)) && !text.trim()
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
    ]),
  ];
}

export function validateRecipe(recipe: RecipeInput): string[] {
  return [
    ...(KEY.test(recipe.key) ? [] : ["key must be camelCase ASCII"]),
    ...(recipe.locale === "fr" || recipe.locale === "en"
      ? []
      : ["locale must be fr or en"]),
    ...textProblems(recipe),
    ...recipe.moments
      .filter((moment) => !MOMENTS.includes(moment))
      .map((moment) => `unknown moment ${moment}`),
    ...duplicates(recipe.moments).map((moment) => `moment ${moment} twice`),
    ...recipe.moods
      .filter((mood) => !MOODS.includes(mood))
      .map((mood) => `unknown mood ${mood}`),
    ...duplicates(recipe.moods).map((mood) => `mood ${mood} twice`),
    ...(recipe.uses.length ? [] : ["uses is empty"]),
    ...recipe.uses
      .filter((key) => !CATALOG_KEYS.has(key))
      .map((key) => `uses ${key}, which is not in the catalog`),
    ...duplicates(recipe.uses).map((key) => `uses ${key} twice`),
    ...(recipe.variantKey === recipe.key ? ["variantKey is its own key"] : []),
    ...colorProblems(recipe.colors),
    ...stepProblems(recipe.steps),
  ];
}

/**
 * Un fichier d'import entier : chaque recette, plus des clés uniques et des variantes présentes dans le même
 * fichier. Rend les problèmes préfixés par la clé de la recette.
 */
export function validateRecipes(recipes: readonly RecipeInput[]): string[] {
  const keys = recipes.map((recipe) => recipe.key);
  return [
    ...duplicates(keys).map((key) => `${key}: key used twice`),
    ...recipes.flatMap((recipe) => [
      ...validateRecipe(recipe).map((problem) => `${recipe.key}: ${problem}`),
      ...(recipe.variantKey && !keys.includes(recipe.variantKey)
        ? [`${recipe.key}: variant ${recipe.variantKey} is not in the file`]
        : []),
    ]),
  ];
}
