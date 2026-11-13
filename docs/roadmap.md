# Roadmap — Cooked

Vue d'ensemble tenue par la session **orchestrateur**. Le détail de chaque décision reste dans `docs/decisions.md`, qui fait foi.

## Méthode (depuis le 2026-11-05)

1. L'orchestrateur lance une **session de décision** pour une phase ou un sujet.
2. Thomas y tranche avec l'agent, qui écrit son bilan dans `docs/bilans/<phase>-decision.md` (sans commiter).
3. L'orchestrateur lit le bilan, consigne les décisions dans `docs/decisions.md`, met à jour cette roadmap, commite et pousse.
4. L'orchestrateur lance la **session de réalisation** de la phase, avec un brief tiré du bilan.
5. La session de réalisation livre : critères vérifiés, checklist manuelle sur le Pixel, build EAS de dev installé, commits poussés sur `main`. Elle écrit son bilan dans `docs/bilans/<phase>-realisation.md`.

## Phases

| Phase                           | Contenu                                                                                                                                | État                                                                                |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cadrage                         | Interview, D-001 à D-018                                                                                                               | ✅ 2026-11-04                                                                       |
| 0 — Prototype de risque         | Matière Skia, physique, gestes, chauffe, matière qui réagit au téléphone                                                               | ✅ 2026-11-05 (D-025), TalkBack en dette                                            |
| 1 — Frigo et magasin            | Convex `items`, auth au souffle, pages frigo et magasin, grammaire « vers toi », souffle texte, catalogue bilingue, hors ligne         | ✅ 2026-11-13 (D-047), puis gluant et matière continue (D-039, D-040)               |
| 2 — Plat du moment              | Table `recipes`, deck calculé sur le vrai frigo, noyau goo, satellites, humeurs, gouttes accrochées, point du frigo, scrub de l\'heure | 🟡 décidée (D-048 à D-061, `docs/bilans/phase-2-decision.md`), réalisation à lancer |
| 3 — Cuisine et chef d'orchestre | Vue cuisine, minuteurs, notifications, après le repas                                                                                  | ⏳                                                                                  |
| 4 — IA                          | Claude et Gemini comparés sur banc, Thomas choisit                                                                                     | ⏳                                                                                  |
| 5 — Voix et photo de ticket     | Reconnaissance vocale, photo optionnelle                                                                                               | ⏳                                                                                  |
| 6 — Mémoire et finitions        | Écran mémoire, consignes qui s'effacent, icône et splash                                                                               | ⏳                                                                                  |

## Décisions synthétisées

