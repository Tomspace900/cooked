# Recettes : format et import

Le format que Cooked attend pour une recette (D-052 à D-055), pour la session recettes. La référence exacte est `recipeFields` dans `convex/schema.ts` ; les règles au-delà des types sont dans `src/features/dish/logic/validateRecipe.ts`. Les 14 recettes de démo (`src/features/dish/data/demoRecipes.ts`) sont des exemples complets.

## Un fichier d'import

Un tableau JSON de recettes. Chaque recette :

| Champ            | Contenu                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`            | identifiant stable, anglais, camelCase (`zucchiniQuiche`) ; l'import remplace la recette de même clé                                                                                               |
| `locale`         | `fr` ou `en` : la langue où la recette est écrite ; elle ne se traduit pas (D-053)                                                                                                                 |
| `title`, `short` | le nom complet, et le nom court (bulles, bandeau)                                                                                                                                                  |
| `hook`           | une accroche **toujours vraie** (« Une seule poêle. ») ; la raison du plat se calcule depuis le frigo (D-055)                                                                                      |
| `moments`        | `night`, `morning`, `midday`, `dusk`, `evening` : où la recette passe en priorité ; peut être vide                                                                                                 |
| `moods`          | `lazy` (Flemme), `light` (Léger), `indulgent` (Gourmand) ; peut être vide                                                                                                                          |
| `uses`           | les ingrédients principaux, par **clé du catalogue** (`src/features/fridge/data/catalog.ts`) : ce qui manque au frigo se calcule à partir d'eux (D-048)                                            |
| `variantKey`     | facultatif : la clé de la variante (maintenir le plat), présente dans le même fichier                                                                                                              |
| `colors`         | `aura`, `aura2`, `ink` en `#RRGGBB` ; `gradients` : dégradés radiaux du noyau, le premier dessiné au-dessus, centre `x`, `y` et arrêts `at` entre 0 et 1, couleurs `#RRGGBB` ou `rgba(r, g, b, a)` |
| `steps`          | les étapes du chef d'orchestre, voir ci-dessous                                                                                                                                                    |

Chaque étape : `text` ; `timerSec` (0 = pas de minuteur) et `timerTag` (nom court du minuteur, vide sans minuteur) ; `plannedStartSec` (départ prévu depuis le début, la première à 0, jamais en arrière) ; `workSec` (travail actif) ; `lane` (le poste : « toi », « poêle », « four ») ; `visual` (`pot`, `rice`, `pan`, `cooker`, `oven`, `board`, `bowl`, `plate`) ; `heat` (« feu vif », « 190 °C », vide si rien ne chauffe) ; `ingredients` (textes libres, « riz · 150 g »).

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
- Le compte doit exister (premier mot de passe saisi dans l'app).
- Sur `dev`, la démo : `pnpm demo:reset` vide items et recettes ; l'app relancée les rejoue dans la langue du téléphone.

Corriger une recette, c'est réimporter sa version corrigée : pas de nouvel APK, pas de déploiement (D-060). Les recettes ne sont pas dans git : garder le fichier d'import comme sauvegarde.
