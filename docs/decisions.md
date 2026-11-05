# Journal des décisions — Cooked

Ce journal fait foi en cas de conflit avec une recommandation de `handoff/docs/02` à `08`.
Décisions de l'interview de cadrage du 2026-11-04. Les choses « déjà décidées » (handoff/docs/00) ne sont pas reprises ici.
Si une décision est remise en cause, on n'efface rien : on ajoute une entrée qui « remplace D-00x ».

## D-001 — Builds : EAS + local (2026-11-04)

- Contexte : il faut installer un APK sur le Pixel à chaque phase, et itérer vite entre-temps. Android Studio, adb et un émulateur sont déjà installés sur le Mac ; eas-cli ne l'est pas.
- Options : EAS + local · EAS seul · local seul
- Décision (Thomas) : EAS Build (profils `development` et `preview`, APK interne) pour les livraisons sur le Pixel ; `expo run:android` en local pour itérer sur l'émulateur.
- Conséquences : quota EAS gratuit à surveiller ; deux chemins de build à garder verts ; eas-cli lancé via `pnpm dlx`.

## D-002 — Navigation : expo-router (2026-11-04)

- Contexte : 3 écrans, transitions maison (portail, feuille), retour Android = glisser vers le bas, notification de minuteur qui ramène sur l'étape.
- Options : expo-router · état d'écran maison · React Navigation
- Décision (Thomas) : expo-router, 3 routes : `/` (plat), `/fridge`, `/memory` (noms anglais, voir D-010).
- Conséquences : animations de pile désactivées, portails dessinés par nous ; liens profonds disponibles pour les notifications.

## D-003 — Rendu de la matière : Reanimated + Skia (2026-11-04)

- Contexte : goo, verre, liquide, flou du bandeau ; le Pixel 9 Pro chauffe vite.
- Options : Reanimated + Skia · Reanimated seul (vues RN) · Skia avec goo limité au plat
- Décision (Thomas) : Reanimated + Skia partout, validé ou simplifié en Phase 0 sur la mesure de chauffe.
- Conséquences : si la Phase 0 échoue sur la chauffe, le repli prévu est le goo limité au plat (à rediscuter à ce moment-là).

## D-004 — État client : rien de plus que Convex (2026-11-04)

- Contexte : état d'interface (portail, souffle ouvert, compteur des consignes).
- Options : rien au départ · Zustand · Jotai
- Décision (Thomas) : Convex + hooks + shared values Reanimated. Si un état transverse apparaît : `useReducer` + `Context`, comme dans geodoku. Pas de store externe.
- Conséquences : aucune dépendance de store.

## D-005 — Hors ligne : MMKV + file de mutations (2026-11-04)

- Contexte : au magasin, le réseau tombe ; Convex n'est pas une base hors ligne.
- Options : MMKV + file · expo-sqlite · pas de hors ligne
- Décision (Thomas) : d'abord « rien au début », puis revu dans la même interview après exposé des conséquences (coches perdues au magasin) : **MMKV + file de mutations, limité à `items`**.
- Conséquences : couche `src/data/offline.ts` ; rejeu sans doublon au retour du réseau ; le critère de Phase 1 « parcours au magasin en mode avion, puis synchronisation » est conservé (vérifié à la main, voir D-013).

## D-006 — Auth : Convex Auth, mot de passe (2026-11-04)

- Contexte : un seul utilisateur ; un APK peut être décompilé.
- Options : Convex Auth · Better Auth pour Convex · pas d'auth
- Décision (Thomas) : `@convex-dev/auth`, fournisseur `Password`, un seul compte ; inscription fermée une fois le compte créé ; jeton stocké dans `expo-secure-store`.
- Conséquences : pas d'empreinte ni de passkey au départ ; l'écran de connexion, vu une seule fois, devra lui aussi respecter « zéro boîte » (à concevoir en Phase 1).

## D-007 — Environnements : dev + prod, clés côté Convex (2026-11-04)

- Contexte : séparer les essais des vraies données du frigo ; ne jamais embarquer les clés IA dans l'app.
- Options : dev + prod · un seul déploiement
- Décision (Thomas) : d'abord « un seul déploiement », puis revu dans la même interview après exposé des conséquences (émulateur et seed qui écrivent dans les vraies données) : **un déploiement `dev` et un `prod`**. Clés Anthropic et Gemini en variables d'environnement Convex, jamais dans l'app.
- Conséquences : profil EAS `development` et émulateur → `dev` ; profil `preview` (usage quotidien) → `prod` ; seed et migrations à jouer sur les deux ; on ne wipe jamais `prod`.

## D-008 — Budget IA : 10 € / mois (2026-11-04)

