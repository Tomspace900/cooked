# Phase 5 — Bilan de la session de décision

Session de décision du 2026-12-01. Cadrage de l'orchestrateur : pas de photo de ticket ; la phase porte la remise à plat du schéma et les retours d'usage de prod ; une ligne par produit, un « pourquoi » structuré, l'historique gardé ; le stock de prod est ressaisi par Thomas, sans script de migration.

Bilan validé par Thomas le 2026-12-01. Consigné par l'orchestrateur : P5-1 à P5-9 sont D-164 à D-172, et l'ordre avec la Phase 4 (« Passage sur prod », étape 0) est D-173.

## Ce que montre `dev` (2026-12-01)

- 120 items, dont 67 enlevés : **aucune purge n'existe**, `removedAt` reste pour toujours (le commentaire « annulable 5 s, puis purgé » du schéma est faux).
- `items.list`, `itemsOf` (outils de l'agent) et `dropEphemeral` lisent `.take(MAX_ROWS)` (500) **puis** filtrent les enlevés : passé 500 lignes, des items vivants disparaîtraient sans bruit.
- Des doublons vivants de deux sortes :
  - **chez toi et sur la liste à la fois** : ail `buy + have`, pâtes `buy + have + have`, lait `taken + have + have`. C'est le geste « racheter » (maintenir une bulle chez toi) : la bulle reste chez toi, une autre part au magasin ;
  - **deux paquets chez toi** : pommes, beurre, farine, bananes, patate douce (`have + have`), nés de D-071 (retaper un produit déjà là).
- Le « pourquoi » est une phrase figée dans la langue du moment : « Coché au magasin le 22/11 », « Pour butter chicken », « Cuisiné le 30/11 »… Le modèle n'en écrit aucun : toutes viennent de `translate()` (app ou outils de l'agent). Côté Convex, `shortDate` formate à l'heure de Paris ; côté téléphone, à l'heure locale.

## Décisions

### P5-1 — Une ligne par produit, en deux parties : chez toi et sur la liste (modifie D-071, handoff/docs/06)

