import {
  applyIntent,
  type Intent,
  type Row,
  type Trace,
} from "../src/features/fridge/logic/rows";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { MAX_ROWS } from "./demo";
import { dropEphemeral } from "./ephemeral";

/**
 * Lire et écrire les lignes d'items (D-164) : partagé par les mutations du téléphone (`items.ts`) et les outils de
 * l'agent. Sans import d'authentification, pour que les tests Jest des outils le chargent.
 */

/** Toutes les lignes du compte : `items` ne garde que le vivant (D-168). */
export async function rowsOf(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
): Promise<Doc<"items">[]> {
  return await ctx.db
    .query("items")
    .withIndex("by_userId_and_catalogKey", (q) => q.eq("userId", userId))
    .take(MAX_ROWS);
}

/** La ligne d'un produit, s'il en a une. */
export async function rowOf(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  catalogKey: string,
): Promise<Doc<"items"> | null> {
  return await ctx.db
    .query("items")
    .withIndex("by_userId_and_catalogKey", (q) =>
      q.eq("userId", userId).eq("catalogKey", catalogKey),
    )
    .first();
}

/** La ligne sans les champs de Convex, telle que les fonctions pures la lisent. */
export function rowFromDoc(doc: Doc<"items">): Row {
  return {
    catalogKey: doc.catalogKey,
    ...(doc.home ? { home: doc.home } : {}),
    ...(doc.list ? { list: doc.list } : {}),
  };
}

/** La trace d'une sortie, repérée par produit et par heure (D-168). */
export async function traceAt(
  ctx: MutationCtx,
  userId: Id<"users">,
  catalogKey: string,
  endedAt: number,
): Promise<Doc<"itemHistory"> | null> {
  return await ctx.db
    .query("itemHistory")
    .withIndex("by_userId_and_catalogKey_and_endedAt", (q) =>
      q
        .eq("userId", userId)
        .eq("catalogKey", catalogKey)
        .eq("endedAt", endedAt),
    )
    .first();
}

/** Ce qu'une écriture a changé, pour le journal de l'agent (D-082) : la ligne d'avant, la trace créée ou retirée. */
export type RowChange = {
  before: Row | null;
  /** La trace créée par cette écriture. */
  traced?: Trace;
  /** La trace retirée (l'ombre), telle qu'elle était. */
  untraced?: Trace;
};

/**
 * Applique une écriture à la ligne d'un produit (D-164) et l'enregistre : la ligne, la trace d'une sortie (D-168),
 * le retrait de la trace par l'ombre. Les idées autour d'un reste qui n'est plus chez toi s'effacent (D-136).
 */
export async function writeRow(
  ctx: MutationCtx,
  userId: Id<"users">,
  catalogKey: string,
  write: Intent,
  at: number,
): Promise<RowChange> {
  const doc = await rowOf(ctx, userId, catalogKey);
  const product = await ctx.db
    .query("products")
    .withIndex("by_key", (q) => q.eq("key", catalogKey))
    .unique();
  const last = await ctx.db
    .query("itemHistory")
    .withIndex("by_userId_and_catalogKey_and_endedAt", (q) =>
      q.eq("userId", userId).eq("catalogKey", catalogKey),
    )
    .order("desc")
    .first();
  const before = doc ? rowFromDoc(doc) : null;
  const applied = applyIntent(catalogKey, before ?? undefined, write, at, {
    product: product ?? undefined,
    lastEndedAt: last?.endedAt,
  });
  if (!applied.row) {
    if (doc) await ctx.db.delete("items", doc._id);
  } else if (doc) {
    await ctx.db.replace("items", doc._id, { userId, ...applied.row });
  } else {
    await ctx.db.insert("items", { userId, ...applied.row });
  }
  if (applied.trace)
    await ctx.db.insert("itemHistory", { userId, ...applied.trace });
  let untraced: Trace | undefined;
  if (applied.untrace !== undefined) {
    const trace = await traceAt(ctx, userId, catalogKey, applied.untrace);
    if (trace) {
      const { _id, _creationTime, userId: _u, ...rest } = trace;
      untraced = rest;
      await ctx.db.delete("itemHistory", _id);
    }
  }
  if (before?.home && !applied.row?.home) await dropEphemeral(ctx, userId);
  return {
    before,
    ...(applied.trace ? { traced: applied.trace } : {}),
    ...(untraced ? { untraced } : {}),
  };
}