- Contexte : dimensionner le banc de la Phase 4 et poser un garde-fou.
- Options : 5 € · 10 € · 20 €
- Décision (Thomas) : plafond de 10 € / mois, Claude et Gemini cumulés.
- Conséquences : compteur de coût par appel dans Convex et coupe-circuit au plafond, avec une réponse honnête dans le bandeau ; le banc de comparaison est inclus dans ce budget.

## D-009 — Structure : par fonctionnalité, design system solide (2026-11-04)

- Contexte : arborescence de handoff/docs/02.
- Options : par fonctionnalité · par type
- Décision (Thomas) : par fonctionnalité (`features/dish`, `features/fridge`…, plus `engine/`, `ui/`, `data/`, `design/`), avec un **design system solide** (voir D-016).
- Conséquences : logique pure dans `features/<feature>/logic/`, sans React ni Convex, testée à part (convention geodoku).

## D-010 — Langue du code : tout en anglais, JSDoc en français (2026-11-04)

- Contexte : interface bilingue ; Thomas ne veut pas de « franglais » dans le code.
- Options : code EN + JSDoc FR · tout en anglais · tout en français
- Décision (Thomas) : **tout le code en anglais**, JSDoc et commentaires en français autorisés.
- Interprétation (à valider par Thomas) : identifiants, noms de fichiers, routes, tables et champs Convex **et valeurs d'énumérations** en anglais. Seuls les textes affichés sont en français ou en anglais. Correspondance proposée :
  - thèmes : `nuit` → `night`, `lait` → `milk` ;
  - moments : `nuit` → `night`, `matin` → `morning`, `midi` → `midday`, `finjour` → `dusk`, `soir` → `evening` ;
  - rayons : `legumes` → `produce`, `cremerie` → `dairy`, `viande` → `meat`, `epicerie` → `grocery`, `maison` → `household` ;
  - sources : `courses` → `shopping`, `dit` → `told`, `photo` → `photo`, `estime` → `estimated`, `recette` → `recipe`, `habitude` → `habit` ;
  - intentions : `ajouter_course` → `addToList`, `fini` → `finished`, `aime_pas` → `dislike`, etc. ;
  - écrans : plat → `dish`, frigo → `fridge`, magasin → `store`, mémoire → `memory`, souffle → `breath`, bandeau → `band`.
- Conséquences : `tokens.ts` n'est pas copié « tel quel » mais traduit (valeurs identiques, noms anglais) ; le seed est importé via un adaptateur qui traduit les clés ; un glossaire `docs/glossary.md` relie termes du produit et noms du code.

## D-011 — Interface en français et en anglais (2026-11-04)

- Contexte : nouveau besoin exprimé pendant l'interview ; tous les textes des maquettes et du seed sont en français ; aucun réglage visible n'est permis.
- Options : fr+en à chaque phase, langue du téléphone · FR d'abord, EN en finition · bascule au souffle
- Décision (Thomas) : **fr et en livrés à chaque phase**, langue choisie d'après la langue du téléphone (`expo-localization`), sans bascule dans l'app.
- Conséquences :
  - tout texte affiché passe par `translate()`, clés dans `locales/fr.ts` **et** `locales/en.ts` (convention geodoku), avec un test qui vérifie que les deux locales ont les mêmes clés ;
  - le ton anglais reste chaleureux et familier (équivalent du tutoiement) ;
  - textes du seed (recettes, chuchotements, raisons) à traduire ; les prompts IA demandent la sortie dans la locale ; la voix utilise `fr-FR` ou `en-US` selon la locale (à confirmer en Phase 5) ;
  - pas de tiret cadratin « — » dans un texte affiché (convention geodoku) : les textes des maquettes qui en contiennent sont reformulés.

## D-012 — Lint et format : Biome (2026-11-04)

- Contexte : projets existants divergents ; geodoku, projet de référence, utilise Biome 2.
- Options : ESLint + Prettier · oxlint + Prettier · Biome
- Décision (Thomas) : **Biome 2**, configuration de geodoku (2 espaces, preset `recommended`, `noForEach` désactivé, organisation des imports).
- Conséquences : l'isolation des librairies passe par `noRestrictedImports` dans des `overrides` par dossier (Reanimated et Skia seulement dans `src/ui/**` et `src/engine/**`, `convex/react` seulement dans `src/data/**`, `src/engine/physics.ts` sans React) ; pas de règles spécifiques Expo/React Native ; `CLAUDE.md` mis à jour (ESLint → Biome).

## D-013 — Tests : Jest seul, Maestro reporté (2026-11-04)