- Contexte : le cadrage demande « une ligne par produit, qui passe de à prendre à panier puis chez toi, sans doublons ». Mais `dev` montre qu'un produit est souvent chez toi **et** sur la liste : c'est le geste « racheter » (maintenir une bulle chez toi), qui garde la bulle et en envoie une au magasin.
- Options : une ligne en deux parties indépendantes (`home`, `list`) · un seul état `buy → taken → have` (racheter ce qu'il te reste deviendrait impossible).
- Décision (Thomas) : **deux parties**. Une ligne par produit et par compte, repérée par sa `catalogKey`. Elle vit tant que l'une des deux parties existe :
  - à prendre puis dans le panier : `list.state` passe de `buy` à `taken` ;
  - rangé : `list` disparaît, `home` se remplit (ou se fusionne, P5-2) ;
  - racheter : `list` apparaît, `home` reste ;
  - fini ou jeté : `home` disparaît et devient une trace (P5-5, P5-6). Une réserve finie repart vide vers la liste (D-028) : `home` devient une trace, `list` apparaît.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `clientId` n'identifie plus la ligne, seulement une écriture de la file hors ligne (rejeu sans doublon, D-036). Une écriture vise un produit, pas un item ;
  - la dernière modification gagne **partie par partie** (`home.updatedAt`, `list.updatedAt`) : une coche au magasin rejouée tard ne perd pas contre un changement chez toi plus récent ;
  - une création devient un « upsert » par produit : un mot tapé hors ligne, reconnu à la synchronisation comme un produit déjà là, rejoint sa ligne au lieu d'en créer une ;
  - une bulle a pour clé `<catalogKey>:home` ou `<catalogKey>:list` ; l'alias de rachat `-reN` du champ disparaît ;
  - retaper un produit déjà chez toi ne crée plus de deuxième bulle (D-071) : c'est un deuxième paquet (P5-2) ;
  - les restes gardent leur ligne : un produit par reste (D-136), `portions` et `leftoverKind` dans `home`.

### P5-2 — Un deuxième paquet se fond dans la bulle et garde la date la plus proche (modifie D-071)

- Contexte : sur `dev`, pommes, beurre, farine et bananes ont deux bulles chez toi. Avec une ligne par produit, il faut une règle quand on en rachète ou qu'on le redit à l'agent.
- Options : fusion, date la plus proche gardée · le paquet neuf remplace l'ancien · une liste de paquets dans la ligne, « fini » enlève le plus ancien.
- Décision (Thomas) : **fusion, date la plus proche**. La bulle redevient pleine (`quantity: 1`), garde l'échéance la plus proche : l'orange ne se cache jamais. Quand les vieux sont finis, Thomas le dit à l'agent, qui corrige la date (`setExpiry`).
- Conséquences (recommandations de la session, à corriger si besoin) : un reste du même produit (le même plat recuisiné) suit la même règle, ses portions s'additionnent ; `home.since` garde la date d'entrée du premier paquet ; une date dite (`expiryTold`) garde la priorité sur une date calculée tant qu'elle est la plus proche.

### P5-3 — Rayon, couleur et réserve se lisent sur le produit (précise D-063 ; étend D-162 au magasin)

- Contexte : chaque item recopie `aisle`, `color` et `isReserve` de son produit ; au magasin, changer de rayon ne touche que l'item.
- Options : lus sur le produit seul · gardés sur l'item.
- Décision (Thomas) : **lus sur le produit**. La ligne ne garde que `catalogKey`.
- Conséquences :
  - au magasin, déposer une bulle sur un autre rayon change le rayon du **produit** (`products.setAisle`, comme `products.setPlace` chez toi, D-162) ;
  - `text` disparaît des lignes de Convex : `items.create` reconnaît ou crée le produit (`productForText`) avant d'écrire. Sur le téléphone, une écriture en attente garde le texte tapé, et la bulle a la couleur et le rayon d'un mot inconnu jusqu'à la synchronisation ;
  - le rayon d'un mot inconnu, complété par l'agent, change aussi sa bulle sans réouverture, comme l'endroit (D-162).

### P5-4 — Le « pourquoi » est une source, une date et une recette ; la phrase s'écrit à l'affichage (modifie D-033)

- Contexte : D-033 écrivait une phrase une fois, dans la langue du moment. Aucune n'est écrite par le modèle : toutes viennent de `translate()`, dans l'app ou dans les outils de l'agent. Les dates sont formatées à l'heure de Paris côté Convex, à l'heure locale côté téléphone.
- Options (texte libre) : rien en texte libre · garder en plus la phrase dite à l'agent (`said`).
- Décision (Thomas) : **rien en texte libre**. Le pourquoi est `{ source, at, recipe? }` ; le téléphone en fait la phrase dans sa langue, à son heure.
- Sources :
  - `shopping` : « Coché au magasin le 22/11 » ;
  - `told` : « Tu me l'as dit le 01/12 », dit ou écrit à l'agent ;
  - `added` : « Ajouté à la main le 01/12 », une goutte de suggestion ajoutée en local (D-111) ;
  - `rebuy` : « Tu as voulu le racheter » ;
  - `recipe` : « Pour butter chicken ». Le titre est lu dans la recette, dans sa langue (D-053). Une recette disparue (idée éphémère d'un reste, D-136) donne « Pour une recette ». Un assemblage prend son nom composé (D-163) ;
  - `cooked` : « Cuisiné le 30/11 », un reste ;
  - `finished` : « Fini le 18/11 », une réserve repartie vers la liste.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `estimated`, `habit` et `photo` disparaissent : seule la démo s'en servait, et la photo de ticket est abandonnée ;
  - chaque partie de la ligne a son propre pourquoi : `home.why` dit comment il est arrivé, `list.why` pourquoi il est sur la liste. Une réserve finie ne perd plus son « coché au magasin » ;
  - la démo (`demoItems.ts`, `demoSeed.ts`, `playDemo`) écrit des pourquoi structurés, sans texte traduit ;
  - D-041 tient : aucune mention « estimé » ;
  - les phrases restent dans `locales/fr.ts` et `en.ts` (`why.*`), lues par une seule fonction pure `whyText(why, locale, recipes)`, testée en Jest.

### P5-5 — L'historique : une table à part, une trace par séjour chez toi

- Contexte : les lignes enlevées ne sont jamais purgées (67 sur 120 sur `dev`), et `items.list`, `itemsOf` et `dropEphemeral` lisent 500 lignes au plus, **puis** filtrent : l'historique dans la même table finirait par cacher du stock vivant.
- Options : table à part · ligne archivée dans `items`.
- Décision (Thomas) : **table à part**, `itemHistory`. Quand `home` disparaît, une trace naît : produit, entrée chez toi (`since`), sortie (`endedAt`), comment il est sorti (P5-6), son pourquoi d'arrivée, ce qu'il en restait (`quantity`, `portions`). `items` ne garde que le vivant.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `removedAt` disparaît ;
  - **l'ombre de 5 s** (jeter) : le geste écrit la sortie (ligne modifiée, trace créée) ; toucher l'ombre remet la partie `home` telle qu'elle était et retire la trace de cette sortie, repérée par produit et `endedAt`. Une seule mutation, rejouable ;
  - **la goutte de retour de 10 s** (D-082) : `agentActions.changes.table` gagne `itemHistory` ; défaire retire les traces créées par la phrase et remet les lignes ;
  - on construit seulement ce qui servira à la mémoire des goûts, pas la mémoire elle-même (reportée, avec son interview) ;
  - rien ne lit `itemHistory` dans l'app pour l'instant ; l'agent ne le reçoit pas dans son contexte.

### P5-6 — Comment un produit sort : fini, cuisiné, jeté ; la liste ne laisse pas de trace

- Décision (Thomas, recommandations) :
  - `finished` : fini, par le geste vers l'agent ou dit à l'agent, et un reste mangé ;
  - `cooked` : consommé par une cuisine (D-125), fini ou baissé jusqu'à zéro ;
  - `thrown` : jeté chez toi, une fois l'ombre passée. Une erreur se rattrape avec l'ombre ou la goutte de retour, qui retirent la trace ;
  - **seule la vie chez toi laisse une trace.** Un produit enlevé de la liste sans être acheté (jeté au magasin, « retire le lait de la liste ») n'en laisse pas. Un achat se lit déjà dans la trace (source `shopping`, date d'entrée).
- Conséquences (recommandations de la session, à corriger si besoin) : une réserve baissée par une cuisine sans être finie ne laisse pas de trace : seule la sortie en laisse une. Deux paquets fusionnés (P5-2) font une seule trace, du premier à la sortie.

### P5-7 — Une trace par cuisine terminée : la table `cooks`

- Contexte : une cuisine terminée ne note que `recipes.lastCookedAt` ; un assemblage, qui n'a pas de document (D-140), ne garde rien.
- Options : une table `cooks` · s'en tenir à l'historique des produits.
- Décision (Thomas) : **une table `cooks`**. Une ligne par cuisine terminée (écran de fin, D-133) : le plat (clé de recette ou `assembly:<base>+…`), la date, les repas cuisinés, les portions gardées en restes. Écrite dans la même mutation que le stock (`finishWrite`), défaite par la goutte de retour.
- Conséquences (recommandations de la session, à corriger si besoin) : `lastCookedAt` reste tel quel (le deck le lit) ; rien ne lit `cooks` pour l'instant ; réchauffer un reste n'est pas une cuisine : manger un reste laisse une trace de produit (`finished`), pas de `cooks`.

### P5-8 — Les produits des restes restent au catalogue

- Options : gardés · supprimés quand le reste sort.
- Décision (Thomas) : **gardés**. Ils sont déjà écartés des suggestions (`leftover`), l'historique y renvoie par sa clé (nom, couleur), et le même plat recuisiné retrouve son produit (`storeLeftover`). Seules les idées éphémères autour d'un reste s'effacent (D-136), inchangé.
- Conséquence : `products` ne change pas de forme, `recipes` non plus. Le seul changement côté `products` est `setAisle` (P5-3).

### P5-9 — Pas de maquette

- Décision (Thomas) : **pas de maquette**. Ce qui se voit : une seule bulle par produit chez toi (deux paquets fusionnés), une bulle rachetée qui reste chez toi en plus de celle du magasin (comme aujourd'hui), le pourquoi qui suit la langue du téléphone. Les gestes, les bulles et les phrases ne changent pas ; vérification sur le Pixel avec la checklist de la phase.

### Retours d'usage de prod

- Thomas n'en a pas encore (2026-12-01). Ils arriveront au fil de l'eau, ici ou dans la session de la Phase 4.

## Schéma retenu

Les choix de Thomas sont dans P5-1 à P5-9. Le détail technique est une recommandation de la session, à corriger si besoin : `ideaAskedAt` dans `home`, la dernière écriture gagnante par partie, les écritures par intention, les clés de bulle, la priorité d'une date dite dans une fusion.

```ts
/** Le pourquoi (P5-4, modifie D-033) : le téléphone en fait la phrase, dans sa langue et à son heure. */
export const why = v.object({
  source: v.union(
    v.literal("shopping"),
    v.literal("told"),
    v.literal("added"),
    v.literal("rebuy"),
    v.literal("recipe"),
    v.literal("cooked"),
    v.literal("finished"),
  ),
  at: v.number(),
  /** Source `recipe` : la clé de la recette, ou d'un assemblage (`assembly:<base>+…`). */
  recipe: v.optional(v.string()),
});

/** Chez toi (P5-1) : la bulle de l'écran Chez toi. */
const home = v.object({
  /** 0..1 : taille (frais) ou niveau (réserve, `products.isReserve`). */
  quantity: v.number(),
  /** ms epoch : la plus proche des paquets fusionnés (P5-2). */
  expiresAt: v.optional(v.number()),
  /** La date a été dite (D-097). */
  expiryTold: v.optional(v.boolean()),
  /** Entré chez toi : le début de sa trace (P5-5). */
  since: v.number(),
  why,
  /** Un reste (D-135, D-136) : ses portions, et s'il fait un plat entier ou un ingrédient. */
  portions: v.optional(v.number()),
  leftoverKind: v.optional(v.union(v.literal("dish"), v.literal("ingredient"))),
  /** Une idée a été demandée pour le finir (D-142) : une fois par séjour chez toi. */
  ideaAskedAt: v.optional(v.number()),
  /** La dernière écriture gagne, partie par partie (D-036). */
  updatedAt: v.number(),
});

/** Sur la liste (P5-1) : la bulle du magasin. */
const list = v.object({
  state: v.union(v.literal("buy"), v.literal("taken")),
  why,
  updatedAt: v.number(),
});

export default defineSchema({
  // …authTables, products, recipes, agentCalls inchangés

  /** Une ligne par produit et par compte (P5-1) : elle vit tant que `home` ou `list` existe. */
  items: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    home: v.optional(home),
    list: v.optional(list),
  }).index("by_userId_and_catalogKey", ["userId", "catalogKey"]),

  /** Un séjour chez toi, de l'entrée à la sortie (P5-5, P5-6) : pour la mémoire des goûts, plus tard. */
  itemHistory: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    since: v.number(),
    endedAt: v.number(),
    ending: v.union(
      v.literal("finished"),
      v.literal("cooked"),
      v.literal("thrown"),
    ),
    /** Comment il était arrivé. */
    why,
    /** Ce qu'il en restait en partant (0..1). */
    quantity: v.number(),
    portions: v.optional(v.number()),
  }).index("by_userId_and_endedAt", ["userId", "endedAt"]),

  /** Une cuisine terminée (P5-7), assemblages compris. */
  cooks: defineTable({
    userId: v.id("users"),
    /** Clé de la recette, ou `assembly:<base>+…` (D-137). */
    dish: v.string(),
    at: v.number(),
    meals: v.number(),
    /** Portions gardées en restes (0 : aucune). */
    leftovers: v.number(),
  }).index("by_userId_and_at", ["userId", "at"]),

  agentActions: defineTable({
    // … inchangé, sauf :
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
  }),
});
```

Disparaissent de `items` : `clientId`, `text`, `aisle`, `color`, `isReserve`, `state`, `source`, `why` (texte), `removedAt`, `updatedAt` (au niveau de la ligne), l'index `by_userId_and_clientId`. La source (`source`) n'existe plus que dans `why`.

Les écritures du téléphone (file hors ligne, D-036) visent un produit et disent une intention, chacune avec son identifiant (`id`, rejeu sans doublon) et l'heure du geste :

| Écriture                  | Ce qu'elle fait                                                                                                                                                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list`                    | `list = buy` (ajout à la liste, racheter) ; crée la ligne si besoin                                                                                                                                                                                                                     |
| `take` / `untake`         | `list.state` passe à `taken` ou revient à `buy`                                                                                                                                                                                                                                         |
| `unlist`                  | `list` disparaît, sans trace (P5-6)                                                                                                                                                                                                                                                     |
| `stow`                    | rangé : `list` disparaît, `home` naît ou fusionne (P5-2)                                                                                                                                                                                                                                |
| `have`                    | dit ou ajouté chez toi : `home` naît ou fusionne, la liste aussi est quittée (D-069)                                                                                                                                                                                                    |
| `end`                     | `home` disparaît, trace `finished` ou `thrown` ; une réserve finie repart vers la liste (D-028)                                                                                                                                                                                         |
| `restore`                 | l'ombre : remet la ligne exactement comme avant le geste (`home` **et** `list`) et retire la trace de cette sortie, s'il y en a une. Une réserve vidée perd la `list` que le geste avait créée ; un achat défait remet la `list` et le `home` d'avant la fusion (date, taille, `since`) |
| `setLevel`, `setPortions` | taille, niveau, portions d'un reste mangé (une portion à zéro : `end` `finished`)                                                                                                                                                                                                       |

Un mot tapé hors ligne voyage avec son texte (`text`) à la place de la clé ; `items` le reconnaît ou crée le produit (`productForText`, D-063) avant d'écrire. La règle de fraîcheur vaut partie par partie : une écriture sur `home` plus ancienne que `home.updatedAt` ou que la dernière sortie du produit (`itemHistory.endedAt`) est ignorée ; une écriture sur `list` ne se compare qu'à `list.updatedAt` (une coche faite hors ligne avant une sortie chez toi reste valable).

## Fichiers touchés

Convex :
- `convex/schema.ts` : P5-1 à P5-7 ;
- `convex/items.ts` : `list` (ne lit que le vivant, plus de filtre), les écritures par intention, `playDemo`, `claimIdea` (sur `home`) ;
- `convex/products.ts` : `setAisle` (P5-3) ; `productForText` ; `renameKey` : si la clé d'arrivée a déjà une ligne, les deux se fusionnent par la règle de P5-2 (Convex n'impose pas l'unicité, et `.unique()` lèverait une erreur sur deux lignes) ; les traces et les `cooks` changent de clé aussi ;
- `convex/ephemeral.ts` : « plus chez toi » = pas de `home` ;
- `convex/agent/plan.ts` : `itemWritesFor`, `applyWrites`, `reexpire`, `undoStep` sur la nouvelle forme, traces comprises ;
- `convex/agent/tools.ts` : `writeItems`, `journal`, `touchedItems`, `undoAction`, `confirmDeletion` (un produit supprimé : sa ligne sort sans trace), `listIngredients` (pourquoi `recipe`), `storeLeftover` (fusion, P5-2), `finishWrite` (`setLevel`, traces `cooked`, ligne `cooks`), `finishContext` ;
- `convex/agent/calls.ts` (contexte du modèle : chez toi et sur la liste), `convex/agent/prompt.ts` si les mots changent, `convex/agent/recipe.ts` ;
- `convex/demo.ts` : `reset` vide aussi `itemHistory` et `cooks` ;
- `convex/agent/__tests__/plan.test.ts`.

Téléphone :
- `src/data/items.ts`, `itemsStore.ts`, `outbox.ts`, `localStore.ts` : type `Item`, écritures par intention, dernière écriture gagnante par partie, **clés MMKV versionnées** (le cache et la file de l'ancienne forme sont abandonnés au premier lancement) ;
- `src/data/agent.ts` (items touchés par l'agent) ;
- `src/engine/useField.ts`, `src/engine/physics/field.ts` : clé de bulle `<catalogKey>:home|list`, fin de l'alias `-reN` ;
- `src/features/fridge/` : `FridgeScreen.tsx` (ombre), `logic/fieldItems.ts` (`toFieldItem`, `writesFor`, `toldAtHome`), `logic/matcher.ts` (`listedItemOf` devient une lecture de `list`), `logic/places.ts`, `logic/agentEntry.ts`, `fieldA11y.ts`, `fieldMessages.ts`, `data/demoItems.ts`, `logic/demoSeed.ts` ;
- `src/features/dish/` : `DishScreen.tsx` (reste mangé), `useIdeas.ts`, `logic/ideas.ts`, `logic/assembly.ts`, `logic/deck.ts`, `dishMessages.ts`, `dishA11y.ts`, `dishScene.ts` ;
- `src/features/cook/CookScreen.tsx` ;
- une fonction pure `whyText` (P5-4) ; `src/i18n/locales/fr.ts`, `en.ts` (`why.added`, `why.recipeGone`, retrait des phrases de la démo devenues inutiles) ;
- `src/ui/BenchPanel.tsx` ;
- les tests Jest de ces dossiers (`outbox`, `fieldItems`, `matcher`, `places`, `fieldMessages`, `dishMessages`, `deck`, `assemblyDeck`, `field`, fixtures).

Documentation (orchestrateur) : `docs/decisions.md`, `docs/glossary.md` (`home`, `list`, `itemHistory`, `cooks`, `why` structuré, `ending` ; les lignes « états » et « sources » changent), et **`CLAUDE.md`** : la phrase « Exception : une recette garde la langue où elle est écrite (D-053), comme le « pourquoi » d'une bulle (D-033) » devient fausse avec P5-4 (seul le titre d'une recette, cité dans un pourquoi, garde sa langue).

## Passage sur prod

Le schéma neuf refuse les items de l'ancienne forme : Convex valide les documents existants au déploiement. Les `items` de prod doivent donc être vidés **avant** le déploiement, sans script de migration (cadrage). `agentActions` aussi : ses `before` sont des items de l'ancienne forme, qu'une goutte de retour réinsérerait. Chaque écriture sur prod se fait avec le oui explicite de Thomas au moment où elle a lieu ; une correction de données reste une commande qu'il lance lui-même, sauf accord (D-160).

0. **Ordre avec la Phase 4** : la session de la Phase 4 partage ce dossier, `dev` et `main`. Dès que le schéma neuf est sur `main`, tout build `preview`, même un correctif de la Phase 4, le déploierait sur prod, qui le refuserait tant que ses items ont l'ancienne forme. Décision (Thomas, 2026-12-01) : **la réalisation de la Phase 5 commence après la clôture de la Phase 4.**
1. **La réalisation est finie et vérifiée sur `dev`** et sur le Pixel (release locale de Cooked dev), étapes 1 à 4 ci-dessous.
2. **Thomas note son stock s'il le veut** (une capture de Chez toi et du magasin) et vérifie que rien n'attend sur le téléphone (réseau présent, dernier geste passé).
3. **Sauvegarde** : `convex export --prod` hors du dépôt, comme le 30/11 (lecture seule).
4. **Thomas arrête d'utiliser Cooked** jusqu'à l'étape 7 : l'ancienne app écrirait des items de l'ancienne forme.
5. **Oui de Thomas, puis vider `items` et `agentActions` de prod**, par la méthode déjà employée (bilan de la Phase 2) : une commande que Thomas lance lui-même, `pnpm exec convex import --prod --table items --replace <fichier vide>.jsonl`, puis la même pour `agentActions`. Le compte, `products`, `recipes` et `agentCalls` restent. Une idée éphémère autour d'un reste (D-136) s'efface à la première écriture d'item suivante.
6. **Oui de Thomas pour le build EAS `preview`** (quota, D-160) : il déploie Convex prod d'abord (D-060). Si le déploiement refuse le schéma (un item réécrit entre-temps), on revient à l'étape 5.
7. **Installer le build** : au premier lancement, l'app abandonne le cache et la file de l'ancienne forme (clés versionnées).
8. **Thomas ressaisit son stock** ; un reste fait maison se redit à l'agent (D-161).

## Étapes de réalisation

1. **Schéma et Convex.** `schema.ts`, `items.ts` (écritures par intention), `products.setAisle`, `ephemeral.ts`, `demo.ts` ; la démo rejouée sur `dev` avec des pourquoi structurés. Fonctions pures de la ligne (`stow`, `have`, `end`, `restore`, fusion P5-2) testées en Jest.
   - Critères : `tsc`, Biome et Jest passent ; `convex dev` accepte le schéma après `demo:reset` ; une ligne par produit au plus, vérifié par un test ; fusion de deux paquets : date la plus proche, `since` du premier, portions additionnées ; `restore` remet la ligne entière (une réserve vidée puis restaurée n'est plus sur la liste ; un achat fusionné puis restauré retrouve sa `list` et son ancien `home`).
2. **Agent.** `plan.ts`, `tools.ts`, `calls.ts`, `finish.ts` si besoin : actions sur la nouvelle forme, traces, `cooks`, journal et goutte de retour.
   - Critères : `plan.test.ts` couvre fini (trace `finished`), réserve finie (trace et liste), cuisine (traces `cooked`, ligne `cooks`), reste fait maison fusionné ; défaire une phrase retire ses traces et sa ligne `cooks`, et remet les lignes ; « retire le lait de la liste » ne laisse pas de trace.
3. **Téléphone.** Couche `src/data/` (file par intention, clés MMKV versionnées), champ (clés de bulle), écrans frigo, magasin, chez toi, plat, cuisine ; `whyText` ; TalkBack.
   - Critères : tests Jest de `outbox` (rejeu sans doublon, dernière écriture par partie, écriture plus ancienne qu'une sortie ignorée), `whyText` (fr et en, recette disparue, assemblage), `fieldA11y` (chaque geste a son action, chaque libellé existe en fr et en, D-059).
4. **Vérification sur le Pixel** (Cooked dev, release locale), checklist :
   - racheter garde la bulle chez toi et en met une au magasin ; ranger fusionne : une bulle, date la plus proche ;
   - retaper un produit déjà chez toi ne crée plus de deuxième bulle ;
   - jeter puis toucher l'ombre : la bulle revient, pas de trace (lu sur `dev`) ; fini, jeté, cuisiné : une trace avec la bonne sortie ;
   - la goutte de retour défait une phrase de l'agent, traces comprises ;
   - au magasin en mode avion : cocher, ranger, un mot inconnu ; puis synchronisation sans doublon ;
   - changer la langue du téléphone change le pourquoi ;
   - déposer une bulle sur un autre rayon au magasin change le rayon du produit ;
   - fin de cuisine : stock, restes, une ligne `cooks` ;
   - chauffe du frigo (D-040), comme à chaque phase.
5. **Passage sur prod**, dans l'ordre ci-dessus, chaque écriture avec le oui de Thomas.

## Reste ouvert

- Les retours d'usage de prod, à venir.
- Une mise à jour de l'agent pour qu'il **lise** `itemHistory` ou `cooks` : non, pas avant la phase de la mémoire des goûts (avec son interview).
- Dette « Le champ est construit une fois : un item ajouté ailleurs n'apparaît qu'à la réouverture » : non touchée, sauf si la clé de bulle par produit la règle d'elle-même.
- `setAisle` au magasin touche la dette « Ordre des rayons appris » sans la trancher : le rayon d'un produit change, l'ordre des rayons non.
