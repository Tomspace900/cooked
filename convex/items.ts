import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { aisle, itemState, source } from "./schema";

/** Un compte, quelques dizaines d'items : la liste entière tient largement dans une lecture. */
const MAX_ITEMS = 500;

const newItem = v.object({
  clientId: v.string(),
  catalogKey: v.optional(v.string()),
  text: v.optional(v.string()),
  aisle,
  state: itemState,
  color: v.string(),
  quantity: v.number(),
  isReserve: v.boolean(),
  expiresAt: v.optional(v.number()),
  why: v.string(),
  source,
});

/** Ce qu'un geste change. `null` efface le champ (date d'échéance, enlèvement annulé par l'ombre). */
const itemPatch = v.object({
  state: v.optional(itemState),
  aisle: v.optional(aisle),
  quantity: v.optional(v.number()),
  expiresAt: v.optional(v.union(v.number(), v.null())),
  why: v.optional(v.string()),
  source: v.optional(source),
  removedAt: v.optional(v.union(v.number(), v.null())),
});

async function requireUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("signedOut");
  return userId;
}

/** Le frigo et la liste : tout ce qui n'a pas été enlevé. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const items = await ctx.db
      .query("items")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .take(MAX_ITEMS);
    return items.filter((item) => item.removedAt === undefined);
  },
});

/** Ajoute un item ; rejouer la même création (même `clientId`) ne crée pas de doublon (D-036). */
export const create = mutation({
  args: { item: newItem, updatedAt: v.number() },
  handler: async (ctx, { item, updatedAt }) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db
      .query("items")
      .withIndex("by_userId_and_clientId", (q) =>
        q.eq("userId", userId).eq("clientId", item.clientId),
      )
      .unique();
    if (existing) return null;
    await ctx.db.insert("items", { ...item, userId, updatedAt });
    return null;
  },
});

/** Applique un geste. La dernière modification gagne : un geste plus ancien rejoué tard est ignoré (D-036). */
export const update = mutation({
  args: { clientId: v.string(), patch: itemPatch, updatedAt: v.number() },
  handler: async (ctx, { clientId, patch, updatedAt }) => {
    const userId = await requireUser(ctx);
    const item = await ctx.db
      .query("items")
      .withIndex("by_userId_and_clientId", (q) =>
        q.eq("userId", userId).eq("clientId", clientId),
      )
      .unique();
    if (!item || updatedAt < item.updatedAt) return null;
    await ctx.db.patch("items", item._id, {
      ...patch,
      expiresAt: patch.expiresAt === null ? undefined : patch.expiresAt,
      removedAt: patch.removedAt === null ? undefined : patch.removedAt,
      updatedAt,
    });
    return null;
  },
});

/** Données de démo seulement là où `DEMO_SEED=1` : sur `dev`, jamais sur `prod` (D-007, D-034). */
function demoAllowed(): boolean {
  return process.env.DEMO_SEED === "1";
}

export const demoAvailable = query({
  args: {},
  handler: async () => demoAllowed(),
});

/**
 * Joue la démo pour un compte vide, avec des textes déjà écrits dans la langue du téléphone qui la joue
 * (D-033). Refusée sur un déploiement sans `DEMO_SEED`, ou si le compte a déjà des items.
 */
export const playDemo = mutation({
  args: { items: v.array(newItem) },
  handler: async (ctx, { items }) => {
    if (!demoAllowed()) throw new ConvexError("demoUnavailable");
    const userId = await requireUser(ctx);
    const any = await ctx.db
      .query("items")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (any) return null;
    const now = Date.now();
    await Promise.all(
      items.map((item) =>
        ctx.db.insert("items", { ...item, userId, updatedAt: now }),
      ),
    );
    return null;
  },
});

/** Pour rejouer la démo sur `dev` : vide les items ; l'app relancée rejoue la démo. `pnpm demo:reset`. */
export const resetDemo = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (!demoAllowed()) throw new ConvexError("demoUnavailable");
    const items = await ctx.db.query("items").take(MAX_ITEMS);
    await Promise.all(items.map((item) => ctx.db.delete("items", item._id)));
    return items.length;
  },
});
