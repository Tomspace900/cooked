# 00 — Interview de cadrage (à faire AVANT toute ligne de code)

Thomas décide de l'architecture. Les docs 02 à 08 contiennent des **recommandations argumentées**, pas des décisions. Ton premier travail, c'est de les lui soumettre, d'obtenir ses choix et de les consigner.

## Règles de l'interview

1. **Ne repose pas ce qui est déjà décidé** (liste ci-dessous), sauf si Thomas rouvre le sujet lui-même.
2. **Questions courtes et autonomes**, posées avec l'outil de questions à choix (4 questions maximum par tour).
   - Chaque question rappelle son contexte en une phrase et propose 2 à 4 options.
   - Ta recommandation vient en premier, marquée « (Recommandé) », avec son principal inconvénient.
   - Thomas peut toujours répondre librement.
3. **Critique honnêtement.** Si une réponse de Thomas a une conséquence lourde (dette, coût, perte d'une capacité), dis-le en une phrase avant de passer à la suite. C'est lui qui tranche.
4. **Ne demande que ce qui bloque maintenant.** Les questions marquées « début de phase N » se posent au début de cette phase, pas avant.
5. **Consigne chaque décision** dans `docs/decisions.md` (format ci-dessous), puis mets à jour `CLAUDE.md` si elle change une règle de travail.
6. Pas de code, pas de `npx create-expo-app` avant que le cadrage de démarrage soit consigné et que Thomas ait dit « go ».

## Déjà décidé par Thomas — ne pas redemander

- **App native React Native + Expo**, Android d'abord, sur son Pixel 9 Pro, sans Play Store.
- **Back : Convex.**
- **IA : Claude et Gemini branchés tous les deux et comparés en Phase 4.** Le choix final se fera sur les chiffres.
- **Pas d'ingestion Gmail** (aucun ticket de supermarché dans sa boîte).
- **Nom : Cooked**, identifiant `fr.thomasgendron.cooked`.
- **Direction artistique et grammaire de gestes** : celles des maquettes V3 et des docs 01, 03 et 04.

## Cadrage de démarrage (avant la Phase 0) — environ 3 tours de questions

Pour chaque sujet : les options, et la recommandation des docs entre parenthèses.

**Socle et outillage**
1. **Builds** : EAS Build dans le cloud, ou builds locaux avec Android Studio sur son Mac, ou les deux. *(Recommandé : EAS pour l'APK de dev et `preview` ; Expo est déjà relié à son compte. Inconvénient : quota cloud.)*
2. **Navigation** : expo-router (fichiers), React Navigation (config), ou un simple état d'écran. *(Recommandé : expo-router, 3 routes.)*
3. **Rendu de la matière** : Reanimated + Skia (goo, verre, flou GPU), ou Reanimated seul avec des vues RN (sans effet goo), ou autre. *(Recommandé : Reanimated + Skia, à valider en Phase 0 sur la chauffe.)*
4. **État client** : rien de plus que Convex, hooks et cache, ou un store léger (Zustand, Jotai) pour l'état d'interface. *(Recommandé : rien de plus au départ.)*

**Données et sécurité**
5. **Hors ligne** (liste au magasin) : MMKV + file de mutations, ou expo-sqlite, ou accepter de ne rien faire hors ligne au début. *(Recommandé : MMKV + file, limité à `items`.)*
6. **Auth** : Convex Auth, Better Auth pour Convex, ou pas d'auth (secret embarqué, une seule personne). *(Recommandé : la voie Convex documentée pour Expo au moment du build. Inconvénient de « pas d'auth » : un APK peut être décompilé pour en extraire le secret.)*
7. **Environnements et secrets** : un déploiement Convex `dev` et un `prod`, ou un seul. Où vivent les clés Anthropic et Gemini ? *(Recommandé : dev + prod ; clés en variables d'environnement Convex, jamais dans l'app.)*
8. **Budget IA mensuel plafond** (pour dimensionner le banc de la Phase 4 et les garde-fous).

**Code et workflow**
9. **Structure** : par fonctionnalité (`features/plat`, `features/frigo`…) comme en doc 02, ou par type (components, hooks…). *(Recommandé : par fonctionnalité.)*
10. **Langue** : code et commentaires en anglais ou en français ? L'interface est en français. *(Recommandé : code en anglais, JSDoc en français autorisée.)*
11. **Lint et format** : ESLint et Prettier (reprendre ses conventions habituelles ?), règles `no-restricted-imports`. *(Recommandé : oui.)*
12. **Tests** : Jest + RNTL + Maestro, ou Jest seul au début. *(Recommandé : Jest dès la Phase 0, Maestro dès la Phase 1.)*
13. **Git** : une branche et une PR par phase, ou des commits directs. L'agent peut-il pousser ? Convention de commits ? *(Recommandé : une branche par phase, une PR relue par Thomas.)*
14. **CI** : GitHub Actions (lint, tests, build EAS sur tag), ou rien au début. *(Recommandé : lint + tests sur PR.)*

## Mini-interviews de début de phase

| Phase | Questions à poser à ce moment-là |
|---|---|
| 0 | Fraunces variable ou instances statiques (selon ce qui marche sous Android) |
| 1 | Rangement des courses automatique en revenant au frigo, ou geste « fin des courses » ? Ordre des rayons fixe ou appris ? Durées de conservation par défaut à revoir ? |
| 2 | Combien de plats au maximum ? Les humeurs proposées (les siennes : flemme, léger, patate douce…) ? |
| 3 | Son et motif de vibration de fin de minuteur ? Comportement si l'app est tuée en pleine cuisson ? |
| 4 | Après le banc : quel fournisseur, quels modèles, quel plafond ? Les 30 phrases réelles (les lui demander, ne pas les inventer) |
| 5 | Photo du ticket papier : oui ou non ? Voix : locale `fr-FR` seulement ? |
| 6 | Icône et splash : valider 2 ou 3 pistes visuelles |

## Format de `docs/decisions.md`

```md
## D-007 — Hors ligne : MMKV + file de mutations (2026-11-05)
- Contexte : au magasin, le réseau tombe ; Convex n'est pas une base hors ligne.
- Options : MMKV + file · expo-sqlite · pas de hors ligne
- Décision (Thomas) : MMKV + file, limité à `items`.
- Conséquences : couche `src/data/offline.ts`, test Maestro en mode avion, synchro sans doublon.
```

Numérote les décisions dans l'ordre. Si une décision est remise en cause plus tard, n'efface rien : ajoute une nouvelle entrée qui « remplace D-00x ».