- Contexte : Maestro n'est pas installé ; geodoku utilise Vitest.
- Options : Jest dès P0 + Maestro dès P1 · Jest seul au début · tout dès P0 ; puis runner : Vitest · Jest (jest-expo)
- Décision (Thomas) : **Jest (jest-expo) seul**, dès la Phase 0, pour la logique pure (`palAt`, `momentAt`, `physics.step`, `schedule`, matcher de courses, file hors ligne). **Maestro reporté** : pas d'installation sans accord de Thomas.
- Conséquences : les parcours gestuels et le mode avion sont vérifiés à la main sur le Pixel (checklist par phase) ; les critères « Maestro couvre… » de la Phase 1 sont remplacés par cette checklist ; comparaison aux PNG de `handoff/screens/` faite à la main ; peu de tests de composants (convention geodoku).

## D-014 — Git : commits directs sur main (2026-11-04)

- Contexte : le dossier n'est pas encore un repo et n'a pas de remote.
- Options : branche + PR par phase · branche sans push · commits directs sur main
- Décision (Thomas) : **commits directs sur `main`**, au format geodoku en français : `[FEAT]`, `[FIX]`, `[UPDATE]`, `[DOC]` suivi de la description. L'agent crée le repo GitHub privé `cooked` sur le compte de Thomas et pousse à la fin de chaque étape validée.
- Conséquences : pas de relecture avant que le code soit sur `main` ; le pre-commit et la CI (D-015) sont le seul filet automatique.

## D-015 — CI : Husky + job `quality` (2026-11-04)

- Contexte : aligné sur geodoku, adapté aux commits directs sur main.
- Options : Husky + quality · idem + build EAS sur tag · pre-commit seul
- Décision (Thomas) : pre-commit Husky (Biome sur les fichiers indexés, `tsc`, Jest) ; GitHub Actions `quality` sur push `main` : lint, typecheck app + convex, tests, `check:design-system`.
- Conséquences : pas de build EAS automatique, les APK se lancent à la main (D-001).

## D-016 — Design system : doc + audit en CI (2026-11-04)

- Contexte : Thomas veut un design system solide.
- Options : doc + audit en CI · doc seule · primitives typées seules
- Décision (Thomas) : `src/design/` est la seule source (tokens, lumière, typo, mouvement, physique, gestes, haptique) ; `docs/DESIGN_SYSTEM.md` ; script `check:design-system` en CI.
- Conséquences : le script refuse les couleurs hexa/rgb, tailles de police et durées en dur hors de `src/design/`, et tout dessin de matière Skia hors de `src/ui/matter/` ; pas de nombres magiques (convention geodoku).

## D-017 — Projet de référence : geodoku (2026-11-04)

- Contexte : Thomas demande de comparer à geodoku, son projet phare, et non à budgette.
- Décision (Thomas) : en l'absence de décision explicite ici, les conventions de geodoku s'appliquent.
- Conséquences, déduites et non posées en question (à corriger si besoin) : pnpm, Node 22, tests dans `__tests__/` à côté du code, un test = une assertion fonctionnelle, `forEach`/`flatMap` sauf `break`/`await`, alias `@/` vers `src/`, `convex/_generated/` versionné.

## D-018 — Cadrage validé (2026-11-04)

- Décision (Thomas) : journal D-001 à D-017 validé tel quel, interprétation de D-010 et déductions de D-017 comprises. « Go » pour la Phase 0.

## D-019 — Polices : instances statiques (2026-11-04)

- Contexte : mini-interview Phase 0. Le texte React Native sous Android ne pilote pas les axes variables personnalisés (SOFT, opsz) ; Skia le peut.
- Options : instances statiques · variable testée sur le Pixel · variable via Skia seulement
- Décision (Thomas) : TTF statiques générés depuis Fraunces variable (SOFT 100 ; opsz 9 et 24 ; regular, italic, bold) et Outfit.
- Conséquences : quelques fichiers de police de plus, pas d'opsz continu ; même rendu en Text RN et en Skia.

## D-020 — Mesure de chauffe : adb sans fil (2026-11-04)

