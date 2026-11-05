import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** Rayons, dans l'ordre fixe du magasin (D-030). Mêmes clés que `AISLES` dans src/design/tokens.ts. */
export const aisle = v.union(
  v.literal("produce"),
  v.literal("dairy"),
  v.literal("meat"),
  v.literal("grocery"),
  v.literal("household"),
);

/** have = je l'ai · buy = à prendre · taken = dans le panier. */
export const itemState = v.union(
  v.literal("have"),
  v.literal("buy"),
  v.literal("taken"),
);

/** D'où le copilote sait ce qu'il dit (glossaire). */
export const source = v.union(
  v.literal("shopping"),
  v.literal("told"),
  v.literal("photo"),
  v.literal("estimated"),
  v.literal("recipe"),
  v.literal("habit"),
);

export default defineSchema({
  ...authTables,

  /**
   * Frigo, placard et liste de courses dans une seule table : une bulle change d'état, pas de table
   * (handoff/docs/06). Le catalogue est dans l'app (D-032) : un produit connu ne stocke que sa clé et
   * s'affiche dans la langue du téléphone ; un mot inconnu garde le texte tapé.
   */
  items: defineTable({
    userId: v.id("users"),
    /** Identifiant créé sur le téléphone : un geste rejoué après une coupure ne crée pas de doublon (D-036). */
    clientId: v.string(),
    catalogKey: v.optional(v.string()),
    /** Texte tapé au souffle, pour un mot absent du catalogue. */
    text: v.optional(v.string()),
    aisle,
    state: itemState,
    color: v.string(),
    /** 0..1 : taille de la bulle (frais) ou niveau (réserve). */
    quantity: v.number(),
    isReserve: v.boolean(),
    /** ms epoch, estimée au rangement avec la durée du rayon (D-031) ; l'IA la corrigera en Phase 4. */
    expiresAt: v.optional(v.number()),
    /** Phrase écrite une fois, dans la langue du moment (D-033). */
    why: v.string(),
    source,
    /** Enlevé (fini, retiré) : annulable 5 s, puis purgé. */
    removedAt: v.optional(v.number()),
    /** La dernière modification gagne en cas de conflit (D-036). */
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_clientId", ["userId", "clientId"]),
});