| Thème           | Décision                                                                                                                                                                                      | Réf.                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Socle           | Expo SDK 58, RN 0.88, TypeScript strict, pnpm ; builds EAS et locaux                                                                                                                          | D-001                      |
| Navigation      | expo-router, routes dans `src/app/`                                                                                                                                                           | D-002                      |
| Matière         | Reanimated 4 + Skia ; physique en worklet, état muté en place                                                                                                                                 | D-003                      |
| État client     | Rien de plus que Convex                                                                                                                                                                       | D-004                      |
| Hors ligne      | MMKV + file de mutations, limité à `items`                                                                                                                                                    | D-005                      |
| Auth            | Convex Auth, mot de passe, un seul compte                                                                                                                                                     | D-006                      |
| Environnements  | Convex dev + prod, clés IA côté Convex                                                                                                                                                        | D-007                      |
| Budget IA       | 10 € / mois                                                                                                                                                                                   | D-008                      |
| Structure       | Par fonctionnalité ; `src/design/` seule source des valeurs visuelles                                                                                                                         | D-009, D-016               |
| Langue          | Code en anglais, JSDoc en français ; interface fr + en selon le téléphone                                                                                                                     | D-010, D-011               |
| Qualité         | Biome, Jest seul (Maestro reporté, checklist manuelle par phase), Husky + CI `quality`                                                                                                        | D-012, D-013, D-015        |
| Git             | Commits directs sur `main`, push à chaque étape validée                                                                                                                                       | D-014                      |
| Référence       | geodoku pour les conventions                                                                                                                                                                  | D-017                      |
| Polices         | Instances statiques Fraunces opsz 24 / 72, Outfit 500 / 650 / 700                                                                                                                             | D-019, D-021               |
| Appareil        | Pixel 11 Pro, mesures par adb sans fil                                                                                                                                                        | D-020, D-022               |
| Sobriété        | La matière vit en continu, pause hors écran, arrêt en mouvement réduit ; réagit aux secousses ; chauffe de référence +5,0 °C / 10 min acceptée                                                | D-024, D-040               |
| Gluant          | Ponts gluants entre les bulles du frigo et du magasin, couleur moyenne des voisines                                                                                                           | D-039                      |
| Grammaire       | Une bulle déposée ou lancée vers le souffle va « vers toi » ; un geste vers le bas depuis le vide revient                                                                                     | D-026                      |
| Frigo           | Vers toi ou sur le côté = fini ; une réserve finie repart vide vers la liste                                                                                                                  | D-028                      |
| Magasin         | Toucher = panier ; vers toi = acheté et rangé (une à une, plus de rangement auto) ; côté = retiré ; rayons dans l'ordre fixe                                                                  | D-027, D-029, D-030        |
| Conservation    | Durée par rayon au rangement, `expiresAt` par item, sans mention « estimé » ; l'IA corrigera en Phase 4                                                                                       | D-031, D-041               |
| Catalogue       | Dans l'app, bilingue fr/en, matcher pur hors ligne ; pas de table Convex `catalog`                                                                                                            | D-032                      |
| Données         | `why` en texte libre dans la langue du moment ; démo sur `dev`, vide sur `prod`                                                                                                               | D-033, D-034               |
| Connexion       | Mot de passe au souffle, identifiant fixé dans la config, inscription fermée après le premier compte                         , identifiant `thomas`                                           | D-035, D-038, D-043        |
| Hors ligne      | Démarrage sans réseau, file à identifiant client, dernière modification gagnante                                                                                                              | D-036                      |
| Apps            | Cooked sur `prod`, Cooked dev sur `dev` (démo), côte à côte sur le Pixel                                                                                                                      | D-042                      |
| Ressenti        | Haptique franc sur chaque geste ; langue de l'app réglable dans Android                                                                                                                       | D-044, D-045               |
| Plat            | Deck de 1 à 3 plats calculé par fonctions pures sur le vrai frigo (orange d'abord, ≤ 2 manquants, jamais vide) ; plat poussé écarté jusqu'au moment suivant (MMKV) ; raison calculée du frigo | D-048, D-049, D-050, D-055 |
| Humeurs         | Flemme, Léger, Gourmand (`lazy`, `light`, `indulgent`), étiquettes des recettes ; l'IA les proposera en Phase 4                                                                               | D-051                      |
| Recettes        | Table Convex `recipes` qui fait foi, cache MMKV en lecture ; une langue par recette ; seed = démo `dev`, `prod` sans recette jusqu'à la session recettes                                      | D-052, D-053, D-054        |
| Plat en Phase 2 | Toucher le noyau le fait frémir (cuisine en Phase 3) ; un seul point, le frigo ; scrub de l'heure gardé en prod, retour seul après 30 s                                                       | D-056, D-057, D-058        |
| Accessibilité   | Actions nommées tirées de fonctions pures, testées en Jest                                                                                                                                    | D-046, D-059               |
| Déploiement     | Le build `preview` déploie Convex `prod` d'abord, comme geodoku ; `prod` reste en région US                                                                                                   | D-060, D-061               |

## Dette et questions en attente

| Sujet                                                                                                                                                                              | Quand                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Une erreur serveur Convex fait planter l'app : limite d'erreur et repli à ajouter                                                                                                  | Étape 1 de la réalisation Phase 2                                  |
| Consignes de gestes apprises (disparaissent après trois usages), « touche pour écrire » sur le souffle du champ                                                                    | Phase 6, ou plus tôt si gênant                                     |
| Renommer l'écran-banc devenu frigo (`src/features/bench/`, route `/bench`) en `fridge`                                                                                             | Étape 2 de la réalisation Phase 2                                  |
| Le champ est construit une fois : un item ajouté ailleurs n'apparaît qu'à la réouverture                                                                                           | Sans importance avec un seul téléphone                             |
| **Session recettes** avec Thomas : première base au format de Cooked, langue d'écriture, ingrédients à ajouter au catalogue (nouvel APK)                                           | À lancer par l'orchestrateur après l'étape 4 de la Phase 2 (D-054) |
| Twist au dernier moment (modifier la recette ou créer une variante) ; variété avec `lastCookedAt`                                                                                  | Phase 3 ou 4                                                       |
| Humeurs proposées par l'IA, variantes générées                                                                                                                                     | Phase 4 (D-051)                                                    |
| Export de sauvegarde des recettes (`pnpm recipes:export`)                                                                                                                          | Recommandé, non demandé                                            |
| Phrases du souffle « j'ai fini mes courses », « j'ai fini la crème » ; correction des dates par l'IA                                                                               | Phase 4 (D-027, D-031)                                             |
| Apprendre le rayon d'un mot inconnu ; ordre des rayons appris                                                                                                                      | Non tranché, ne pas construire sans accord                         |
| Validation des sorties IA par zod (geodoku s'en passe)                                                                                                                             | Décision Phase 4                                                   |
| Locales de la voix (`fr-FR`, `en-US`) ; photo de ticket oui ou non                                                                                                                 | Décision Phase 5                                                   |
| Chauffe : mesure témoin `goo=0`, boucles décoratives à 60 Hz sans toucher, gluant recalculé seulement au mouvement ; retrait du mode `loops=motion` ; coût de fond de React Native | Si la chauffe gêne en usage réel                                   |
