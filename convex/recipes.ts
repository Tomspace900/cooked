import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { linkedFields } from "../src/features/dish/logic/variants";
import { internalMutation, mutation, query } from "./_generated/server";
import { demoAllowed, MAX_ROWS } from "./demo";
import { requireUser } from "./items";
import { recipeFields } from "./schema";

const recipeInput = v.object(recipeFields);

/**
 * Les recettes du compte (D-052). `null` tant que la session n'est pas confirmée : une liste vide effacerait la
 * copie gardée par le téléphone et ferait rejouer la démo.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("recipes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .take(MAX_ROWS);
  },
});

/**
 * Joue les recettes de démo pour un compte sans recette, dans la langue du téléphone qui la joue (D-053).
 * Refusée sur un déploiement sans `DEMO_SEED` ; sans effet si le compte a déjà des recettes.
 */
export const playDemo = mutation({
  args: { recipes: v.array(recipeInput) },
  handler: async (ctx, { recipes }) => {
    if (!demoAllowed()) throw new ConvexError("demoUnavailable");
    const userId = await requireUser(ctx);
    const any = await ctx.db
      .query("recipes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (any) return null;
    const now = Date.now();
    await Promise.all(
      recipes.map((recipe) =>
        ctx.db.insert("recipes", { ...recipe, userId, updatedAt: now }),
      ),
    );
    return null;
  },
});

/**
 * Importe un fichier de recettes déjà validé (`pnpm recipes:import`, D-054) pour le seul compte (D-035) :
 * chaque recette remplace celle de même clé, les autres restent. `replace` retire aussi les recettes absentes du
 * fichier ; il est refusé sur `prod`, qui n'est jamais remis à zéro.
 */
export const importRecipes = internalMutation({
  args: { recipes: v.array(recipeInput), replace: v.boolean() },
  handler: async (ctx, { recipes, replace }) => {
    if (replace && !demoAllowed()) throw new ConvexError("replaceOnProd");
    const user = await ctx.db.query("users").first();
    if (!user) throw new ConvexError("noAccount");
    const existing = await ctx.db
      .query("recipes")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .take(MAX_ROWS);
    const byKey = new Map(existing.map((recipe) => [recipe.key, recipe]));
    const keys = new Set(recipes.map((recipe) => recipe.key));
    const now = Date.now();
    const removed = replace
      ? existing.filter((recipe) => !keys.has(recipe.key))
      : [];
    await Promise.all([
      ...recipes.map((recipe) => {
        const current = byKey.get(recipe.key);
        return current
          ? ctx.db.replace("recipes", current._id, {
              ...recipe,
              userId: user._id,
              lastCookedAt: current.lastCookedAt,
              updatedAt: now,
            })
          : ctx.db.insert("recipes", {
              ...recipe,
              userId: user._id,
              updatedAt: now,
            });
      }),
      ...removed.map((recipe) => ctx.db.delete("recipes", recipe._id)),
    ]);
    return {
      added: recipes.filter((recipe) => !byKey.has(recipe.key)).length,
      replaced: recipes.filter((recipe) => byKey.has(recipe.key)).length,
      removed: removed.length,
    };
  },
});

/**
 * Passe l'ancien champ `variantKey` (une variante) à la liste `variantKeys` (D-105), pour toutes les recettes.
 * Rejouable sans risque. À lancer sur `dev`, puis sur `prod` après le build `preview` qui y amène le schéma ;
 * ensuite `variantKey` peut quitter le schéma.
 */
export const migrateVariants = internalMutation({
  args: {},
  handler: async (ctx) => {
    const recipes = await ctx.db.query("recipes").take(MAX_ROWS * 4);
    const old = recipes.filter((recipe) => recipe.variantKey !== undefined);
    await Promise.all(
      old.map((recipe) =>
        ctx.db.patch(
          "recipes",
          recipe._id,
          linkedFields(recipe, recipe.variantKey as string),
        ),
      ),
    );
    return { migrated: old.length };
  },
});
