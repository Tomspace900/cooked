import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { demoAllowed } from "./demo";
import { rowFromDoc, rowOf, rowsOf, writeRow } from "./itemRows";
import { productForText } from "./products";
import { ending, home, listPart, why } from "./schema";

/** Ce qu'un paquet apporte chez toi (D-165). */
const arrival = v.object({
  why,
  expiresAt: v.optional(v.number()),
  expiryTold: v.optional(v.boolean()),
  quantity: v.optional(v.number()),
  portions: v.optional(v.number()),
  leftoverKind: v.optional(v.union(v.literal("dish"), v.literal("ingredient"))),
});

/** Ce qu'une écriture veut faire d'une ligne (D-164) : même forme que `Intent` (src/features/fridge/logic/rows.ts). */
export const intent = v.union(
  v.object({ kind: v.literal("list"), why }),
  v.object({ kind: v.literal("take") }),
  v.object({ kind: v.literal("untake") }),
  v.object({ kind: v.literal("unlist") }),
  v.object({ kind: v.literal("stow"), arrival }),
  v.object({ kind: v.literal("have"), arrival }),
  v.object({
    kind: v.literal("end"),
    ending,
    relist: v.optional(why),
  }),
  v.object({
    kind: v.literal("restore"),
    home: v.optional(home),
    list: v.optional(listPart),
    endedAt: v.optional(v.number()),
  }),
  v.object({ kind: v.literal("setLevel"), quantity: v.number() }),
  v.object({ kind: v.literal("setPortions"), portions: v.number() }),
  v.object({
    kind: v.literal("setExpiry"),
    expiresAt: v.optional(v.number()),
    told: v.boolean(),
  }),
  v.object({ kind: v.literal("open"), openedAt: v.number() }),
);

export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("signedOut");
  return userId;
}

/**
 * Chez toi et la liste. `null` tant que la session n'est pas confirmée : une liste vide effacerait la copie gardée
 * par le téléphone.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return (await rowsOf(ctx, userId)).map(rowFromDoc);
  },
});

/**
 * Une écriture du téléphone (D-036, D-164) : elle vise un produit (sa clé, ou le mot tapé hors ligne, reconnu ou
 * créé ici, D-166) et dit une intention. Rejouée, elle n'écrit qu'une fois : une écriture plus ancienne que sa partie
 * est ignorée. Rend la clé du produit, pour que le téléphone relie le mot tapé à sa ligne.
 */
export const write = mutation({
  args: {
    catalogKey: v.optional(v.string()),
    text: v.optional(v.string()),
    intent,
    at: v.number(),
  },
  handler: async (ctx, { catalogKey, text, intent: write, at }) => {
    const userId = await requireUser(ctx);
    const key =
      catalogKey ?? (text ? await productForText(ctx, text) : undefined);
    if (!key) throw new ConvexError("noProduct");
    await writeRow(ctx, userId, key, write, at);
    return key;
  },
});

/** Une ligne de la démo, déjà prête (D-034, D-167). */
const demoRow = v.object({
  catalogKey: v.string(),
  home: v.optional(home),
  list: v.optional(listPart),
});

/**
 * Joue la démo pour un compte vide : des lignes et des pourquoi structurés, que le téléphone écrit dans sa langue
 * (D-167). Refusée sur un déploiement sans `DEMO_SEED`, ou si le compte a déjà des items.
 */
export const playDemo = mutation({
  args: { rows: v.array(demoRow) },
  handler: async (ctx, { rows }) => {
    if (!demoAllowed()) throw new ConvexError("demoUnavailable");
    const userId = await requireUser(ctx);
    const any = await ctx.db
      .query("items")
      .withIndex("by_userId_and_catalogKey", (q) => q.eq("userId", userId))
      .first();
    if (any) return null;
    await Promise.all(
      rows.map((row) => ctx.db.insert("items", { ...row, userId })),
    );
    return null;
  },
});

/**
 * Demander une idée pour finir un produit chez toi (D-142) : une fois par séjour, même si deux rendus ou deux
 * téléphones la demandent. Rend vrai si cette demande est la première.
 */
export const claimIdea = mutation({
  args: { catalogKey: v.string() },
  handler: async (ctx, { catalogKey }) => {
    const userId = await requireUser(ctx);
    const doc = await rowOf(ctx, userId, catalogKey);
    if (!doc?.home || doc.home.ideaAskedAt !== undefined) return false;
    await ctx.db.patch("items", doc._id, {
      home: { ...doc.home, ideaAskedAt: Date.now() },
    });
    return true;
  },
});
