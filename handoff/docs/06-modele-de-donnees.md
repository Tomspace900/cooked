# 06 — Modèle de données (Convex)

Il n'y a qu'un utilisateur, mais tout est rattaché à `userId` : c'est gratuit, et cela garde la porte ouverte à un foyer plus tard. Les données de démo correspondantes sont dans `data/seed.json`.

```ts
// convex/schema.ts — proposition
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

const aisle = v.union(v.literal('legumes'), v.literal('cremerie'), v.literal('viande'), v.literal('epicerie'), v.literal('maison'));
const source = v.union(v.literal('courses'), v.literal('dit'), v.literal('photo'), v.literal('estime'), v.literal('recette'), v.literal('habitude'));

export default defineSchema({
  /** Ce que le copilote sait des goûts. Un document = une bulle de l'écran mémoire. */
  tastes: defineTable({
    userId: v.id('users'),
    key: v.string(),                       // 'tomates', 'lapin', 'rice-cooker'
    label: v.string(),
    kind: v.union(v.literal('love'), v.literal('nuance'), v.literal('ban'), v.literal('gear')),
    rule: v.string(),                      // phrase murmurée : « Tomates : cuites seulement. »
    weight: v.optional(v.number()),        // 0..1 pour les amours (taille de la bulle)
    source,                                // d'où il le sait
    learnedFrom: v.optional(v.string()),   // texte d'origine (« ok pour les carottes si bien cuites »)
    forgottenAt: v.optional(v.number())    // oubli réversible (ombre d'annulation)
  }).index('by_user', ['userId']),

  /**
   * Frigo, placard et liste de courses dans UNE table : une bulle change d'état, elle ne change pas de table.
   * have = je l'ai · buy = à prendre · taken = dans le panier (avant rangement)
   */
  items: defineTable({
    userId: v.id('users'),
    label: v.string(),                     // « Blancs de poulet »
    short: v.string(),                     // « Poulet » (texte de la bulle)
    aisle,
    state: v.union(v.literal('have'), v.literal('buy'), v.literal('taken')),
    color: v.string(),                     // couleur du produit
    quantity: v.optional(v.number()),      // 0..1 : taille de la bulle (frais) ou niveau (réserve)
    isReserve: v.boolean(),                // placard, lait… : on montre un niveau, pas une urgence
    expiresAt: v.optional(v.number()),     // ms epoch ; « à finir » si ≤ 2 jours (frais uniquement)
    why: v.string(),                       // « coché au magasin le 31/10 », « pour ta quiche », « tu me l'as dit »
    source,
    forRecipeId: v.optional(v.id('recipes')),
    buffer: v.optional(v.boolean()),       // réserve « semaine floue » (aucune distinction visuelle, expliquée au maintien)
    removedAt: v.optional(v.number()),     // jeté (annulable 5 s, puis purge)
    updatedAt: v.number()
  }).index('by_user_state', ['userId', 'state']),

  /** Catalogue de correspondance pour l'ajout au clavier (mots-clés → rayon, couleur). Seed : data/seed.json › catalog. */
  catalog: defineTable({
    label: v.string(), short: v.optional(v.string()), aisle, keywords: v.array(v.string()), color: v.string()
  }).searchIndex('search_label', { searchField: 'label' }),

  /** Recettes structurées pour le chef d'orchestre. Générées par l'IA ou issues du seed. */
  recipes: defineTable({
    userId: v.id('users'),
    title: v.string(), short: v.string(), hook: v.string(), rest: v.string(),
    uses: v.array(v.string()),             // clés d'items consommés
    missing: v.array(v.string()),
    variantOf: v.optional(v.id('recipes')),
    colors: v.object({ aura: v.string(), aura2: v.string(), ink: v.string(), bg: v.string() }),
    steps: v.array(v.object({
      text: v.string(),
      timerSec: v.number(),                // 0 = pas de minuteur
      timerTag: v.string(),                // « riz », « laque »
      plannedStartSec: v.number(),         // départ prévu depuis T0
      workSec: v.number(),                 // temps de travail actif
      lane: v.string(),                    // poste : 'toi' | 'rice cooker' | 'poêle' | 'four' | 'casserole'…
      visual: v.union(v.literal('pot'), v.literal('rice'), v.literal('pan'), v.literal('cooker'), v.literal('oven'), v.literal('board'), v.literal('bowl'), v.literal('plate')),
      heat: v.string(),
      ingredients: v.array(v.string())
    })),
    lastCookedAt: v.optional(v.number()),
    banned: v.optional(v.boolean())
  }).index('by_user', ['userId']),

  /** La proposition du moment (deck de 1 à 3 plats + humeurs). Régénérée par moment, ou à la demande. */
  suggestions: defineTable({
    userId: v.id('users'),
    moment: v.union(v.literal('nuit'), v.literal('matin'), v.literal('midi'), v.literal('finjour'), v.literal('soir')),
    date: v.string(),                      // 'YYYY-MM-DD'
    recipeIds: v.array(v.id('recipes')),
    whisper: v.string(),
    dismissed: v.array(v.id('recipes'))
  }).index('by_user_date', ['userId', 'date']),

  /** Séance de cuisine : permet de reprendre si l'app est tuée. Les alertes de fin sont des notifications locales. */
  cookSessions: defineTable({
    userId: v.id('users'),
    recipeId: v.id('recipes'),
    t0: v.number(),                        // ms epoch du début
    currentStep: v.number(),
    timers: v.array(v.object({ step: v.number(), start: v.number(), end: v.number(), done: v.boolean(), notificationId: v.optional(v.string()) })), // id de notification locale expo-notifications
    enteredAt: v.array(v.object({ step: v.number(), at: v.number() })),  // étapes sans minuteur : moment réel d'entrée
    status: v.union(v.literal('cooking'), v.literal('after'), v.literal('done'))
  }).index('by_user_status', ['userId', 'status']),

  /** Retour après repas → apprentissage. */
  feedback: defineTable({
    userId: v.id('users'), recipeId: v.id('recipes'),
    reaction: v.union(v.literal('encore'), v.literal('bof'), v.literal('jamais')),
    reason: v.optional(v.union(v.literal('sec'), v.literal('long'), v.literal('sauce'), v.literal('envie'))),
    leftovers: v.number(),                 // portions mises au frigo (0..2) → crée un item 'have'
    at: v.number()
  }).index('by_recipe', ['recipeId']),

  /** Journal des phrases dites ou écrites au souffle et de leur interprétation (débogage + apprentissage). */
  utterances: defineTable({
    userId: v.id('users'), text: v.string(), screen: v.string(),
    intent: v.optional(v.any()), at: v.number()
  })
});
```

## Règles métier

- **Urgence** : `state = 'have'`, `!isReserve` et `expiresAt − now ≤ 2 jours` donnent la lueur orange, la date sous le nom et une mention dans le bandeau.
- **Réserve presque vide** : `isReserve` et `quantity < 0,25`, sans item `buy` du même `short`, donnent « Presque plus de soja. » dans le bandeau.
- **Rangement** : en revenant sur la page frigo, chaque item `taken` d'un rayon alimentaire passe à `have`, avec `quantity = 1` et `expiresAt` = maintenant + durée par défaut du rayon (viande 3 j, crèmerie 7 j, légumes 6 j, épicerie 300 j). Un item `taken` du rayon `maison` est supprimé. *À affiner : durées par produit (catalogue), et éventuellement « fin des courses » explicite (docs/09).*
- **Doublons** : on n'ajoute pas un `buy` dont le `short` normalisé (sans accents, minuscules, œ → oe) existe déjà en `buy`/`taken`.
- **Restes** : `feedback.leftovers > 0` crée un item `have` « Restes de {plat} », qui expire à J+2 et sera proposé le lendemain midi.
- **Variantes** : une recette `variantOf` s'obtient en maintenant le plat. Pas de variante : le plat frémit et le bandeau le dit.
