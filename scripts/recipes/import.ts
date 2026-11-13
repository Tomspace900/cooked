/// <reference types="node" />
/**
 * Importe un fichier de recettes dans Convex (D-052, D-054) : un tableau JSON au format de `recipeFields`
 * (convex/schema.ts, détaillé dans docs/recettes.md), validé par `validateRecipes` avant tout envoi.
 *
 *   pnpm recipes:import recettes.json --check     # valide seulement, n'envoie rien
 *   pnpm recipes:import recettes.json             # dev : ajoute ou remplace par clé
 *   pnpm recipes:import recettes.json --replace   # dev : retire aussi les recettes absentes du fichier
 *   pnpm recipes:import recettes.json --prod      # prod : ajoute ou remplace par clé, jamais de remise à zéro
 *   pnpm recipes:import --demo en --check         # les 14 recettes de démo (en ou fr), pour essayer
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { RecipeInput } from "@/data/recipes";
import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { validateRecipes } from "@/features/dish/logic/validateRecipe";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const demoIndex = args.indexOf("--demo");
const demoLocale = demoIndex >= 0 ? args[demoIndex + 1] : undefined;
const file = args.find(
  (arg, i) => !arg.startsWith("--") && (demoIndex < 0 || i !== demoIndex + 1),
);

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (flag("--prod") && flag("--replace"))
  fail("--replace is refused on prod: prod is never reset.");
if (demoLocale !== undefined && demoLocale !== "fr" && demoLocale !== "en")
  fail("--demo takes fr or en.");
if (!file && !demoLocale)
  fail("Usage: pnpm recipes:import <file.json> [--check] [--prod] [--replace]");

const recipes: RecipeInput[] = demoLocale
  ? demoRecipes(demoLocale)
  : JSON.parse(readFileSync(file!, "utf8"));
if (!Array.isArray(recipes))
  fail("The file must hold a JSON array of recipes.");

// Une recette à qui il manque un champ fait échouer la validation elle-même : Convex dira lequel.
const problems = (() => {
  try {
    return validateRecipes(recipes);
  } catch (error) {
    return [`a recipe is missing fields (${String(error)})`];
  }
})();
if (problems.length) {
  problems.forEach((problem) => {
    console.error(`- ${problem}`);
  });
  fail(`${problems.length} problem(s), nothing imported.`);
}
console.log(`${recipes.length} recipe(s) valid.`);
if (flag("--check")) process.exit(0);

const run = spawnSync(
  "pnpm",
  [
    "exec",
    "convex",
    "run",
    "recipes:importRecipes",
    JSON.stringify({ recipes, replace: flag("--replace") }),
    ...(flag("--prod") ? ["--prod"] : []),
  ],
  { stdio: "inherit" },
);
process.exit(run.status ?? 1);
