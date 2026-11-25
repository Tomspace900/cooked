import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { demoAllowed, MAX_ROWS } from "./demo";
import { dropEphemeral } from "./ephemeral";
import { productForText } from "./products";
import { aisle, itemState, source } from "./schema";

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
  /** Des restes mangés (D-135) : les portions qui restent. */
  portions: v.optional(v.number()),
});

export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("signedOut");
  return userId;
}

/**
 * Le frigo et la liste : tout ce qui n'a pas été enlevé. `null` tant que la session n'est pas confirmée : une liste
 * vide effacerait la copie gardée par le téléphone.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const items = await ctx.db
      .query("items")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .take(MAX_ROWS);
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
    // Un mot inconnu du téléphone devient un produit, que l'agent complétera (D-063).
    const catalogKey =
      item.catalogKey ??
      (item.text ? await productForText(ctx, item.text) : undefined);
    await ctx.db.insert("items", { ...item, catalogKey, userId, updatedAt });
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
    // Un champ absent du geste reste tel quel : `undefined` passé à `patch` l'effacerait (jeter perdait l'échéance).
    const { expiresAt, removedAt, ...rest } = patch;
    await ctx.db.patch("items", item._id, {
      ...rest,
      ...(expiresAt === undefined ? {} : { expiresAt: expiresAt ?? undefined }),
      ...(removedAt === undefined ? {} : { removedAt: removedAt ?? undefined }),
      updatedAt,
    });
    // Un reste fini ou jeté : les idées autour de lui s'effacent (D-136).
    if (removedAt !== undefined || patch.state !== undefined)
      await dropEphemeral(ctx, userId);
    return null;
  },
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

/**
 * Demander une idée pour finir un item (D-142) : une seule fois par item, même si deux rendus ou deux téléphones
 * la demandent. Rend vrai si cette demande est la première.
 */
export const claimIdea = mutation({
  args: { clientId: v.string() },
  handler: async (ctx, { clientId }) => {
    const userId = await requireUser(ctx);
    const item = await ctx.db
      .query("items")
      .withIndex("by_userId_and_clientId", (q) =>
        q.eq("userId", userId).eq("clientId", clientId),
      )
      .unique();
    if (!item || item.ideaAskedAt !== undefined) return false;
    await ctx.db.patch("items", item._id, { ideaAskedAt: Date.now() });
    return true;
  },
});
