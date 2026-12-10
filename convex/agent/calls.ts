import { v } from "convex/values";
import { variantKeysOf } from "../../src/features/dish/logic/variants";
import { expiryOf, isOpened } from "../../src/features/fridge/logic/rows";
import { internalMutation, internalQuery } from "../_generated/server";
import { MAX_ROWS } from "../demo";
import { costEur, monthOf } from "./cost";

/** Un mois d'appels tient largement dans une lecture (15 demandes par jour, D-077). */
const MAX_CALLS_PER_MONTH = 5000;

/** La dépense du mois en cours, en euros (D-079). */
export const spentThisMonth = internalQuery({
  args: { at: v.number() },
  handler: async (ctx, { at }) => {
    const calls = await ctx.db
      .query("agentCalls")
      .withIndex("by_month", (q) => q.eq("month", monthOf(at)))
      .take(MAX_CALLS_PER_MONTH);
    return calls.reduce((sum, call) => sum + call.costEur, 0);
  },
});

/** Note un appel au modèle : jetons, coût calculé ici, latence, réussite. */
export const record = internalMutation({
  args: {
    userId: v.id("users"),
    model: v.string(),
    purpose: v.union(
      v.literal("reply"),
      v.literal("recipe"),
      v.literal("product"),
      v.literal("cooking"),
      v.literal("idea"),
    ),
    intent: v.string(),
    usage: v.object({
      inputTokens: v.number(),
      cachedTokens: v.number(),
      audioTokens: v.number(),
      outputTokens: v.number(),
      thoughtTokens: v.number(),
    }),
    latencyMs: v.number(),
    error: v.union(v.string(), v.null()),
  },
  handler: async (ctx, { usage, error, ...call }) => {
    const at = Date.now();
    await ctx.db.insert("agentCalls", {
      ...call,
      ...usage,
      at,
      month: monthOf(at),
      costEur: costEur(usage),
      ok: error === null,
      ...(error === null ? {} : { error: error.slice(0, 500) }),
    });
    return null;
  },
});

/** Ce que l'agent sait au moment de l'appel : produits, recettes et items vivants du compte (D-078). */
export const context = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const products = await ctx.db.query("products").take(MAX_ROWS * 4);
    const recipes = await ctx.db
      .query("recipes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .take(MAX_ROWS);
    const rows = await ctx.db
      .query("items")
      .withIndex("by_userId_and_catalogKey", (q) => q.eq("userId", userId))
      .take(MAX_ROWS);
    const productOf = (key: string) => products.find((p) => p.key === key);
    return {
      products: products.map((p) => ({
        key: p.key,
        name: p.name,
        keywords: p.keywords,
        aisle: p.aisle,
        place: p.place,
        staple: p.staple,
        shelfLifeDays: p.shelfLifeDays,
        openedShelfLifeDays: p.openedShelfLifeDays,
        openedPlace: p.openedPlace,
        role: p.role,
        preps: p.preps?.map((prep) => prep.name.en),
        pairsWith: p.pairsWith,
      })),
      recipes: recipes.map((r) => ({
        key: r.key,
        title: r.title,
        oven: r.steps.some((step) => step.visual === "oven"),
        dessert: r.notADish === true,
        ingredients: r.ingredients.map(
          (i) => `${i.catalogKey}${i.main ? "*" : ""}`,
        ),
        variants: variantKeysOf(r, recipes),
      })),
      // Une ligne par produit (D-164) : sa bulle chez toi, et sa bulle sur la liste.
      items: rows.flatMap((row) => [
        ...(row.home
          ? [
              {
                product: row.catalogKey,
                state: "have" as const,
                expiresAt:
                  expiryOf(row.home, productOf(row.catalogKey)) ?? null,
                opened: isOpened(row.home, productOf(row.catalogKey)),
                portions: row.home.portions ?? null,
              },
            ]
          : []),
        ...(row.list
          ? [
              {
                product: row.catalogKey,
                state: row.list.state,
                expiresAt: null,
                opened: false,
                portions: null,
              },
            ]
          : []),
      ]),
    };
  },
});
