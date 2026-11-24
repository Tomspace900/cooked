/// <reference types="node" />
/**
 * Importe des produits et des recettes dans Convex (D-052, D-054, D-063, D-064). Le fichier est un tableau JSON
 * de recettes, ou un objet `{ "products": [...], "recipes": [...] }` (format dans docs/recettes.md). Tout est
 * validé avant le moindre envoi : `validateProduct`, puis `validateRecipes` sur les produits de Convex et du
 * fichier.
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
import {
  type CatalogEntry,
  type ProductInput,
  validateProduct,
} from "@/features/fridge/logic/validateProduct";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const demoIndex = args.indexOf("--demo");
const demoLocale = demoIndex >= 0 ? args[demoIndex + 1] : undefined;
const file = args.find(
  (arg, i) => !arg.startsWith("--") && (demoIndex < 0 || i !== demoIndex + 1),
);
const target = flag("--prod") ? ["--prod"] : [];

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** `convex run` sur le déploiement visé ; la sortie JSON est rendue, l'échec arrête tout. */
function convexRun(fn: string, input: unknown, quiet = false): string {
  const run = spawnSync(
    "pnpm",
    ["exec", "convex", "run", fn, JSON.stringify(input), ...target],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  if (run.status !== 0) fail(`convex run ${fn} failed.`);
  if (!quiet) process.stdout.write(run.stdout);
  return run.stdout;
}

if (flag("--prod") && flag("--replace"))
  fail("--replace is refused on prod: prod is never reset.");
if (demoLocale !== undefined && demoLocale !== "fr" && demoLocale !== "en")
  fail("--demo takes fr or en.");
if (!file && !demoLocale)
  fail("Usage: pnpm recipes:import <file.json> [--check] [--prod] [--replace]");

const content: unknown = demoLocale
  ? demoRecipes(demoLocale)
  : JSON.parse(readFileSync(file!, "utf8"));
const { products, recipes } = Array.isArray(content)
  ? { products: [] as ProductInput[], recipes: content as RecipeInput[] }
  : (content as { products?: ProductInput[]; recipes?: RecipeInput[] });
const fileProducts = products ?? [];
const fileRecipes = recipes ?? [];

const fromConvex: CatalogEntry[] = JSON.parse(
  convexRun("products:keys", {}, true),
);
// Un produit du fichier remplace celui de Convex de même clé.
const catalog: CatalogEntry[] = [
  ...fromConvex.filter((p) => !fileProducts.some((f) => f.key === p.key)),
  ...fileProducts,
];
const knownKeys = new Set(catalog.map((p) => p.key));

// Une donnée à qui il manque un champ fait échouer la validation elle-même : Convex dira lequel.
const problems = (() => {
  try {
    return [
      ...fileProducts.flatMap((p) =>
        validateProduct(p, catalog).map(
          (problem) => `product ${p.key}: ${problem}`,
        ),
      ),
      ...validateRecipes(fileRecipes, knownKeys),
    ];
  } catch (error) {
    return [`something is missing fields (${String(error)})`];
  }
})();
if (problems.length) {
  problems.forEach((problem) => {
    console.error(`- ${problem}`);
  });
  fail(`${problems.length} problem(s), nothing imported.`);
}
console.log(
  `${fileProducts.length} product(s) and ${fileRecipes.length} recipe(s) valid.`,
);
if (flag("--check")) process.exit(0);

if (fileProducts.length)
  convexRun("products:importProducts", { products: fileProducts });
if (fileRecipes.length)
  convexRun("recipes:importRecipes", {
    recipes: fileRecipes,
    replace: flag("--replace"),
  });
