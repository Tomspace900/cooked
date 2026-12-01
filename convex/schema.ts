import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { type Infer, v } from "convex/values";

/** Rayons, dans l'ordre fixe du magasin (D-030). Mêmes clés que `AISLES` dans src/design/tokens.ts. */
export const aisle = v.union(
  v.literal("produce"),
  v.literal("dairy"),
  v.literal("meat"),
  v.literal("grocery"),
  v.literal("household"),
);

/**
 * Endroits de la maison (D-069) : où vit un produit chez toi, distinct de son rayon au magasin. Mêmes clés que
 * `PLACES` dans src/design/tokens.ts.
 */
export const place = v.union(
  v.literal("fridge"),
  v.literal("cupboard"),
  v.literal("spices"),
  v.literal("basket"),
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

const bilingual = v.object({ fr: v.string(), en: v.string() });

/** Unités d'un ingrédient (D-064) : `unit` = à la pièce (2 blancs, 1 boule). */
export const unit = v.union(
  v.literal("g"),
  v.literal("kg"),
  v.literal("ml"),
  v.literal("cl"),
  v.literal("l"),
  v.literal("unit"),
  v.literal("tbsp"),
  v.literal("tsp"),
  v.literal("clove"),
  v.literal("slice"),
  v.literal("pinch"),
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
  /** Le batteur (D-096) : un équipement qui ne va pas de soi, dit au bandeau. */
  v.literal("mixer"),
);

/**
 * Les postes de la partition (D-129, D-131) : une liste fermée, affichée par l'app dans la langue du téléphone.
 * `pot` couvre la casserole et la cocotte.
 */
export const station = v.union(
  v.literal("you"),
  v.literal("pot"),
  v.literal("pan"),
  v.literal("oven"),
  v.literal("riceCooker"),
  v.literal("fridge"),
);

/** Le rôle d'un produit dans un assemblage (D-137, D-145) : base, féculent, légume ou garniture (l'œuf). */
export const role = v.union(
  v.literal("base"),
  v.literal("starch"),
  v.literal("vegetable"),
  v.literal("topping"),
);

/**
 * Une préparation d'un produit (D-137, D-144) : une façon de le cuisiner seul (purée, sautées), écrite pour un
 * repas. Ses textes sont dans les deux langues, comme le nom du produit : un assemblage se lit dans la langue du
 * téléphone. Ses étapes ont la forme d'une étape de recette ; `plannedStartSec` part du début de la préparation.
 */
export const prep = v.object({
  /** Identifiant stable dans le produit (`mashed`), en anglais : il entre dans la clé de l'assemblage. */
  key: v.string(),
  /** Se lit seul dans le nom d'un assemblage : « Purée », « Haricots à l'eau », jamais « À l'eau » (D-163). */
  name: bilingual,
  /** La quantité du produit pour un repas. */
  quantity: v.number(),
  unit: v.optional(unit),
  /** Les humeurs qu'elle apporte à un assemblage (la purée : `indulgent`). */
  moods: v.array(mood),
  /** Ce qu'elle consomme en plus du produit (l'ail et le beurre des haricots sautés), pour un repas. */
  ingredients: v.array(
    v.object({
      catalogKey: v.string(),
      quantity: v.optional(v.number()),
      unit: v.optional(unit),
    }),
  ),
  steps: v.array(
    v.object({
      text: bilingual,
      timerSec: v.number(),
      timerTag: bilingual,
      plannedStartSec: v.number(),
      workSec: v.number(),
      station,
      visual,
      heat: bilingual,
      ingredients: v.array(v.string()),
    }),
  ),
});

/**
 * Un produit (D-063) : ce que l'agent reconnaît, ce qu'une recette utilise, ce qu'une bulle montre. Convex fait
 * foi ; l'agent complète et corrige ; le téléphone en garde une copie pour reconnaître hors ligne.
 */
export const productFields = {
  /** Identifiant stable, en anglais (camelCase) : la `catalogKey` des items et des recettes. */
  key: v.string(),
  aisle,
  /** Où il vit chez toi (D-069) : un seul endroit par produit, que l'agent corrige. Obligatoire depuis D-089. */
  place,
  /** Couleur physique du produit (une bulle, une goutte). */
  color: v.string(),
  name: bilingual,
  /** Le nom sur une bulle quand le nom complet est long. */
  short: v.optional(bilingual),
  /** Mots-clés de l'agent, cherchés dans les deux langues. */
  keywords: v.object({ fr: v.array(v.string()), en: v.array(v.string()) }),
  /** Réserve (placard, lait) : la bulle montre un niveau, pas une urgence. */
  isReserve: v.optional(v.boolean()),
  /** Toujours au placard (huile, sel, épices, D-064) : jamais compté comme manquant. */
  staple: v.optional(v.boolean()),
  /** Conservation en jours, si elle diffère de celle du rayon : elle donne l'échéance d'un item rangé (D-089). */
  shelfLifeDays: v.optional(v.number()),
  /** Ce qu'il est dans un assemblage (D-137, D-145) : absent, il ne se cuisine pas seul. */
  role: v.optional(role),
  /** Ses façons de se cuisiner seul (D-144), la première par défaut. Obligatoire avec un rôle. */
  preps: v.optional(v.array(prep)),
  /** Sur une base : les produits qui l'accompagnent, dans l'ordre de préférence (D-137, D-144, D-145). */
  pairsWith: v.optional(v.array(v.string())),
  /**
   * Un reste (D-136, D-141) : un produit créé par l'agent à la fin d'une cuisine, écarté des suggestions de la saisie
   * et du magasin ; `leftoverOf` : la recette d'où il vient, s'il y en a une. Sa préparation est son réchauffage.
   */
  leftover: v.optional(v.boolean()),
  leftoverOf: v.optional(v.string()),
};
const productObject = v.object(productFields);
export type SeedProduct = Infer<typeof productObject>;

/** Moments de la journée (src/design/light.ts) : ceux où une recette est servie en priorité (D-048). */
export const moment = v.union(
  v.literal("night"),
  v.literal("morning"),
  v.literal("midday"),
  v.literal("dusk"),
  v.literal("evening"),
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
  moments: v.array(moment),
  moods: v.array(mood),
  /** Le nombre de repas pour lequel la recette est écrite (D-064) : une quiche, c'est 2 ou 3 repas. */
  meals: v.number(),
  /** Le nombre de repas se règle (D-124) : faux pour ce qui va dans un moule (quiche, gâteau). */
  scalable: v.boolean(),
  /** Pas un plat (un dessert, un goûter) : « 4 parts » plutôt que « 4 repas » (D-096). Absent : un plat. */
  notADish: v.optional(v.boolean()),
  /**
   * Les ingrédients, chacun un produit, avec sa quantité pour `meals` repas (sans quantité : « un peu », le sel).
   * `main` : un ingrédient principal ; ce qui manque au frigo se calcule à partir d'eux (D-048).
   */
  ingredients: v.array(
    v.object({
      catalogKey: v.string(),
      quantity: v.optional(v.number()),
      unit: v.optional(unit),
      main: v.boolean(),
    }),
  ),
  /**
   * Les variantes, par clé (D-105) : maintenir le plat les montre. Un lien vaut dans les deux sens, même écrit
   * d'un seul côté (`variantKeysOf`) ; une clé qui n'existe plus est ignorée.
   */
  variantKeys: v.optional(v.array(v.string())),
  /** Une idée de l'agent (D-142) : le produit qu'elle finit ; le bandeau le dit tant qu'elle n'a pas été cuisinée. */
  ideaFor: v.optional(v.string()),
  /** Une idée autour d'un reste (D-136, D-141) : éphémère, effacée quand ce reste n'est plus chez toi. */
  forLeftover: v.optional(v.string()),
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
      /** Le poste (D-129). */
      station,
      visual,
      /** Le feu (« feu vif », « 190 °C »), vide si rien ne chauffe. */
      heat: v.string(),
      /** Les produits de la recette que cette étape utilise : elle y renvoie au lieu de recopier les quantités. */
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
    /** Texte tapé à l'agent, pour un mot absent du catalogue. */
    text: v.optional(v.string()),
    aisle,
    state: itemState,
    color: v.string(),
    /** 0..1 : taille de la bulle (frais) ou niveau (réserve). */
    quantity: v.number(),
    isReserve: v.boolean(),
    /** ms epoch, estimée au rangement avec la conservation du produit, sinon du rayon (D-031, D-089). */
    expiresAt: v.optional(v.number()),
    /** La date a été dite (« ouvert depuis hier », D-097) : un produit corrigé ne la recalcule pas. */
    expiryTold: v.optional(v.boolean()),
    /** Phrase écrite une fois, dans la langue du moment (D-033). */
    why: v.string(),
    /** Une idée a été demandée pour finir cet item (D-142) : une seule fois. */
    ideaAskedAt: v.optional(v.number()),
    /** Des restes (D-135, D-136) : les portions qui restent, et s'ils font un plat entier ou un ingrédient. */
    portions: v.optional(v.number()),
    leftoverKind: v.optional(
      v.union(v.literal("dish"), v.literal("ingredient")),
    ),
    source,
    /** Enlevé (fini, retiré) : annulable 5 s, puis purgé. */
    removedAt: v.optional(v.number()),
    /** La dernière modification gagne en cas de conflit (D-036). */
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_and_clientId", ["userId", "clientId"]),

  /** Les produits (D-063), communs à l'app : le seul compte (D-035) et l'agent les partagent. */
  products: defineTable({
    ...productFields,
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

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

  /**
   * Chaque appel au modèle (D-079) : jetons, coût, latence, réussite. Le mois en cours s'additionne avant chaque
   * appel (coupe-circuit) ; la latence relevée ici est la mesure réelle rapportée au bilan.
   */
  agentCalls: defineTable({
    userId: v.id("users"),
    at: v.number(),
    /** « 2026-11 », à l'heure de Paris. */
    month: v.string(),
    model: v.string(),
    /** Ce que l'appel préparait : la phrase (`reply`), une recette, la complétion d'un produit. */
    purpose: v.union(
      v.literal("reply"),
      v.literal("recipe"),
      v.literal("product"),
      /** La fin d'une cuisine : le stock et les restes (D-133). */
      v.literal("cooking"),
      /** Une idée de l'agent pour finir un produit, ou une variante inventée (D-142). */
      v.literal("idea"),
    ),
    /** Les types d'actions rendus (« finished,toBuy »), vide si l'appel a échoué. */
    intent: v.string(),
    inputTokens: v.number(),
    cachedTokens: v.number(),
    audioTokens: v.number(),
    outputTokens: v.number(),
    thoughtTokens: v.number(),
    costEur: v.number(),
    latencyMs: v.number(),
    ok: v.boolean(),
    /** Pourquoi la réponse a été refusée : schéma, règle métier, troncature, fournisseur. */
    error: v.optional(v.string()),
  }).index("by_month", ["month"]),

  /**
   * Le journal des actions de l'agent (D-082) : l'état d'avant de chaque document touché par une phrase, pour que
   * la goutte de retour défasse toute la phrase, y compris un item purgé, un produit ou une recette supprimés.
   */
  agentActions: defineTable({
    userId: v.id("users"),
    at: v.number(),
    /** Le document tel qu'il était avant la phrase (`null` : il n'existait pas), repéré par sa clé. */
    changes: v.array(
      v.object({
        table: v.union(
          v.literal("items"),
          v.literal("products"),
          v.literal("recipes"),
        ),
        key: v.string(),
        before: v.union(v.any(), v.null()),
      }),
    ),
    /** Les suppressions qui attendent leur goutte de confirmation, dans l'ordre (D-081). */
    pending: v.array(
      v.object({
        kind: v.union(v.literal("product"), v.literal("recipe")),
        key: v.string(),
      }),
    ),
    undone: v.boolean(),
    /**
     * L'identifiant de la demande, créé sur le téléphone : la même demande reçue deux fois n'écrit qu'une fois
     * (un tiramisu corrigé deux fois revenait aux boudoirs).
     */
    requestId: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_requestId", ["requestId"]),
});
