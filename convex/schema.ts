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

/** Moments de la journée (src/design/light.ts) : ceux où une recette est servie en priorité (D-048). */
export const moment = v.union(
  v.literal("night"),
  v.literal("morning"),
  v.literal("midday"),
  v.literal("dusk"),
  v.literal("evening"),
);

/** Humeurs (D-051) : Flemme, Léger, Gourmand. */
export const mood = v.union(
  v.literal("lazy"),
  v.literal("light"),
  v.literal("indulgent"),
);

/** Ce que montre une étape du chef d'orchestre (handoff/docs/06). */
export const visual = v.union(
  v.literal("pot"),
  v.literal("rice"),
  v.literal("pan"),
  v.literal("cooker"),
  v.literal("oven"),
  v.literal("board"),
  v.literal("bowl"),
  v.literal("plate"),
);

/**
 * Une recette telle que l'importe un fichier (D-052) : tout sauf le compte et les dates. Les textes sont dans
 * la langue où la recette est écrite (`locale`, D-053) ; les ingrédients principaux ne sont nommés que par
 * leur clé du catalogue (`uses`, D-048).
 */
export const recipeFields = {
  /** Identifiant stable, en anglais (camelCase) : l'import remplace la recette de même clé. */
  key: v.string(),
  locale: v.union(v.literal("fr"), v.literal("en")),
  title: v.string(),
  short: v.string(),
  /** Accroche toujours vraie (D-055) : la raison du plat, elle, se calcule depuis le frigo. */
  hook: v.string(),
  moments: v.array(moment),
  moods: v.array(mood),
  uses: v.array(v.string()),
  /** La variante obtenue en maintenant le plat ; dans le même fichier d'import. */
  variantKey: v.optional(v.string()),
  colors: v.object({
    aura: v.string(),
    aura2: v.string(),
    ink: v.string(),
    /**
     * Le noyau : des dégradés radiaux, le premier dessiné au-dessus (comme en CSS). Centre et arrêts entre 0 et 1.
     */
    gradients: v.array(
      v.object({
        x: v.number(),
        y: v.number(),
        stops: v.array(v.object({ color: v.string(), at: v.number() })),
      }),
    ),
  }),
  steps: v.array(
    v.object({
      text: v.string(),
      /** 0 : pas de minuteur. */
      timerSec: v.number(),
      /** Nom court du minuteur (« riz »), vide sans minuteur. */
      timerTag: v.string(),
      /** Départ prévu depuis le début de la cuisine. */
      plannedStartSec: v.number(),
      /** Temps de travail actif. */
      workSec: v.number(),
      /** Le poste (« toi », « poêle », « four »), dans la langue de la recette. */
      lane: v.string(),
      visual,
      /** Le feu (« feu vif », « 190 °C »), vide si rien ne chauffe. */
      heat: v.string(),
      ingredients: v.array(v.string()),
    }),
  ),
};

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

  /** Les recettes du compte (D-052) : Convex fait foi, le téléphone en garde une copie pour le hors ligne. */
  recipes: defineTable({
    userId: v.id("users"),
    ...recipeFields,
    /** Phase 3 : la dernière fois que le plat a été cuisiné. */
    lastCookedAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_key", ["userId", "key"]),
});
