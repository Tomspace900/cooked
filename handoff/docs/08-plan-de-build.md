# 08 — Plan de build

L'ordre suit le risque :
1. ce qui peut faire échouer le projet : la matière et la fluidité sur le Pixel, sans le faire chauffer ;
2. la valeur quotidienne : frigo et courses ;
3. le plat, la cuisine, l'IA.

Chaque phase s'installe sur le Pixel par un build EAS. On ne passe à la suivante que lorsque ses critères sont verts.

## Étape préalable — Interview de cadrage (½ j)

- Suivre `docs/00-interview-de-cadrage.md` : environ 3 tours de questions, décisions consignées dans `docs/decisions.md`, `CLAUDE.md` ajusté si besoin.
- **Critère** : Thomas a validé le journal de décisions et dit « go ».
- **Chaque phase suivante commence par sa mini-interview** (liste dans docs/00).

## Phase 0 — Prototype de risque (1 à 2 j, validé avec Thomas)

- Expo (SDK stable), app **Cooked** (`name: "Cooked"`, `slug: "cooked"`, `android.package: "fr.thomasgendron.cooked"`), TypeScript strict, Development Build, ESLint (règles `no-restricted-imports`), Jest, Maestro.
- Copier `tokens.ts`. `_layout` qui calcule la lumière (`palAt`) chaque minute et expose le thème.
- `engine/physics.ts` (pur), exécuté en worklet via `useFrameCallback`. **Écran-banc** : 40 bulles, 4 tas, effet goo Skia, verre et liquide, jeter, maintenir (anneau), déposer, pager, tirer vers le bas.
- Polices Fraunces et Outfit (axes variables ou instances statiques).
- **Critères** :
  - 60 fps tenus, 120 Hz si possible ;
  - **après 10 minutes d'utilisation continue, le Pixel reste tiède** (comparer la température batterie avant et après) ;
  - la physique se met en pause quand tout est immobile ;
  - « animations réduites » d'Android respecté (`useReducedMotion`) ;
  - tests de `palAt`, `momentAt` et `physics.step` (déterministe, à graine fixe).
- **Point d'arrêt** : démo à Thomas. Si la chauffe ou la fluidité ne sont pas au rendez-vous, simplifier la matière (goo limité au plat, par exemple) avant de continuer.

## Phase 1 — Frigo et magasin (3 à 4 j)

- Schéma Convex `items` et `catalog`, seed `data/seed.json`, auth à un seul compte.
- Pages frigo et magasin, tous les gestes de docs/04, rangement au retour, doublons, reclassement par dépôt.
- Souffle en mode texte : champ sans bordure, suggestions en gouttes, matcher de catalogue (normalisation, mots-clés, score) ; produit inconnu → épicerie.
- **Hors ligne** : cache MMKV et file de mutations pour `items`.
- **Critères** :
  - parcours complet au magasin en mode avion, puis synchronisation correcte ;
  - jeter puis annuler dans les 5 s ;
  - « kle » propose Mouchoirs ;
  - TalkBack peut tout faire ;
  - Maestro couvre : toucher / prendre, jeter / annuler, déposer / reclasser, pager, retour (geste et bouton système).

## Phase 2 — Plat du moment, sans IA (2 à 3 j)

- Recettes du seed, deck par moment, noyau goo, satellites, humeurs, gouttes du frigo accrochées, variantes, points et portails vers frigo et mémoire.
- **Critères** : tous les gestes du plat ; lumière et contenu changent avec l'heure.

## Phase 3 — Cuisine et chef d'orchestre (3 à 4 j)

- Vue cuisine, les huit visuels animés en Skia, minuteur liquide, partition par postes.
- `schedule()` testé (docs/07). `cookSessions` dans Convex pour reprendre la séance.
- **Notifications locales** expo-notifications : planifiées, replanifiées au +1 min, annulées à l'arrêt. expo-keep-awake.
- Après le repas : réactions, raisons, bocal, restes vers le frigo.
- **Critères** :
  - lancer un minuteur, verrouiller le Pixel, couper le réseau : la notification arrive à l'heure, vibre, et la toucher ramène sur l'étape ;
  - +1 min et le retard recalent « prêt vers » ;
  - un simple toucher n'arrête jamais un minuteur.

## Phase 4 — IA, Claude et Gemini comparés (3 à 5 j)

- `convex/llm.ts` : une interface `structured<T>(prompt, schema, { tier })`, **deux implémentations** (Anthropic : `claude-haiku-5-5` / `claude-sonnet-5-5` ; Google : modèles Flash et Pro du moment, à vérifier sur ai.google.dev).
- Intention du souffle (avec pré-filtre local pour la cuisine), apprentissage (« je retiens » + annulation), propositions générées, recettes générées au format `steps`.
- **Banc de comparaison** (script Convex ou Jest) :
  - au moins 30 phrases réelles de Thomas, avec l'intention attendue ;
  - 20 demandes de propositions vérifiées contre les interdits et nuances du seed ;
  - 5 recettes notées sur la cohérence de `plannedStartSec` et des postes.

  Mesurer précision, violations, latence (p50, p95) et coût. **Thomas choisit sur ces chiffres.**
- **Critères** : intention correcte dans ≥ 90 % des cas ; zéro violation d'interdit ; intention < 1,5 s.

## Phase 5 — Voix et photo de ticket (2 à 3 j)

- Voix : maintenir le souffle lance expo-speech-recognition (sur l'appareil, en français), puis le texte passe dans le même circuit que le clavier. Repli si la reconnaissance est indisponible.
- *(Optionnel, à confirmer avec Thomas)* Photo du ticket papier, lue par l'IA (vision) : les items sont ajoutés avec `source: 'photo'`.
- **Critères** : au magasin, « mets de la lessive » ajoute le produit en maison & hygiène en moins de 2 s.

## Phase 6 — Mémoire et finitions

- Écran mémoire refait selon le standard du frigo : lumière horaire, annulation par l'ombre, souffle.
- Consignes de gestes qui s'effacent (compteur persistant). Icône et splash de Cooked : une goutte de la matière de l'app, à la lumière du soir, pas de toque ni de poêle clipart.

## Définition de « fini » pour chaque tâche

- Comparé côte à côte avec la maquette correspondante, à la même heure simulée, et avec le PNG de `screens/`.
- Geste et équivalent TalkBack livrés ensemble.
- Aucune régression de fps ni de chauffe sur l'écran-banc de la Phase 0.
