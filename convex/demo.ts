import { ConvexError, v } from "convex/values";
import { internalMutation, query } from "./_generated/server";

/** Un compte, quelques dizaines d'items et une centaine de recettes : tout tient dans une lecture. */
export const MAX_ROWS = 500;

/** Données de démo seulement là où `DEMO_SEED=1` : sur `dev`, jamais sur `prod` (D-007, D-034). */
export function demoAllowed(): boolean {
  return process.env.DEMO_SEED === "1";
}

/** La démo se joue-t-elle sur ce déploiement ? Le téléphone la joue dans sa langue (D-033, D-053). */
export const available = query({
  args: {},
  handler: async () => demoAllowed(),
});

/**
 * Pour rejouer la démo sur `dev` : vide les items, leur historique, les cuisines (D-168, D-170) et les recettes ; l'app relancée rejoue les deux dans la langue
 * du téléphone. `pnpm demo:reset`. Avec `itemsOnly` (`pnpm demo:reset '{"itemsOnly":true}'`), les recettes
 * restent : seuls les items de la démo sont rejoués. Refusé sur `prod`.
 */
export const reset = internalMutation({
  args: { itemsOnly: v.optional(v.boolean()) },
  handler: async (ctx, { itemsOnly }) => {
    if (!demoAllowed()) throw new ConvexError("demoUnavailable");
    const items = await ctx.db.query("items").take(MAX_ROWS);
    const history = await ctx.db.query("itemHistory").take(MAX_ROWS);
    const cooks = await ctx.db.query("cooks").take(MAX_ROWS);
    const recipes = itemsOnly
      ? []
      : await ctx.db.query("recipes").take(MAX_ROWS);
    await Promise.all([
      ...items.map((item) => ctx.db.delete("items", item._id)),
      ...history.map((trace) => ctx.db.delete("itemHistory", trace._id)),
      ...cooks.map((cook) => ctx.db.delete("cooks", cook._id)),
      ...recipes.map((recipe) => ctx.db.delete("recipes", recipe._id)),
    ]);
    return { items: items.length, recipes: recipes.length };
  },
});