- Contexte : critère de Phase 0 (10 min d'usage, Pixel tiède, 60 fps) ; le Pixel n'est pas visible par adb sur le Mac.
- Options : adb sans fil · adb USB · mesure par Thomas
- Décision (Thomas) : débogage sans fil appairé une fois ; l'agent lit `dumpsys battery` (température) et `dumpsys gfxinfo` (images perdues) avant et après 10 min.
- Conséquences : Pixel et Mac sur le même Wi-Fi pendant les mesures ; pas de câble, donc pas de charge qui fausse la température.

## D-022 — Téléphone cible : Pixel 11 Pro (2026-11-04)

- Contexte : le téléphone appairé pour la mesure de chauffe est un Pixel 11 Pro (Android 17, 1280×2856, 120 Hz), alors que le handoff vise un Pixel 9 Pro « qui chauffe vite ».
- Options : Pixel 11 Pro · les deux · Pixel 9 Pro seulement
- Décision (Thomas) : la chauffe et la fluidité se valident sur le Pixel 11 Pro.
- Conséquences : `CLAUDE.md` mis à jour ; l'émulateur de travail `Cooked_Pixel_9_Pro` reste un gabarit d'écran, pas une référence de performance.

## Reporté aux mini-interviews de phase

- Phase 4 : validation des sorties IA par zod (handoff/docs/07) alors que geodoku s'interdit zod : à trancher.
- Phase 5 : locales de la voix (`fr-FR` et `en-US` ?).

## D-021 — Polices : opsz 24 et 72 (précise D-019) (2026-11-04)

- Contexte : en préparant les instances, les maquettes n'utilisent jamais Fraunces sous 17 px, mais règlent `opsz` à 72 pour les titres de plats.
- Décision (agent, à valider par Thomas) : instances Fraunces Text (opsz 24 : Regular, Medium, Italic) et Fraunces Display (opsz 72 : SemiBold, Bold) au lieu de opsz 9 et 24 ; Outfit 500, 650, 700.
- Conséquences : `scripts/fonts/instance_fonts.py` régénère les fichiers ; à noter aussi que le plugin expo-font sait figer des axes variables sous Android à la compilation, ce qui ferait le même effet que nos instances statiques.

## D-023 — La matière vit quand le téléphone bouge (2026-11-05)

- Contexte : mesure de Phase 0 sur le Pixel 11 Pro (docs/bench/phase-0.md) : matière animée au repos = +6,4 °C en 10 min ; figée au repos = +0,2 °C.
- Options proposées : figer au repos · optimiser le dessin puis remesurer
- Décision (Thomas) : figer quand rien ne bouge, et réveiller les boucles décoratives (morph, clapotis, dérive, respiration, goo) quand le **téléphone** bouge, dans toute l'app. Posé, il refroidit ; baladé, la matière bouge un peu.
- Conséquences : accéléromètre lu à basse fréquence par un seul module (`src/engine/`), seuil réglé pour ignorer le tremblement de la main ; le mouvement réduit d'Android coupe tout comme avant ; les gestes animent toujours la physique, téléphone immobile ou non ; nouvelle mesure « téléphone posé » pour vérifier que le capteur ne coûte rien.

## D-024 — La matière réagit physiquement au mouvement du téléphone (précise D-023) (2026-11-05)

- Contexte : premier essai de D-023 sur le Pixel : réveiller seulement les boucles décoratives (morph, clapotis) est imperceptible.
- Décision (Thomas) : quand il se balade avec le téléphone ou le secoue, les bulles s'agitent, s'entrechoquent et se déforment de manière fluide et organique.
- Conséquences : l'accélération linéaire du téléphone (sans la gravité) entre dans l'intégrateur comme une force d'inertie ; les chocs font vibrer les bulles ; étirement selon la vitesse ; le liquide penche ; les gouttes du plat sont tenues par des ressorts. Capteur à 60 Hz en mouvement, 10 Hz au repos. Seuil de réveil calibré : 0,15 g (posé : max 0,005 g ; tenu immobile : max 0,121 g ; en marchant : médiane 0,23 g). Intensité réglée avec Thomas sur le Pixel en trois essais (réaction ÷4 par rapport au premier jet) ; les bulles ne vibrent qu'aux chocs francs (vitesse de rapprochement > 0,6 px/image), pas en se baladant.

## D-025 — Phase 0 validée, TalkBack en dette (2026-11-05)

- Contexte : critères de la Phase 0 vérifiés sur le Pixel 11 Pro (docs/bench/phase-0.md) : 120 Hz tenus sans image perdue, +0,4 °C en 10 min en mode mouvement après allègement du dessin, pause au repos, mouvement réduit respecté (émulateur), 38 tests Jest. Seul le test avec TalkBack n'a pas été fait.
- Options : tester TalkBack avant de valider · valider sans
- Décision (Thomas) : Phase 0 validée sans test TalkBack.
- Conséquences : **dette** : la couche accessible du champ (actions nommées, zones de 48 dp, éléments invisibles pour changer de page, revenir, annuler) doit être testée avec TalkBack au début de la Phase 1, avant de bâtir le frigo dessus. Push sur GitHub et build EAS de dev à jour, comme prévu à la fin d'une phase (D-014, D-001).
