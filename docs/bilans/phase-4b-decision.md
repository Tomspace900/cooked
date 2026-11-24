# Bilan de la session de décision — Phase 4B (les assemblages)

Session du 2026-11-24 avec Thomas, à sa demande : les repas qui ne sont pas vraiment des recettes (« steak pâtes, cordon bleu pâtes, riz poulet, poisson pané purée : tu associes juste 2 ingrédients »). Au fil des réponses, la session a aussi tranché les **idées de l'agent** : une recette inventée pour finir un produit, et la variante inventée quand on maintient un plat.

Les décisions sont écrites dans `docs/decisions.md` (**D-137 à D-143**), qui fait foi. Cette session a commité ce bilan et `docs/decisions.md`. Elle n'a touché ni la roadmap, ni `CLAUDE.md`, ni le glossaire, ni le code. Il n'y a pas de maquette (D-143).

Sources lues :
- `CLAUDE.md`, la roadmap (ligne 4B) et le glossaire ;
- D-048 à D-051, D-062 à D-064, D-083, D-085, D-096, D-104 à D-107, D-121 à D-136 ;
- `docs/bilans/phase-4-decision.md` et `docs/bilans/phase-4-maquettes.md` ;
- le code : `convex/schema.ts`, `deck.ts`, `variants.ts`, `dishMessages.ts` (le toucher d'une goutte), `DishScreen.tsx` (le maintien), `convex/agent/schemas.ts` et `prompt.ts` ;
- en lecture seule sur `dev` : les recettes, les produits, les items chez toi, et le coût des appels (`agentCalls`).

## Résumé des décisions

| Réf.  | Sujet                      | Décision (Thomas)                                                                                                                                                                                                                                                                                                                                                |
| ----- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-137 | Le modèle                  | Pas de recette enregistrée : chaque produit a une **préparation** (étapes, poste, minuteur, quantité par repas) et un **rôle** (base, féculent, légume). L'app compose **une base et un ou deux accompagnements**. L'agent écrit les **accords** de chaque base, une fois. `steakGreenBeans` devient un assemblage. Un assemblage est « une recette de flemme ». |
| D-138 | Au plat                    | Il se montre comme un plat. **Maintenir le noyau** = l'assemblage suivant de la même base. **Jeter la goutte d'un accompagnement** l'enlève (ombre 5 s) ; la base frémit. **Une humeur cherche d'abord dans la famille du noyau**, recettes comprises. Pas de geste pour changer un seul accompagnement : à la voix.                                             |
| D-139 | Au deck                    | **Un assemblage par produit à finir**, base ou accompagnement (une base manquante en goutte pâle s'il le faut), **et un autour d'une base présente** même si rien n'urge. À rang égal, une recette passe devant.                                                                                                                                                 |
| D-140 | En cuisine                 | Les préparations sont **entrelacées par l'app** pour que tout soit prêt en même temps. Aucun appel. Une correction en cuisine corrige la préparation du produit.                                                                                                                                                                                                 |
| D-141 | Les restes (modifie D-136) | **Les deux** : un reste au rôle simple entre dans un assemblage ; sinon, une recette éphémère. Un reste « plat entier » est un assemblage d'un seul composant. Le réchauffage est la préparation du produit du reste.                                                                                                                                            |
| D-142 | Les idées de l'agent       | **En fond**, quand un produit est à finir et qu'aucune recette ne peut le finir : **une idée**, avec au plus 1 ou 2 petits ingrédients à acheter, **toujours gardée** (sauf si elle nomme un reste). **Maintenir invente une variante** sur tout plat, quand il n'y en a pas ou au bout du cycle. Lève les réserves de D-083 et D-105.                           |
| D-143 | Le planning                | **Fondu dans la Phase 4**, une seule release. **Pas de maquette.**                                                                                                                                                                                                                                                                                               |

## Ce que montrent les données de `dev` (lecture seule, 2026-11-24)

- **23 recettes** (le butter chicken s'est ajouté aux 22 de la Phase 4). Une seule est un assemblage : `steakGreenBeans` (steak 6 min, haricots 7 + 10 min, beurre). `chickenFriedRice` et `riceChickenLeeks` mélangent ou enchaînent : ce sont des recettes.
- **91 produits.** Des bases sans aucune recette : `cordonBleu`, `salmon`, `ham`. Des accompagnements possibles : `potatoes`, `greenBeans`, `zucchini`, `mushrooms`, `leeks`, `carrots`. **Pas de produit « poisson pané »**.
- `pasta`, `rice`, `lentils` sont des placards (`staple`) : jamais manquants. D'où le risque d'inonder le deck (D-139).
- **Coût des appels** (moyennes sur `dev`) : une recette écrite, 0,023 € et 9,7 s (p90 12 s, 18 appels) ; une réponse, 0,0125 € et 3 s (p90 5,3 s, 166 appels).
- `scalable` et `station` n'existent pas encore : l'étape 0 de la Phase 4 n'a pas commencé. Les champs de la 4B s'y ajoutent sans surcoût.

## Recommandations techniques (non soumises à Thomas, à corriger si besoin)

### Le produit (D-137)

Champs optionnels ajoutés à `productFields` (noms à confirmer en réalisation) :
- `role` : `base` | `starch` | `vegetable` ;
- `prep` : la préparation, une à trois étapes au format d'une étape de recette (`text`, `timerSec`, `timerTag`, `workSec`, `station` de D-129, `visual`, `heat`), plus `quantity` et `unit` **pour un repas** ;
- `pairsWith` : sur une base, les clés de ses accompagnements, dans l'ordre de préférence ;
- `moods` : sur un accompagnement, les humeurs qu'il apporte (courgettes : `light` ; purée : `indulgent`).

`validateProduct` vérifie : une préparation pour tout produit qui a un rôle, des postes de la liste fermée, des accords qui nomment des produits existants et qui ont un rôle d'accompagnement. L'agent écrit et corrige ces champs par `updateProduct` et par la complétion d'un produit (`productDraftSchema`, D-086). Le contexte de l'agent montre le rôle et les accords de chaque produit (la partie stable, en cache, D-078).

### L'assemblage, une fonction pure (D-137, D-140)

Un module `assembly.ts` dans `src/features/dish/logic/`, sans React ni Convex :
- **composer** : une base et au plus un féculent et un légume, pris dans ses accords. Le résultat a la forme d'une `Recipe` :
  - la clé `assembly:<base>+<accompagnements triés>` ;
  - le titre fait des noms courts, dans la langue de l'app (« Poisson pané, riz », « Poisson pané, courgettes et riz ») ;
  - les couleurs : l'aura de la base, le noyau en dégradés des composants ;
  - les ingrédients : les quantités par repas, tous principaux ;
  - `meals: 1`, `scalable: true`, `moods` : `lazy` plus ceux des accompagnements ;
- **la famille d'une base** : toutes ses combinaisons, rangées par le classement (ce qui est à finir d'abord, puis ce qui est là, puis les placards, puis ce qui manque) ;
- **le choix par défaut** : la base et le féculent le plus faisable, plus un légume seulement s'il est à finir. L'humeur Léger choisit la combinaison de la famille qui porte `light`, donc avec un légume ;
- **les étapes** (D-140) : chaque composant garde l'ordre de sa préparation ; le plus long commence à 0, les autres démarrent pour finir en même temps (`plannedStartSec` = durée max − durée du composant). Deux étapes « toi » qui se chevauchent : la plus courte glisse de son `workSec`. Chaque étape porte la clé de son produit (`fromProduct`), pour les corrections (D-140) et pour la partition : deux composants à la poêle font deux lignes « poêle ».

### Le deck (D-139)

- `rankDishes` reçoit les recettes et les assemblages. **Un critère s'ajoute avant le moment** : une recette passe devant un assemblage à rang égal. Sans lui, l'ordre par clé déciderait.
- Les assemblages proposés :
  - un par produit à finir, avec le choix par défaut de sa famille. Un accompagnement à finir prend la première base de ses accords inversés (les bases qui le nomment) qui est là, sinon la première manquante ;
  - un de plus autour d'une base présente, même sans urgence : la base la plus proche de sa date ;
  - pas deux assemblages de la même base.
- **Pousser un assemblage pousse sa base** pour le moment (`assembly:<base>`) : sinon la donne suivante ressert la même base avec un autre féculent.
- Taper ou dire une base (« steak », « steak pâtes ») met son assemblage au centre (D-106) : `matchRecipes` cherche aussi dans les bases, et l'agent gagne une action `showAssembly` (base et accompagnements). « Plutôt avec des pâtes » sur un assemblage au centre passe par la même action.
- Le reste-plat entier (D-141) est un assemblage d'un seul composant ; il se classe par l'échéance de son item, comme D-136 le voulait.

### Le plat (D-138)

- **Maintenir le noyau** d'un assemblage parcourt sa famille, comme `nextVariant` parcourt les variantes ; au bout, une variante inventée (D-142).
- **Jeter une goutte d'accompagnement** : un lancer au-delà d'un seuil de vitesse (à régler sur le Pixel, valeur dans `src/design/`), vers le haut ou le côté. La goutte part, son ombre reste 5 s, et l'assemblage se recompose sans elle (nouvelle clé). Lâchée sur l'agent ou tirée lentement, elle revient à sa place (D-104). La base frémit, avec une vibration. Sur une recette, rien ne change.
- **L'humeur, la famille d'abord** : `moodChoices` cherche d'abord dans la famille du noyau (variantes d'une recette, ou combinaisons d'une base) le mieux classé qui porte l'étiquette, puis dans toute la base comme aujourd'hui. La couleur de l'humeur suit le plat qu'elle amènerait (D-051). Dans une famille d'assemblages, toutes les combinaisons portent `lazy` : **Flemme y choisit la combinaison la plus courte** (durée totale), Gourmand celle qui porte `indulgent`, Léger celle qui porte `light`. Hors de la famille, l'étiquette `lazy` amène un assemblage comme toute recette de flemme.
- **TalkBack** (D-059) : le noyau garde « variante suivante », libellé « assemblage suivant » sur un assemblage ; une goutte d'accompagnement gagne « enlever » ; la base n'en a pas. Libellés fr et en, testés en Jest.

### La cuisine (D-140)

- La séance reçoit l'assemblage comme une recette : la cuisine, la partition, les minuteurs, la bulle des repas et l'écran de fin n'ont pas de branche à part.
- Une correction (« c'est plutôt 12 min ») sur une étape d'assemblage devient `updateProduct` sur la préparation de `fromProduct` ; le minuteur en cours se recale comme pour une recette (D-128).
- L'appel de fin (D-133) porte les ingrédients de l'assemblage. Pas de `lastCookedAt` : rien à écrire, la mémoire des goûts le reprendra.

### Les restes (D-141)

- À l'écran de fin, l'appel de l'agent rend, pour le produit du reste : sa sorte (`dish` ou `ingredient`, D-136), son **rôle** (base, féculent, légume ou aucun) et sa **préparation de réchauffage**. Le pas de réchauffage n'est plus sur l'item (recommandation de D-136 remplacée).
- Un reste-plat entier : rôle `base`, pas d'accords. Il garde les gestes de D-135 : toucher son noyau ouvre une cuisine d'une étape (le réchauffage) ; le tirer vers l'agent veut dire « mangé », en local, et non « ouvrir la cuisine » (D-122) ; la bulle dessous dit les portions mangées ce soir.
- Un reste-ingrédient au rôle simple : il entre dans les assemblages. Sans accords écrits sur lui, un féculent ou un légume en reste est cherché dans les accords des bases ; un reste qui est une base reçoit ses accords de l'agent dans le même appel.
- Un reste-ingrédient sans rôle : l'idée de l'agent (D-142) le prend en charge, et cette recette est éphémère (D-136 : elle porte la clé du produit du reste et s'efface quand il n'est plus chez toi).

### Les idées de l'agent (D-142)

- **Qui déclenche** : le téléphone, parce que l'urgence (`isOrange`, `FRESHNESS.urgentDays`) et la faisabilité (`fitDish`) y vivent déjà ; un cron Convex devrait les recopier. À chaque calcul du deck, un item à finir dont le produit n'est fini par aucune recette (au plus 2 manquants, assemblages exclus) et pour qui aucune idée n'a été demandée déclenche une action Convex `agent:inventRecipe`, sans attendre de réponse.
- **Une seule fois par item** : la mutation qui ouvre l'appel pose `ideaAskedAt` sur l'item, et refuse si le champ existe déjà (deux téléphones, deux rendus). Un nouvel item du même produit, plus tard, ne relance rien si l'idée gardée le finit déjà.
- **L'appel** : `purpose: "idea"` dans `agentCalls` ; le contexte est celui d'une recette écrite (produits, chez toi, recettes) avec la consigne de finir ce produit, avec ce qui est chez toi et au plus 1 ou 2 petits ingrédients à acheter, au format de D-064 (`station`, `scalable`, quantités d'homme actif, D-124). Le chemin de `writeRecipe` valide (`validateRecipe`, un essai de plus, D-078). Le plafond de D-079 coupe comme pour le reste.
- **L'arrivée** : la recette entre dans le cache et se classe (elle sauve un produit orange, donc souvent au centre). Recommandation : si le plat est à l'écran, elle attend la donne suivante plutôt que de remplacer le noyau sous le doigt.
- **Le bandeau** dit d'où vient le plat tant qu'il n'a jamais été cuisiné : « Une idée pour finir les courgettes. » (fr et en ; CLAUDE.md : le copilote dit d'où il sait).
- **Maintenir pour inventer** : quand `nextVariant` rend `null` ou revient au plat de départ, l'app appelle `agent:inventVariant` (le plat au centre et le frigo). La recette écrite porte `variantOf` (le plat de départ, s'il s'agit d'une recette ; rien pour un assemblage, qui n'a pas de document) et arrive au centre par le portail (D-085). L'agent s'anime pendant l'attente (D-088). TalkBack : l'action « variante suivante » s'appelle « nouvelle idée » quand elle inventera. Tant qu'un minuteur tourne, maintenir pour inventer est refusé comme tout changement de plat (D-122) : le noyau frémit, aucun appel ne part.
- **Gardée** : une idée est une recette comme les autres. Seule une idée qui nomme un produit de reste est éphémère (D-136).

## Changements au plan de réalisation de la Phase 4

Le plan de `docs/bilans/phase-4-decision.md` (étapes 0 à 8) reste valable. Ce qui change :

### Étape 0 — Données et schéma : en plus

- `products` : `role`, `prep`, `pairsWith`, `moods` ; `validateProduct` ; `productDraftSchema` et `updateProduct` de l'agent ; le rôle et les accords dans le contexte de l'agent.
- Sur `dev` : la table des préparations et des accords ci-dessous, écrite par une mutation interne ; le produit « poisson pané » (`fishFingers`) créé ; la recette `steakGreenBeans` supprimée ; `demoRecipes` et la démo au même format.
- **Critères Jest** : `validateProduct` (préparation sans poste de la liste refusée, accord vers un produit sans rôle refusé).

### Étape 2b (nouvelle, après la vue cuisine) — Les assemblages au plat (D-137 à D-140)

- `assembly.ts` (composer, famille, étapes), le deck (critère recette d'abord, un par produit à finir, un autour d'une base présente, pousser la base), le maintien qui parcourt la famille, la goutte jetée, l'humeur qui cherche d'abord dans la famille (recettes comprises), la saisie d'une base, `showAssembly`, l'accessibilité.
- **Critères Jest** :
  - composer : clé, titre fr et en, quantités pour 2 repas, humeurs ;
  - les étapes : le riz à 0, les courgettes et le poisson pané qui finissent avec lui ;
  - le deck : poisson pané à finir → son assemblage au centre ; courgettes à finir sans base → assemblage avec une base en goutte pâle ; à rang égal, la recette devant ; pas deux assemblages de la même base ;
  - l'humeur : Léger sur poisson pané riz → poisson pané, courgettes, riz ; Léger sur le tiramisu → tiramisu aux fraises ;
  - `dishA11y` : « enlever » sur un accompagnement, rien sur la base.

### Étape 6 — La fin : stock et restes : modifiée

- L'appel de fin rend aussi le rôle et la préparation du produit du reste (D-141).
- Le reste-plat entier est un assemblage d'un seul composant ; le reste-ingrédient au rôle simple entre dans les assemblages.
- La recette éphémère autour d'un reste sans rôle passe à l'étape 6b (c'est une idée).

### Étape 7 — L'agent en cuisine : en plus

- Une correction sur une étape d'assemblage corrige la préparation du produit (`updateProduct`) et recale la séance.
- « On fait le steak avec des pâtes » ouvre la cuisine de cet assemblage (action `cook` avec sa composition).

### Étape 6b (nouvelle, avant la fin de phase) — Les idées de l'agent (D-142)

- `agent:inventRecipe` (en fond, une fois par item à finir), `agent:inventVariant` (maintenir), `purpose: "idea"`, `ideaAskedAt`, le bandeau « Une idée pour… », la recette éphémère qui nomme un reste et son effacement (D-136).
- **Critères** :
  - Jest : la fonction pure qui choisit les items qui appellent une idée (à finir, aucune recette à au plus 2 manquants, pas déjà demandée) ;
  - sur le Pixel : voir la checklist.

### Étape 8 — Fin de phase : en plus

- Relire dans `agentCalls` le coût des idées et des variantes inventées sur la durée de la phase.

## Table proposée des préparations et des accords (à corriger par Thomas en début de réalisation)

Quantités pour un repas d'homme actif (D-124, D-131). Les temps viennent des recettes de `dev` quand elles existent.

| Produit                 | Rôle     | Préparation (poste, feu, minuteur)                    | Pour 1 repas | Accords (sur une base)                                                  |
| ----------------------- | -------- | ----------------------------------------------------- | ------------ | ----------------------------------------------------------------------- |
| `steak`                 | base     | poêle, feu vif, 6 min                                 | 1            | pâtes, riz, pommes de terre, haricots verts, courgettes                 |
| `chicken`               | base     | poêle, feu moyen, 8 min                               | 1            | riz, pâtes, nouilles, courgettes, haricots verts, poireaux, champignons |
| `cordonBleu`            | base     | poêle, feu moyen, 10 min                              | 1            | pâtes, pommes de terre, haricots verts, courgettes                      |
| `fishFingers` (nouveau) | base     | poêle, feu moyen, 8 min                               | 4            | pommes de terre, riz, pâtes, courgettes                                 |
| `salmon`                | base     | poêle, feu moyen, 8 min                               | 1 pavé       | riz, pâtes, haricots verts, courgettes, poireaux                        |
| `sausages`              | base     | poêle, feu moyen, 15 min                              | 2            | pommes de terre, pâtes, lentilles, haricots verts                       |
| `ham`                   | base     | toi, sans cuisson                                     | 2 tranches   | pâtes, pommes de terre                                                  |
| `rice`                  | féculent | rice cooker, 20 min                                   | 100 g        |                                                                         |
| `pasta`                 | féculent | casserole : l'eau 8 min, puis les pâtes 10 min        | 150 g        |                                                                         |
| `noodles`               | féculent | casserole, 4 min                                      | 125 g        |                                                                         |
| `potatoes`              | féculent | casserole, 20 min, puis écraser en purée (toi, 5 min) | 300 g        |                                                                         |
| `lentils`               | féculent | casserole, 25 min                                     | 100 g        |                                                                         |
| `greenBeans`            | légume   | casserole : l'eau 7 min, puis les haricots 10 min     | 200 g        |                                                                         |
| `zucchini`              | légume   | poêle, feu moyen, 10 min                              | 1            |                                                                         |
| `mushrooms`             | légume   | poêle, feu vif, 8 min                                 | 150 g        |                                                                         |
| `leeks`                 | légume   | poêle, feu doux, 15 min                               | 1            |                                                                         |
| `carrots`               | légume   | casserole, 20 min                                     | 2            |                                                                         |

Humeurs des accompagnements : les légumes `light`, les pommes de terre en purée `indulgent`.

## Checklist manuelle de fin de phase : à ajouter (D-013)

- [ ] Un poisson pané à finir : « Poisson pané, riz » (ou un reste de patates sautées) est au centre ; maintenir passe à pâtes, puis purée.
- [ ] Glisser Léger sur cet assemblage : des courgettes arrivent (« Poisson pané, courgettes et riz »).
- [ ] Glisser Léger sur le tiramisu : le tiramisu aux fraises vient.
- [ ] Jeter la goutte du riz : elle part, son ombre l'annule pendant 5 s ; jeter la goutte du poisson pané : elle frémit ; lâcher la goutte du riz sur l'agent : elle revient, rien n'est fini au frigo.
- [ ] Des courgettes à finir sans base au frigo : un assemblage avec un steak en goutte pâle ; toucher la goutte l'ajoute aux courses.
- [ ] Rien à finir : un assemblage autour d'une base présente est quand même dans le deck, derrière une recette à rang égal.
- [ ] Taper « steak » : l'assemblage du steak vient au centre. Dire « plutôt avec des pâtes » : les pâtes remplacent le riz.
- [ ] Cuisiner « Poisson pané, courgettes et riz » pour 2 : le riz part d'abord, les trois sont prêts ensemble ; « c'est plutôt 10 min » sur le poisson corrige sa préparation pour la prochaine fois.
- [ ] Finir la cuisine avec des patates sautées en reste : le reste revient dans un assemblage le lendemain, autour d'une base.
- [ ] Des courgettes à finir, aucune recette ne les finit : une idée arrive au plat sans rien demander, et le bandeau dit « Une idée pour finir les courgettes. » ; elle reste dans la base une fois les courgettes finies.
- [ ] Maintenir un plat sans variante : l'agent s'anime, puis une variante inventée arrive au centre ; maintenir encore repasse par le plat de départ.
- [ ] Le coût des idées dans `agentCalls` reste sous 1 € sur la durée de la phase.

## Questions encore ouvertes

- **La purée** : est-ce la préparation de `potatoes` (une seule préparation par produit, alors plus de pommes de terre sautées), ou un produit à part (`mashedPotatoes`, flocons ou maison) ? La table propose la purée sur `potatoes`.
- **Les œufs et le jambon comme bases** : les œufs servent dans beaucoup de recettes ; « œufs au plat, riz » est-il un assemblage que Thomas veut voir ? La table met le jambon, pas les œufs.
- **Le coût de maintenir** : chaque cycle complet invente une variante (environ 0,02 €, 10 s d'attente) et ajoute une recette gardée pour toujours. La base peut grossir vite de recettes jamais cuisinées ; la mémoire des goûts fera le tri (D-142). À relire au bout de quelques semaines.
- **Une idée qui arrive pendant qu'on regarde le plat** : la recommandation la fait attendre la donne suivante. À vérifier sur le Pixel.
- **Pour la mémoire des goûts** :
  - les accords appris de ce que Thomas cuisine et des assemblages qu'il pousse ;
  - où noter qu'un assemblage a été cuisiné (pas de `lastCookedAt`), pour la variété et « pas mangé juste avant » (D-136) ;
  - le tri des idées gardées : celles qui plaisent, celles qui ne plaisent pas ;
  - les humeurs proposées par l'agent (D-051).

## Ce que l'orchestrateur doit mettre à jour

**Roadmap :**
- **Ligne 4B** : état « décidée (D-137 à D-143), fondue dans la réalisation de la Phase 4, sans maquette ». Contenu : préparation, rôle et accords sur le produit ; assemblages composés par l'app ; un par produit à finir et un autour d'une base présente ; idées de l'agent pour finir un produit ; maintenir invente une variante.
- **Ligne Phase 4** : la réalisation inclut la 4B (étapes 2b et 6b) ; les restes passent par les assemblages (D-141).
- La ligne des réserves « variantes générées » et « variante inventée en direct » (D-083, D-105), si elle existe : levées par D-142.

**`CLAUDE.md` §3 (grammaire), à ajouter :**
- maintenir le noyau = la variante suivante (l'assemblage suivant pour un assemblage) ; quand il n'y en a pas, ou au bout du cycle, l'agent en invente une (D-138, D-142) ;
- jeter la goutte d'un accompagnement l'enlève, avec son ombre 5 s ; la base frémit ; lâchée sur l'agent, une goutte du plat revient à sa place (D-138) ;
- une humeur cherche d'abord dans la famille du plat au centre (D-138).

**`CLAUDE.md`, l'introduction** : les assemblages (une base et ses accompagnements, composés par l'app à partir des préparations des produits) sont une troisième sorte de plat, à côté des recettes et des restes.

**Glossaire** (noms à confirmer en réalisation) :
- assemblage : `assembly` (`assembly.ts`, clé `assembly:<base>+…`) ;
- préparation d'un produit : `prep` ;
- rôle : `role` (`base`, `starch`, `vegetable`) ;
- accords d'une base : `pairsWith` ;
- idée de l'agent : `idea` (`agent:inventRecipe`, `purpose: "idea"`, `ideaAskedAt`) ;
- variante inventée : `agent:inventVariant` ;
- montrer un assemblage : action `showAssembly`.
