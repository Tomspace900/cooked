# Recettes : format et import

Le format que Cooked attend pour une recette (D-052 à D-055), pour la session recettes. La référence exacte est `recipeFields` dans `convex/schema.ts` ; les règles au-delà des types sont dans `src/features/dish/logic/validateRecipe.ts`. Les 14 recettes de démo (`src/features/dish/data/demoRecipes.ts`) sont des exemples complets.

## Un fichier d'import

Un objet JSON `{ "products": [...], "recipes": [...] }` (les deux listes sont facultatives), ou un simple tableau de recettes.

### Produits (D-063)

Les produits vivent dans la table Convex `products`, amorcée avec le catalogue de départ (`convex/seed/catalog.ts`). Une recette ne nomme que des produits : un ingrédient qui n'existe pas encore (chorizo, haricots verts…) s'ajoute dans `products` du même fichier. La référence est `productFields` dans `convex/schema.ts` ; les règles sont dans `src/features/fridge/logic/validateProduct.ts`.

| Champ           | Contenu                                                                                                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`           | identifiant stable, anglais, camelCase (`greenBeans`) ; l'import remplace le produit de même clé                                                                                                           |
| `aisle`         | `produce`, `dairy`, `meat`, `grocery`, `household`                                                                                                                                                         |
| `color`         | `#RRGGBB`, la couleur physique du produit                                                                                                                                                                  |
| `name`, `short` | `{ "fr": …, "en": … }` ; `short` facultatif (nom sur une bulle)                                                                                                                                            |
| `keywords`      | `{ "fr": [...], "en": [...] }` : ce que l'agent reconnaît en plus du nom                                                                                                                                   |
| `isReserve`     | facultatif : réserve (placard, lait), la bulle montre un niveau                                                                                                                                            |
| `staple`        | facultatif : toujours au placard (huile, sel, épices), jamais compté comme manquant (D-064)                                                                                                                |
| `shelfLifeDays` | facultatif : conservation en jours, si elle diffère de celle du rayon                                                                                                                                      |
| `role`          | facultatif : `base`, `starch` (féculent), `vegetable` (légume) ou `topping` (garniture, l'œuf) ; un produit qui a un rôle entre dans les assemblages et doit avoir au moins une préparation (D-137, D-145) |
| `preps`         | facultatif : ses façons de se cuisiner seul, la première par défaut (D-144), voir ci-dessous                                                                                                               |
| `pairsWith`     | facultatif, sur une base seulement : les clés de ses accompagnements (féculents, légumes, garniture), le meilleur d'abord                                                                                  |

Chaque préparation (D-144) : `key` (anglais, camelCase : `mashed`), `name` (`fr`, `en` : « Purée », « Haricots à l'eau » ; il se lit seul dans le nom d'un assemblage, donc jamais « À l'eau » ni « Sautées », D-163), `quantity` et `unit` du produit **pour un repas**, `moods` (les humeurs qu'elle apporte : la purée `indulgent`), `ingredients` (ce qu'elle consomme en plus, pour un repas : `catalogKey`, `quantity`, `unit` facultatifs), et une à trois `steps` au format d'une étape de recette, mais aux textes bilingues : `text`, `timerTag` et `heat` sont des objets `{ fr, en }`, `plannedStartSec` part du début de la préparation.

Le catalogue de départ a déjà `oil`, `salt`, `pepper`, `curry`, `smokedPaprika`, `nutmeg` (placards), `cornstarch`, `stock` et `redLentils`.

### Recettes (D-052 à D-055, D-064)

La référence est `recipeFields` dans `convex/schema.ts` ; les règles sont dans `src/features/dish/logic/validateRecipe.ts`. Les 14 recettes de démo (`src/features/dish/data/demoRecipes.ts`) sont des exemples complets.

| Champ            | Contenu                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`            | identifiant stable, anglais, camelCase (`zucchiniQuiche`) ; l'import remplace la recette de même clé                                                                                               |
| `locale`         | `fr` ou `en` : la langue où la recette est écrite ; elle ne se traduit pas (D-053)                                                                                                                 |
| `title`, `short` | le nom complet, et le nom court (satellites, bandeau)                                                                                                                                              |
| `moments`        | `night`, `morning`, `midday`, `dusk`, `evening` : où la recette passe en priorité ; peut être vide                                                                                                 |
| `moods`          | `lazy` (Flemme), `light` (Léger), `indulgent` (Gourmand) ; peut être vide                                                                                                                          |
| `meals`          | le nombre de repas pour lequel la recette est écrite (1 à 12) : une quiche, c'est 2 ou 3 repas (D-064)                                                                                             |
| `scalable`       | obligatoire : `true` si le nombre de repas se règle (la bulle sous le noyau), `false` pour ce qui va dans un moule (quiche, gratin, gâteau, tiramisu) (D-124)                                      |
| `ingredients`    | la liste des ingrédients, voir ci-dessous                                                                                                                                                          |
| `variantKeys`    | facultatif : les clés de ses variantes (maintenir le plat, D-105), présentes dans le même fichier ; un lien vaut dans les deux sens                                                                |
| `colors`         | `aura`, `aura2`, `ink` en `#RRGGBB` ; `gradients` : dégradés radiaux du noyau, le premier dessiné au-dessus, centre `x`, `y` et arrêts `at` entre 0 et 1, couleurs `#RRGGBB` ou `rgba(r, g, b, a)` |
| `steps`          | les étapes du chef d'orchestre, voir ci-dessous                                                                                                                                                    |

Chaque ingrédient : `catalogKey` (un produit, une fois par recette) ; `quantity` et `unit` **pour `meals` repas** (sans quantité : « un peu », le sel) ; `main` : un ingrédient principal, au moins un. Les ingrédients principaux remplacent l'ancien `uses` : ce qui manque au frigo se calcule à partir d'eux (D-048), sauf les produits `staple`. Les quantités sont pour un homme actif : par repas, environ 100 g de riz, 150 g de pâtes, 100 g de lentilles (D-124, D-131). Unités : `g`, `kg`, `ml`, `cl`, `l`, `unit` (à la pièce : 2 blancs, 1 boule), `tbsp`, `tsp`, `clove`, `slice`, `pinch`. L'app recalcule les quantités pour 1, 2 ou 4 repas.

Chaque étape : `text` ; `timerSec` (0 = pas de minuteur) et `timerTag` (nom court du minuteur, vide sans minuteur) ; `plannedStartSec` (départ prévu depuis le début, la première à 0, jamais en arrière) ; `workSec` (travail actif) ; `station` (le poste, une liste fermée : `you`, `pot` pour la casserole et la cocotte, `pan`, `oven`, `riceCooker`, `fridge`, D-129) ; `visual` (`pot`, `rice`, `pan`, `cooker`, `oven`, `board`, `bowl`, `plate`, `mixer`) ; `heat` (« feu vif », « 190 °C », vide si rien ne chauffe) ; `ingredients` : les `catalogKey` des ingrédients de la recette que l'étape utilise (elle y renvoie, sans recopier les quantités ; l'eau, les outils et les préparations restent dans le texte).

Aucun texte affiché ne contient de tiret cadratin.

## Importer

```bash
pnpm recipes:import recettes.json --check
```

```bash
pnpm recipes:import recettes.json
```

```bash
pnpm recipes:import recettes.json --prod
```

- `--check` valide sans rien envoyer ; un fichier invalide n'est jamais envoyé.
- Sans option : `dev`. `--prod` : `prod`. L'import ajoute les nouvelles clés et remplace les existantes ; les autres recettes restent.
- `--replace` (sur `dev` seulement) retire aussi les recettes absentes du fichier. `prod` n'est jamais remis à zéro, ni par le script, ni par Convex.
- Le compte doit exister (premier mot de passe saisi dans l'app). Les produits du fichier sont importés avant les recettes, et validés avec ceux déjà dans Convex.
- `pnpm products:seed` ajoute au catalogue les produits de départ qui manquent (jamais d'écrasement) ; le build `preview` le lance sur `prod` après le déploiement.
- Sur `dev`, la démo : `pnpm demo:reset` vide items et recettes ; l'app relancée les rejoue dans la langue du téléphone.

Corriger une recette, c'est réimporter sa version corrigée : pas de nouvel APK, pas de déploiement (D-060). Les recettes ne sont pas dans git : garder le fichier d'import comme sauvegarde.
