# 02 — Stack et architecture

Contexte :
- **Un seul utilisateur, sur un Pixel 9 Pro (Android)**, et un développeur React/TS expérimenté.
- Il faut optimiser la fluidité des gestes, la sobriété (ce Pixel chauffe vite), la fiabilité des minuteurs et la tolérance au réseau (magasin en sous-sol).
- La distribution sur les stores et le passage à l'échelle ne sont pas des objectifs.

**Décidé par Thomas (nov. 2026)** : application native React Native avec Expo, Android d'abord, back Convex, IA comparée (Claude et Gemini) en Phase 4. Les maquettes web servent de référence visuelle et comportementale ; leur code n'est pas réutilisé.

> ⚠️ **Tout le reste de ce document est une recommandation**, à soumettre à Thomas pendant l'interview de cadrage (docs/00). Ce qu'il décide est consigné dans `docs/decisions.md`, qui fait foi en cas de différence.

## Stack recommandée

| Couche | Choix | Pourquoi |
|---|---|---|
| Socle | **Expo (SDK stable du moment), React Native, TypeScript strict**, avec **Development Build** (pas Expo Go) | Les modules natifs (Skia, reconnaissance vocale) l'exigent. Thomas connaît React. |
| Navigation | **expo-router**, 3 routes (`/`, `/frigo`, `/memoire`) | Standard Expo, avec retour Android natif. Les transitions sont faites maison (portail, feuille), pas avec les animations de pile par défaut. |
| Gestes | **react-native-gesture-handler** (Pan, LongPress, Tap, composés en `Gesture.Exclusive` / `Simultaneous`) | Reconnaissance native, sans aller-retour JS. Permet d'exprimer exactement la grammaire de docs/04 : maintenir puis glisser, jeter sauf vers le bas, déposer. |
| Animation | **react-native-reanimated** (worklets, `useFrameCallback`, `withSpring`) | La physique des bulles tourne **sur le thread UI**. Pas de re-rendu React à chaque image. |
| Rendu de la matière | **@shopify/react-native-skia** | Gouttes « goo » : un calque Skia avec un flou gaussien puis une matrice de couleur sur l'alpha (`20, -9`), comme le filtre SVG des maquettes. Bulles de verre, liquide, dégradés radiaux, halos. Flou d'arrière-plan du bandeau via `BackdropBlur`. Le rendu GPU est a priori moins coûteux que le filtre SVG dans Chrome : **à mesurer en Phase 0**. |
| Typo | **expo-font** : Fraunces (variable, ou instances statiques si les axes variables posent problème) et Outfit | Les axes `SOFT` et `opsz` sont à vérifier sous Android. Sinon, exporter des instances statiques (Fraunces SOFT 100, 9pt et 24pt). |
| Données | **Convex** (client React, compatible React Native) | Base temps réel, actions pour l'IA, crons pour la fraîcheur. |
| Auth | **Convex Auth** ([guide apps natives](https://convex-auth.pages.dev/guides/native-apps/)) ou **Better Auth pour Convex** ([guide Expo](https://labs.convex.dev/better-auth/framework-guides/expo)), avec liste blanche d'un seul compte | Prendre la voie officiellement documentée au moment du build. |
| Hors ligne | **react-native-mmkv** (ou expo-sqlite) : cache du frigo et de la liste, plus une file de mutations rejouée au retour du réseau | Au magasin, le réseau tombe. Convex fait des mises à jour optimistes, mais ce n'est pas une base hors ligne : vérifier la doc du moment avant de coder. |
| Minuteurs | **expo-notifications**, en notifications **locales programmées** à la fin de chaque minuteur, replanifiées au +1 min, annulées à l'arrêt | Fiables écran verrouillé et hors ligne, sans serveur de push. L'état de la séance reste aussi dans Convex pour reprendre ailleurs. |
| Écran allumé | **expo-keep-awake** en mode cuisine | |
| Retour haptique | **expo-haptics** (impacts, notifications) | Disponible sur Android. Motifs dans `tokens.ts › HAPTICS`. |
| Voix | **expo-speech-recognition** ([jamsch](https://github.com/jamsch/expo-speech-recognition)), reconnaissance Android sur l'appareil, puis texte vers l'IA | Gratuit, rapide, pas d'audio envoyé au serveur. Repli : enregistrement puis transcription serveur. |
| Photo de ticket (optionnel, Phase 5) | **expo-image-picker / expo-camera** puis action Convex de lecture d'image par l'IA | Remplace la piste Gmail (voir docs/07). |
| IA | **Actions Convex + `convex/llm.ts`** derrière une interface unique, **deux fournisseurs branchés et comparés en Phase 4** (Claude et Gemini) | Décision de Thomas : mesurer avant de choisir (docs/07, docs/09). |
| Builds | **EAS Build** (profil `development` et `preview`, APK interne) et **EAS Update** pour pousser du JS sans réinstaller | Pas de Play Store. Installation directe sur le Pixel. |
| Tests | **Jest + React Native Testing Library** pour la logique et les composants. **Maestro** pour les parcours gestuels sur émulateur Android. Captures sur simulateur via le connecteur Expo si disponible. | Le recalage des minuteurs, la lumière horaire, la correspondance des courses et la physique (fonction pure) ont des tests unitaires. |

## Alternatives écartées et pourquoi

- **PWA (Vite + React)** : plus rapide à démarrer, et les maquettes se transposeraient presque telles quelles. Mais les gestes passeraient par le fil JS principal, le filtre SVG chauffe, et les notifications de minuteur dépendraient d'un serveur de push. C'était le premier choix ; il a été écarté au profit de la fluidité et des capacités natives.
- **Kotlin / Jetpack Compose** : performances maximales, mais tout serait à refaire dans une stack que Thomas n'utilise pas au quotidien.
- **Expo Go** : pas de modules natifs personnalisés, donc pas de Skia complet ni de reconnaissance vocale. Il faut un Development Build.
- **Gmail (tickets par e-mail)** : vérifié dans sa boîte, aucun ticket de supermarché n'y arrive. Piste abandonnée (docs/07).
- **Moteur physique tiers** (matter.js…) : surdimensionné pour de l'attraction et des collisions de disques, et il tournerait côté JS.

## Arborescence proposée (à valider)

```
app/                      expo-router : _layout.tsx (thème horaire, fond, portails), index.tsx (plat), frigo.tsx, memoire.tsx
src/
  design/                 tokens.ts (copié de handoff/tokens), palette.ts, fonts.ts
  engine/
    physics.ts            champ de bulles : fonction pure step(state) → state, exécutable en worklet
    useField.ts           useFrameCallback + shared values ; pause quand tout est immobile
    gestures/             compositions Gesture Handler : hold, flick, pager, pullBack, navSeed, drop
    haptics.ts            expo-haptics + motifs
  ui/
    matter/               Skia : Bubble (pleine | verre | liquide), Drop (goo), Ember, GhostUndo, Breath, Band, NavSeeds, Portal
    anim/                 seul endroit qui importe Reanimated et Skia (hors engine/)
  features/
    plat/                 Deck, Core, Satellites, Moods, Mutation, CookView, conductor/schedule.ts, StepVisuals/, AfterMeal
    frigo/                Pager, FridgeField, StoreField, Composer, catalog matcher
    memoire/              TasteField
    breath/               Composer, Voice (expo-speech-recognition), intent client (pré-filtre local)
  data/                   hooks Convex encapsulés + cache MMKV et file hors ligne
convex/
  schema.ts  items.ts  recipes.ts  suggestions.ts  cook.ts  tastes.ts  feedback.ts  intents.ts  llm.ts  receipts.ts  crons.ts
```

Règles ESLint `no-restricted-imports` :
- `react-native-reanimated` et `@shopify/react-native-skia` sont autorisés seulement dans `src/ui/**` et `src/engine/**` ;
- `convex/react` est autorisé seulement dans `src/data/**` ;
- `src/engine/physics.ts` n'importe rien de React.

## Risques techniques à lever en Phase 0 (prototype de 1 à 2 jours, avant tout le reste)

1. **Effet goo en Skia sur le Pixel 9 Pro** : 40 bulles, 4 tas, 60 fps (120 Hz si possible). **Mesurer la température et la batterie sur 10 minutes**, car ce téléphone chauffe. Pause automatique de la physique quand plus rien ne bouge, et coupure des boucles décoratives hors écran.
2. **Polices variables** (Fraunces SOFT/opsz) sous Android. Sinon, instances statiques.
3. **Composition des gestes** : un maintien qui devient un glissement, un lancer d'une bulle et le pager en arrière-plan ne doivent jamais se voler la main.
4. **Retour arrière Android** (geste système depuis le bord) contre glisser vers le bas : pas de conflit, et le bouton retour système fait la même chose que glisser vers le bas.
5. **Hors ligne au magasin** : mode avion, cocher dix produits, réactiver, vérifier la synchronisation sans doublon.
