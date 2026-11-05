# Roadmap — Cooked

Vue d'ensemble tenue par la session **orchestrateur**. Le détail de chaque décision reste dans `docs/decisions.md`, qui fait foi.

## Méthode (depuis le 2026-11-05)

1. L'orchestrateur lance une **session de décision** pour une phase ou un sujet.
2. Thomas y tranche avec l'agent, qui écrit son bilan dans `docs/bilans/<phase>-decision.md` (sans commiter).
3. L'orchestrateur lit le bilan, consigne les décisions dans `docs/decisions.md`, met à jour cette roadmap, commite et pousse.
4. L'orchestrateur lance la **session de réalisation** de la phase, avec un brief tiré du bilan.
5. La session de réalisation livre : critères vérifiés, checklist manuelle sur le Pixel, build EAS de dev installé, commits poussés sur `main`. Elle écrit son bilan dans `docs/bilans/<phase>-realisation.md`.

## Phases

| Phase                           | Contenu                                                                                                                        | État                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Cadrage                         | Interview, D-001 à D-018                                                                                                       | ✅ 2026-11-04                                                                       |
| 0 — Prototype de risque         | Matière Skia, physique, gestes, chauffe, matière qui réagit au téléphone                                                       | ✅ 2026-11-05 (D-025), TalkBack en dette                                            |
| 1 — Frigo et magasin            | Convex `items`, auth au souffle, pages frigo et magasin, grammaire « vers toi », souffle texte, catalogue bilingue, hors ligne | 🟡 décidée (D-026 à D-038, `docs/bilans/phase-1-decision.md`), réalisation en cours |
| 2 — Plat du moment              | Recettes du seed, deck par moment, goo, humeurs                                                                                | ⏳                                                                                  |
| 3 — Cuisine et chef d'orchestre | Vue cuisine, minuteurs, notifications, après le repas                                                                          | ⏳                                                                                  |
| 4 — IA                          | Claude et Gemini comparés sur banc, Thomas choisit                                                                             | ⏳                                                                                  |
| 5 — Voix et photo de ticket     | Reconnaissance vocale, photo optionnelle                                                                                       | ⏳                                                                                  |
| 6 — Mémoire et finitions        | Écran mémoire, consignes qui s'effacent, icône et splash                                                                       | ⏳                                                                                  |

## Décisions synthétisées

| Thème          | Décision                                                                                                                     | Réf.                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Socle          | Expo SDK 58, RN 0.88, TypeScript strict, pnpm ; builds EAS et locaux                                                         | D-001               |
| Navigation     | expo-router, routes dans `src/app/`                                                                                          | D-002               |
| Matière        | Reanimated 4 + Skia ; physique en worklet, état muté en place                                                                | D-003               |
| État client    | Rien de plus que Convex                                                                                                      | D-004               |
| Hors ligne     | MMKV + file de mutations, limité à `items`                                                                                   | D-005               |
| Auth           | Convex Auth, mot de passe, un seul compte                                                                                    | D-006               |
| Environnements | Convex dev + prod, clés IA côté Convex                                                                                       | D-007               |
| Budget IA      | 10 € / mois                                                                                                                  | D-008               |
| Structure      | Par fonctionnalité ; `src/design/` seule source des valeurs visuelles                                                        | D-009, D-016        |
| Langue         | Code en anglais, JSDoc en français ; interface fr + en selon le téléphone                                                    | D-010, D-011        |
| Qualité        | Biome, Jest seul (Maestro reporté, checklist manuelle par phase), Husky + CI `quality`                                       | D-012, D-013, D-015 |
| Git            | Commits directs sur `main`, push à chaque étape validée                                                                      | D-014               |
| Référence      | geodoku pour les conventions                                                                                                 | D-017               |
| Polices        | Instances statiques Fraunces opsz 24 / 72, Outfit 500 / 650 / 700                                                            | D-019, D-021        |
| Appareil       | Pixel 11 Pro, mesures par adb sans fil                                                                                       | D-020, D-022        |
| Sobriété       | La matière est figée téléphone posé, vit et réagit physiquement quand il bouge (capteur 10 Hz / 60 Hz)                       | D-023, D-024        |
| Grammaire      | Une bulle déposée ou lancée vers le souffle va « vers toi » ; un geste vers le bas depuis le vide revient                    | D-026               |
| Frigo          | Vers toi ou sur le côté = fini ; une réserve finie repart vide vers la liste                                                 | D-028               |
| Magasin        | Toucher = panier ; vers toi = acheté et rangé (une à une, plus de rangement auto) ; côté = retiré ; rayons dans l'ordre fixe | D-027, D-029, D-030 |
| Conservation   | Durée par rayon au rangement, `expiresAt` par item, présentée comme estimée ; l'IA corrigera en Phase 4                      | D-031               |
| Catalogue      | Dans l'app, bilingue fr/en, matcher pur hors ligne ; pas de table Convex `catalog`                                           | D-032               |
| Données        | `why` en texte libre dans la langue du moment ; démo sur `dev`, vide sur `prod`                                              | D-033, D-034        |
| Connexion      | Mot de passe au souffle, identifiant fixé dans la config, inscription fermée après le premier compte                         | D-035, D-038        |
| Hors ligne     | Démarrage sans réseau, file à identifiant client, dernière modification gagnante                                             | D-036               |

## Dette et questions en attente

| Sujet                                                                                                                                  | Quand                                      |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Test TalkBack de l'écran-banc, non bloquant, corrections en fin de phase (D-037)                                                       | Étape 1 de la réalisation Phase 1          |
| Phrases du souffle « j'ai fini mes courses », « j'ai fini la crème » ; correction des dates par l'IA                                   | Phase 4 (D-027, D-031)                     |
| Apprendre le rayon d'un mot inconnu ; ordre des rayons appris                                                                          | Non tranché, ne pas construire sans accord |
| Validation des sorties IA par zod (geodoku s'en passe)                                                                                 | Décision Phase 4                           |
| Locales de la voix (`fr-FR`, `en-US`) ; photo de ticket oui ou non                                                                     | Décision Phase 5                           |
| Retour au calme du champ un peu long (5 à 8 s après des gestes) ; coût de fond de React Native au repos (~13 % d'un cœur écran allumé) | Non prioritaire, à rouvrir si gênant       |
