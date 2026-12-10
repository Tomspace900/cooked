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

/** D'où le copilote sait qu'un produit est là, ou pourquoi il est sur la liste (D-167). */
export const whySource = v.union(
  v.literal("shopping"),
  v.literal("told"),
  v.literal("added"),
  v.literal("rebuy"),
  v.literal("recipe"),
  v.literal("cooked"),
  v.literal("finished"),
);

/** Le pourquoi (D-167) : le téléphone en fait la phrase, dans sa langue et à son heure (`whyText`). */
export const why = v.object({
  source: whySource,
  at: v.number(),
  /** Source `recipe` : la clé de la recette, ou d'un assemblage (`assembly:<base>+…`). */
  recipe: v.optional(v.string()),
});

export const leftoverKind = v.union(v.literal("dish"), v.literal("ingredient"));

/** Chez toi (D-164) : la bulle de l'écran Chez toi. Même forme que `Home` (src/features/fridge/logic/rows.ts). */
export const home = v.object({
  /** 0..1 : taille (frais) ou niveau (réserve, `products.isReserve`). */
  quantity: v.number(),
  /** ms epoch : l'échéance fermée, la plus proche des paquets fusionnés (D-165). */
  expiresAt: v.optional(v.number()),
  /** La date a été dite (D-097) : elle prime sur tout calcul. */
  expiryTold: v.optional(v.boolean()),
  /** Ouvert (D-179) : l'échéance devient min(échéance, openedAt + openedShelfLifeDays), calculée par l'app. */
  openedAt: v.optional(v.number()),
  /** Entré chez toi : le début de sa trace (D-168). */
  since: v.number(),
  why,
  /** Un reste (D-135, D-136) : ses portions, et s'il fait un plat entier ou un ingrédient. */
  portions: v.optional(v.number()),
  leftoverKind: v.optional(leftoverKind),
  /** Une idée a été demandée pour le finir (D-142) : une fois par séjour chez toi. */
  ideaAskedAt: v.optional(v.number()),
  /** La dernière écriture gagne, partie par partie (D-036, D-164). */
  updatedAt: v.number(),
});

/** Sur la liste (D-164) : la bulle du magasin. */
export const listPart = v.object({
  state: v.union(v.literal("buy"), v.literal("taken")),
  why,
  updatedAt: v.number(),
});

/** Comment un produit sort de chez toi (D-169). */
export const ending = v.union(
  v.literal("finished"),
  v.literal("cooked"),
  v.literal("thrown"),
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
  /** Conservation en jours, fermé, si elle diffère de celle du rayon : elle donne l'échéance d'un item rangé (D-089). */
  shelfLifeDays: v.optional(v.number()),
  /** Jours une fois ouvert (lait 10, crème 5, jambon 3) ; absent : ouvrir ne change rien (pâtes, œufs) (D-179). */
  openedShelfLifeDays: v.optional(v.number()),
  /** Où il va une fois ouvert (lait UHT : placard → frigo) ; absent : il reste à `place` (D-179). */
  openedPlace: v.optional(place),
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
   * Une ligne par produit et par compte (D-164) : ce qu'il y a chez toi et ce qui est sur la liste. Elle vit tant que
   * `home` ou `list` existe ; rayon, couleur et réserve se lisent sur le produit (D-166). Convex n'impose pas
   * l'unicité de `catalogKey` : seules les écritures de `items.ts` et des outils de l'agent créent une ligne.
   */
  items: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    home: v.optional(home),
    list: v.optional(listPart),
  }).index("by_userId_and_catalogKey", ["userId", "catalogKey"]),

  /** Un séjour chez toi, de l'entrée à la sortie (D-168, D-169) : pour la mémoire des goûts, plus tard. */
  itemHistory: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    since: v.number(),
    endedAt: v.number(),
    ending,
    /** Comment il était arrivé. */
    why,
    /** Ce qu'il en restait en partant (0..1). */
    quantity: v.number(),
    portions: v.optional(v.number()),
    openedAt: v.optional(v.number()),
  })
    .index("by_userId_and_endedAt", ["userId", "endedAt"])
    .index("by_userId_and_catalogKey_and_endedAt", [
      "userId",
      "catalogKey",
      "endedAt",
    ]),

  /** Une cuisine terminée (D-170), assemblages compris. */
  cooks: defineTable({
    userId: v.id("users"),
    /** Clé de la recette, ou `assembly:<base>+…` (D-137). */
    dish: v.string(),
    at: v.number(),
    meals: v.number(),
    /** Portions gardées en restes (0 : aucune). */
    leftovers: v.number(),
  }).index("by_userId_and_at", ["userId", "at"]),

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
   * la goutte de retour défasse toute la phrase, traces et cuisines comprises (D-168, D-170), un produit ou une recette supprimés.
   */
  agentActions: defineTable({
    userId: v.id("users"),
    at: v.number(),
    /** Le document tel qu'il était avant la phrase (`null` : il n'existait pas), repéré par sa clé. */
    changes: v.array(
      v.object({
        table: v.union(
          v.literal("items"),
          v.literal("itemHistory"),
          v.literal("cooks"),
          v.literal("products"),
          v.literal("recipes"),
        ),
        /** `items` : la `catalogKey` ; `itemHistory` : `<catalogKey>@<endedAt>` ; `cooks` : `<dish>@<at>`. */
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
