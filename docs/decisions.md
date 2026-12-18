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

## D-026 — Grammaire : « vers le souffle = vers toi » (remplace un conflit résolu de handoff/docs/04) (2026-11-05)

- Contexte : Thomas voit la zone du souffle, en bas, comme « lui, sa maison ». Le handoff interdisait de jeter vers le bas, parce que glisser vers le bas veut dire revenir (docs/04, « Conflits résolus »).
- Options : lancer ou déposer vers le souffle · déposer seulement · garder l'interdit
- Décision (Thomas) : une bulle **déposée sur le souffle, ou lancée vers lui**, va « vers toi ». Les deux gestes sont acceptés. On les distingue du retour par le point de départ : un geste qui part d'une **bulle** va vers toi, un geste qui part du **vide** revient au plat. Le retour système Android ne change pas.
- Conséquences :
  - le moteur (`src/engine/physics/field.ts`) classe un lancer d'après sa trajectoire : s'il vise la zone du souffle, il va vers toi ; sinon c'est un lancer de côté, qui garde son sens actuel ;
  - le souffle reçoit la bulle (aspiration), puis l'ombre en pointillés permet d'annuler pendant 5 s, comme pour tout ce qui enlève ;
  - le souffle a désormais trois usages qui ne se contredisent pas : le toucher pour écrire, le maintenir pour parler (Phase 5), y déposer une bulle ;
  - la zone de dépôt reste au-dessus de la zone des gestes système d'Android, pour qu'un lancer vers le bas ne déclenche pas « accueil » ;
  - `CLAUDE.md` (§3, grammaire) est à mettre à jour par l'orchestrateur : ajouter « vers le souffle = vers toi ». Le handoff reste tel quel ; cette décision prime sur son interdit « jeter vers le bas ».

## D-027 — Rangement des courses : une à une, vers toi (tranche handoff/docs/09 #2) (2026-11-05)

- Contexte : le prototype range le panier dès qu'on revient sur la page frigo, donc trop tôt si l'on regarde le frigo en plein magasin.
- Options : automatique au retour au frigo · automatique seulement panier complet · geste explicite « fin des courses » ; puis, une fois D-026 posée, pour les oublis : elles attendent · rangées le lendemain
- Décision (Thomas) : **plus aucun rangement automatique**. Au magasin, amener une bulle vers toi = « acheté et ramené à la maison » : elle se range au frigo (le non-alimentaire disparaît). En fin de courses, Thomas amène tout vers lui, une bulle après l'autre. Les bulles oubliées **restent dans le panier**, sans rien d'automatique. Dire « j'ai fini mes courses » ou « range les courses dans le frigo » au souffle range tout le panier, mais **en Phase 4**, avec l'IA (pas de phrases fixes en Phase 1).
- Conséquences :
  - `goToPage` n'appelle plus `stowTaken` ; le rangement devient une action par bulle, et `stowTaken` (tout le panier) reste disponible pour l'intention de la Phase 4 ;
  - au rangement : `state = 'have'`, `quantity = 1`, `expiresAt` = maintenant + durée du rayon (D-031), `why` = « coché au magasin le JJ/MM » (D-033) ;
  - le bandeau du magasin ne dit plus « Glisse vers ton frigo pour ranger » mais, par exemple, « Tout est dans ton panier. Amène-les vers toi pour ranger. » (texte fr et en à écrire, sans tiret cadratin).

## D-028 — Au frigo : vers toi ou sur le côté = fini ; une réserve finie retourne à la liste (2026-11-05)

- Contexte : avec D-026, il y a deux gestes pour enlever une bulle du frigo.
- Options (sens du lancer de côté) : jeté sans le manger · pareil que mangé · plus de lancer de côté. Options (réserve finie) : retourne à la liste · disparaît comme le frais
- Décision (Thomas) : **vers toi et sur le côté veulent dire la même chose : fini**. Aucune distinction entre mangé et jeté. Une **réserve** (lait, riz, soja : verre avec un niveau) finie **repart en verre vide vers le magasin** (`buy`). Le frais fini disparaît. Pour racheter du frais, on le maintient avant (geste actuel « à racheter »).
- Conséquences : l'ombre d'annulation couvre aussi le retour d'une réserve à la liste (annuler la remet au frigo avec son niveau) ; le doublon est vérifié (pas de deuxième `buy` si la réserve est déjà sur la liste).

## D-029 — Au magasin : toucher = panier, vers toi = acheté, côté = retiré (2026-11-05)

- Options : les deux (panier et vers toi) · vers toi seulement depuis le panier · plus de panier
- Décision (Thomas) : **toucher** met la bulle dans le panier (le liquide monte) et la ressort au second toucher ; **vers toi** range au frigo, depuis « à prendre » comme depuis « dans le panier » ; **lancer de côté** retire de la liste (annulable). Maintenir dit toujours pourquoi la bulle est sur la liste.
- Conséquences : l'état `taken` reste ; la règle des doublons (handoff/docs/06) est conservée.

## D-030 — Ordre des rayons du magasin : fixe (tranche handoff/docs/09 #4) (2026-11-05)

- Options : fixe et on enregistre l'heure des « pris » · appris dès la Phase 1 · fixe sans rien enregistrer
- Décision (Thomas) : **ordre fixe du seed** (`produce`, `dairy`, `meat`, `grocery`, `household`), **rien d'enregistré** pour l'apprendre.
- Conséquences : pas de champ `takenAt` ; l'ordre appris reste une fonctionnalité reportée (docs/09), à rouvrir avec Thomas.

## D-031 — Durées de conservation : valeurs actuelles par rayon, date par produit, l'IA corrige en Phase 4 (2026-11-05)

- Contexte : `SHELF_LIFE_DAYS` (`src/design/tokens.ts`) : viande 3 j, crèmerie 7 j, légumes 6 j, épicerie 300 j ; trop court pour les œufs, la crème fermée ou les yaourts.
- Options : par produit dans le catalogue · par rayon revu · par rayon tel quel ; puis, pour « éditables par le LLM » : l'IA date chaque produit · l'IA réécrit une table dans Convex · les deux
- Décision (Thomas) : **les valeurs actuelles par rayon par défaut**, mais pas figées : **chaque item garde sa propre date** (`expiresAt`), et **en Phase 4 l'IA corrigera la date d'un produit précis** (« des œufs, ça tient 4 semaines »). Pas de table des durées dans Convex.
- Conséquences : rien de plus à construire en Phase 1 que `expiresAt` par item, calculé au rangement avec la durée du rayon ; le copilote présente cette date comme une estimation (« à finir vers vendredi, estimé »), jamais comme une certitude ; les durées par rayon restent dans le code.

## D-032 — Catalogue du souffle : dans l'app, bilingue (remplace la table `catalog` de handoff/docs/06) (2026-11-05)

- Contexte : le matcher doit marcher au magasin, donc hors ligne ; D-005 limite le hors ligne à `items` ; le catalogue du seed (57 produits) n'est qu'en français (D-011).
- Options : dans l'app, bilingue · table Convex, bilingue · dans l'app, en français seul
- Décision (Thomas) : **catalogue livré dans l'app** (fichier de données), **chaque produit avec son nom en fr et en en**, et des mots-clés dans les deux langues. Pas de table Convex `catalog`.
- Conséquences :
  - le matcher (normalisation sans accents ni casse, œ → oe, mots-clés, score) est une fonction pure de `features/fridge/logic/`, testée en Jest, qui cherche dans les mots-clés des **deux** langues quelle que soit la langue du téléphone ;
  - « kle » propose Mouchoirs en français et Tissues en anglais (`kleenex` est un mot-clé des deux) ; « tis » propose Tissues ;
  - un item ajouté depuis le catalogue garde la clé du produit (`catalogKey`) et s'affiche dans la langue du téléphone ; un mot inconnu garde le texte tapé et va en épicerie (`grocery`) ;
  - les clés du catalogue et les rayons sont en anglais (D-010).

## D-033 — Le « pourquoi » d'une bulle : texte libre dans la langue du moment (2026-11-05)

- Contexte : le champ `why` (« coché au magasin le 31/10 », « tu me l'as dit », « estimé ») est une phrase française dans le handoff, alors que l'interface est fr et en.
- Options : source + date stockées, texte fabriqué par `translate()` à l'affichage · texte libre écrit une fois dans la langue du moment
- Décision (Thomas) : **texte libre**, écrit une fois dans la langue du téléphone au moment où il naît. Il ne se retraduit pas si la langue change.
- Conséquences : les phrases produites par l'app (rangement, ajout au souffle) sont écrites via `translate()` au moment de l'écriture ; `source` reste un champ à part (D-010) ; l'IA de la Phase 4 pourra écrire ses propres phrases ; le seed de démo est chargé dans la langue du téléphone de l'appareil qui le joue (D-034).

## D-034 — Données de départ : démo en dev, vide en prod (2026-11-05)

- Options : démo en dev, vide en prod · démo partout · vide partout
- Décision (Thomas) : déploiement **`dev`** : frigo et liste de démo du seed, textes en fr et en, sources mises à jour (« coché au magasin », plus de tickets Carrefour ou Monoprix) ; déploiement **`prod`** : frigo et liste **vides**.
- Conséquences : le premier jour, Thomas remplit son vrai frigo par de « fausses courses » (ajouter au souffle, puis amener vers lui), sans geste nouveau ; le seed se rejoue sur `dev` à volonté et ne touche jamais `prod` (D-007).

## D-035 — Connexion : mot de passe au souffle (précise D-006) (2026-11-05)

- Contexte : D-006 prévoit un seul compte par mot de passe, et une connexion qui respecte « zéro boîte ».
- Options : mot de passe seul au souffle, identifiant fixé dans la config · e-mail puis mot de passe au souffle
- Décision (Thomas) : le bandeau demande le mot de passe (« C'est toi ? Ton mot de passe. », texte à finaliser en fr et en), le souffle s'ouvre en **saisie masquée, sans bordure**. L'**identifiant du compte est fixé dans la configuration de l'app** : rien d'autre à taper. Sur un déploiement vide, le premier mot de passe crée le compte, puis l'inscription se ferme.
- Conséquences : Thomas tape lui-même son mot de passe, une fois sur `dev` et une fois sur `prod` (l'agent ne saisit jamais d'identifiants) ; la fermeture de l'inscription est vérifiée côté serveur (refus si un utilisateur existe déjà) ; la session est gardée dans `expo-secure-store` (D-006) ; un mot de passe refusé se dit dans le bandeau, avec chaleur, sans jargon.

## D-036 — Hors ligne : démarrage sans réseau inclus (précise D-005) (2026-11-05)

- Options : démarrage sans réseau inclus · seulement si le réseau tombe en cours d'usage
- Décision (Thomas) : l'app **démarre aussi sans réseau** (mode avion, ou première ouverture du jour en plein magasin) : frigo et liste lus depuis le cache MMKV, session gardée, gestes mis en file puis rejoués au retour du réseau.
- Conséquences (recommandation de l'agent, non contestée) :
  - un seul téléphone écrit dans `prod` : en cas de conflit, la dernière modification gagne (`updatedAt`) ;
  - chaque mutation porte un identifiant créé sur le téléphone, pour un rejeu sans doublon, y compris pour un item créé hors ligne ;
  - le catalogue étant dans l'app (D-032), le souffle marche hors ligne ;
  - le bandeau ne parle du réseau que si une synchronisation échoue vraiment.

## D-037 — Dette TalkBack : test en ouverture, non bloquant (précise D-025) (2026-11-05)

- Options : corriger avant de bâtir le frigo · noter et continuer
- Décision (Thomas) : la réalisation **s'ouvre** par le test TalkBack de l'écran-banc (Thomas active TalkBack lui-même sur le Pixel). **Si la couche ne tient pas, on note les manques et on continue** ; les corrections se font en fin de Phase 1.
- Conséquences : le critère « TalkBack peut tout faire » reste un critère de fin de Phase 1 ; déjà repéré à la lecture du code : `A11yAction` (`src/engine/useField.ts`) ne propose que `tap`, `hold` et `finish`, il manque le changement de rayon et, avec D-026, « vers toi ».

## D-038 — Mise en place de Convex (2026-11-05)

- Contexte : D-006 et D-007 ; Thomas a déjà un compte Convex (geodoku) ; l'agent ne saisit jamais d'identifiants.
- Décision (Thomas, sur proposition de l'agent) :
  - **Thomas** lance une fois `pnpm dlx convex dev` dans le repo : connexion à son compte, création du projet `cooked` et du déploiement `dev` ;
  - **l'agent** écrit ensuite schéma et fonctions, pose les clés de Convex Auth (`JWT_PRIVATE_KEY`, `JWKS`) avec la CLI sur `dev` puis `prod`, crée le déploiement `prod` au premier `convex deploy`, et met l'URL de chaque déploiement dans les profils EAS (`development` → `dev`, `preview` → `prod`) ; ces URL ne sont pas secrètes ;
  - l'identifiant fixe du compte (D-035) est choisi par Thomas.

## D-039 — Gluant entre les bulles du frigo et du magasin (2026-11-06)

- Contexte : le handoff réservait le goo au plat, et D-003 prévoyait même de le limiter au plat en cas de chauffe. Thomas a demandé un gluant entre les bulles du champ ; prototypé dans une session dédiée (`docs/bilans/goo-champ.md`), réglé avec lui sur le Pixel en quatre essais.
- Décision (Thomas) : **gardé, actif par défaut** (« j'aime vraiment, on reviendra pas à l'autre »). Ponts dont la couleur est la moyenne pondérée des bulles voisines et l'opacité suit leur densité ; il se forme aussi sous une bulle tenue qui passe sur un autre tas.
- Conséquences : `drawGoo` dans `src/ui/matter/drawField.ts`, réglages `FIELD_GOO` dans `src/design/tokens.ts` ; `goo=0` sur l'écran-banc pour comparer. Le handoff reste tel quel ; cette décision prime.

## D-040 — La matière vit en continu (remplace D-023 ; D-024 gardée) (2026-11-06)

- Contexte : avec D-023, tout se figeait téléphone posé. Thomas n'aime pas cet arrêt.
- Décision (Thomas) : le léger mouvement (morph, clapotis, dérive, respiration, goo du plat, gluant) **tourne en continu** dans toute l'app. Restent : pause en arrière-plan ou écran quitté, arrêt complet en mouvement réduit d'Android, réaction physique aux secousses (D-024). **Chauffe acceptée** : +5,0 °C en 10 min de gestes continus avec le gluant, 120 Hz tenus sans image perdue (`docs/bench/heat-2026-11-06_1228.md`) ; Thomas la surveille en usage réel.
- Conséquences : le critère de la Phase 0 « Pixel tiède après 10 min » n'est plus tenu ; la nouvelle référence de non-régression est ce relevé (+5,0 °C, 125 img/s). Pistes si la chauffe gêne (rien n'est fait) : mesure témoin `goo=0`, boucles décoratives à 60 Hz sans toucher, gluant recalculé seulement quand une bulle bouge. `CLAUDE.md` §4 mis à jour. Le réveil par le capteur (`awake`) ne sert plus qu'au mode `loops=motion` de l'écran-banc : à retirer s'il devient inutile (à proposer).

## D-041 — Pas de mention « estimé » sur les dates (précise D-031) (2026-11-06)

- Contexte : D-031 et `CLAUDE.md` voulaient que les dates de conservation soient dites « estimées ».
- Décision (Thomas) : la mention « estimé » n'apparaît nulle part sur les dates (« je le sais que c'est estimé »). Les sources restent dites : « coché au magasin le 06/11 », « tu me l'as dit ».
- Conséquences : `CLAUDE.md` (« Ne pas faire ») mis à jour. Le copilote ne présente toujours rien comme certain : il dit d'où il le sait.

## D-042 — Deux apps sur le Pixel : Cooked et Cooked dev (2026-11-06)

- Contexte : D-007 prévoit `dev` et `prod` ; une seule app ne peut pointer que sur l'un des deux.
- Décision (Thomas) : deux apps côte à côte. **Cooked** (`fr.thomasgendron.cooked`, schéma `cooked://`, build EAS `preview`) sur `prod` ; **Cooked dev** (`fr.thomasgendron.cooked.dev`, schéma `cookeddev://`, build EAS `development`) sur `dev`, avec la démo.
- Conséquences : `app.config.ts` choisit l'identifiant selon `APP_VARIANT` ; mesures de chauffe sur une release de Cooked dev (`pnpm bench:heat` vise `cookeddev://`). Une release locale et une build EAS ont des signatures différentes : passer de l'une à l'autre demande de désinstaller.

## D-043 — Compte : identifiant `thomas`, un seul compte (précise D-035, D-038) (2026-11-06)

- Décision (Thomas) : l'identifiant fixé dans la configuration est `thomas`. Plusieurs comptes : reporté (docs/09, « multi-utilisateurs »), ne pas construire sans accord.
- Conséquences : en `prod`, Convex masque la raison d'un refus de Convex Auth ; la requête publique `users.hasAccount` choisit entre inscription et connexion, et tout refus se dit « ce n'est pas le bon mot de passe » (écart de réalisation accepté).

## D-044 — Retours haptiques généreux (2026-11-06)

- Décision (Thomas) : chaque geste a un retour haptique franc (toucher, maintien, dépôt, lancer, réception par le souffle).
- Conséquences : règle ajoutée à `CLAUDE.md` §3 ; à appliquer aux gestes des phases suivantes.

## D-045 — Langue de l'app réglable dans Android (précise D-011) (2026-11-06)

- Décision (Thomas) : Cooked déclare le français et l'anglais (`expo-localization`, `supportedLocales`) et apparaît dans Réglages > Applis > Langue ; sans réglage, la langue du téléphone s'applique.

## D-046 — Accessibilité : équivalents dans le code, vérification TalkBack à la main abandonnée (précise D-037) (2026-11-06)

- Contexte : en fin de Phase 1, TalkBack passe de bulle en bulle dans l'ordre de l'écran ; le parcours tas par tas n'a pas abouti. Thomas, voyant, ne testera pas TalkBack lui-même : l'accessibilité n'est pas prioritaire tant que l'app est faite pour lui.
- Décision (Thomas) : la règle de `CLAUDE.md` reste (chaque geste livré avec son action nommée, zones de 48 dp), mais la vérification manuelle avec TalkBack est abandonnée ; le parcours tas par tas est abandonné.
- Conséquences : **question ouverte pour la Phase 2** : vérifier la couche par un test automatique (rendu Jest) ou s'en tenir à la revue de code.

## D-047 — Phase 1 close (2026-11-13)

- Contexte : 10 étapes livrées (`docs/bilans/phase-1-realisation.md`), 98 tests Jest, CI verte ; checklist manuelle cochée sur le Pixel sauf TalkBack (D-046) ; chauffe sans régression en fin de phase, puis nouvelle référence avec D-039 et D-040.
- Décision : Phase 1 close par la session de réalisation, après une semaine d'usage par Thomas et ses retours (gouttes du souffle à la couleur du produit, langue de l'app dans Android, gluant).
- Conséquences : écarts de réalisation acceptés : la démo de `dev` reprend les 40 bulles de l'écran-banc (`pnpm demo:reset`) ; les réserves du catalogue sont un choix de l'agent ; le souffle rebondit et vibre en recevant une bulle ; voile sombre pendant la saisie. Dette reprise dans `docs/roadmap.md`.

## D-048 — Choix des plats : fonctions pures en attendant l'IA (2026-11-13)

- Contexte : dans la maquette, chaque moment sert trois plats fixes (`deckByMoment`), quel que soit le frigo. En prod, le frigo est réel.
- Options : règles pures sur le vrai frigo · decks fixes du seed · decks fixes réordonnés par le frigo
- Décision (Thomas) : **fonctions pures**, testées en Jest, sur le vrai frigo (`items`) : d'abord les plats qui **sauvent un produit orange** (à finir sous 2 jours), puis ceux dont Thomas a **le plus d'ingrédients**, et ainsi de suite ; puis les variantes. L'IA prendra le relais en Phase 4.
- Conséquences (recommandation de l'agent pour « et ainsi de suite », à corriger si besoin) :
  - `rankDeck` dans `src/features/dish/logic/`, sans React ni Convex : 1. sauve un produit orange (le plus urgent d'abord) ; 2. moins d'ingrédients manquants ; 3. recette marquée pour le moment courant (`moments`, tirés de `deckByMoment` pour le seed) ; 4. ordre stable (clé) ;
  - un ingrédient est présent s'il existe un item `have` de même `catalogKey` (D-032) ; les recettes ne nomment leurs ingrédients principaux que par `catalogKey` ;
  - la variété (plat cuisiné récemment, `lastCookedAt`) arrive avec la cuisine en Phase 3, les goûts et interdits avec l'IA en Phase 4.

## D-049 — Deck : 1 à 3 plats selon le frigo, jamais vide (2026-11-13)

- Contexte : handoff/docs/00, « combien de plats au maximum ? ». La maquette en montre trois (noyau et deux satellites) et ressert la même fournée une fois tout poussé.
- Options : 3 puis les suivants du classement · 3 puis la même fournée · 1 à 3 selon le frigo ; puis le seuil : ≤ 2 manquants · ≤ 1 manquant · deck vide possible
- Décision (Thomas) : **1 à 3 plats selon le frigo**. Un plat entre dans le deck s'il lui manque **au plus 2 ingrédients**. Le deck n'est **jamais vide** : si aucun plat ne passe, le mieux classé s'affiche seul. Thomas vise une centaine de recettes, puis des variantes infinies avec l'IA.
- Conséquences :
  - les ingrédients manquants sont des gouttes pâles accrochées au plat ; le bandeau dit ce qui manque ;
  - quand tous les plats du deck sont poussés, le classement sert les suivants ; quand toute la base a été poussée pour ce moment, la liste des plats poussés se vide (« Nouvelle fournée. », comme la maquette) ;
  - seul cas sans noyau : **aucune recette dans la base** (`prod` avant l'import de D-054). Le bandeau le dit avec chaleur, sans jargon.

## D-050 — Plat poussé : écarté jusqu'au moment suivant, gardé sur le téléphone (2026-11-13)

- Options : écarté jusqu'au moment suivant, sur le téléphone · en mémoire seulement · table Convex `suggestions`
- Décision (Thomas) : un plat poussé sur le côté **reste écarté jusqu'au moment suivant**, même si l'app est relancée. Gardé sur le téléphone (MMKV), par date et moment.
- Conséquences : **pas de table `suggestions`** (handoff/docs/06) en Phase 2 ; le deck se calcule sur le téléphone ; rien n'est appris d'un plat poussé (l'IA s'en chargera peut-être en Phase 4).

## D-051 — Humeurs : Flemme, Léger, Gourmand (2026-11-13)

- Contexte : handoff/docs/00, « les humeurs proposées ». Celles du handoff : Flemme totale, Plus léger, Patate douce, chacune liée à une recette fixe.
- Options : les trois du handoff · Flemme, Léger, Réconfort · au choix de Thomas
- Décision (Thomas) : **Flemme, Léger, Gourmand** pour l'instant. À terme, ces pastilles seront **proposées par l'IA** (un produit à finir peut devenir une humeur, comme « Patate douce » dans le handoff), mais d'ici là ces trois-là suffisent.
- Conséquences (recommandation de l'agent) :
  - chaque recette porte des étiquettes d'humeur (`moods` : `lazy`, `light`, `indulgent`, D-010) ; glisser une humeur dans le noyau, ou la toucher, met au centre la recette la mieux classée qui porte cette étiquette (même seuil que D-049, repli sur la mieux classée de l'étiquette) ;
  - une humeur prend la couleur de la recette qu'elle amènerait (une couleur a toujours un sens physique) ; une humeur sans aucune recette étiquetée n'apparaît pas ;
  - libellés fr et en à écrire (par exemple « Flemme », « Léger », « Gourmand » ; « Lazy », « Light », « Indulgent »).

## D-052 — Recettes : table Convex `recipes`, Convex fait foi (précise D-005) (2026-11-13)

- Contexte : les recettes changeront sans cesse : corrections (« pour la quiche, 200 °C, en bas du four »), nouvelles recettes (« ajoute le tiramisu »), recettes modifiées à la volée quand on change un ingrédient au dernier moment. Dans l'app, chaque correction demanderait un nouvel APK. D-005 limite le hors ligne à `items`.
- Options : Convex fait foi · fichier JSON du repo poussé vers Convex · (écarté après la réponse de Thomas : fichier de données dans l'app, comme le catalogue D-032)
- Décision (Thomas) : **table Convex `recipes`, qui fait foi**, sur `dev` et `prod`. La base est importée une fois par script ; ensuite on corrige directement dans Convex (par script depuis une session, puis par l'IA en Phase 4).
- Conséquences :
  - **cache MMKV en lecture** des recettes, pour que le plat (et la cuisine en Phase 3) marche hors ligne et au démarrage sans réseau (D-036). Ajouter un ingrédient manquant aux courses passe par la file existante d'`items` ; les recettes elles-mêmes ne s'écrivent pas hors ligne ;
  - l'historique des recettes n'est plus dans git ; un export de sauvegarde (`pnpm recipes:export`) est recommandé, non demandé ;
  - champs proposés (noms anglais, D-010) : `userId`, `key` (identifiant stable), `locale`, `title`, `short`, `hook`, `moments`, `moods`, `uses` (`catalogKey` des ingrédients principaux), `variantKey` optionnel, couleurs (`aura`, `aura2`, `ink`, dégradé en arrêts et positions pour Skia, au lieu de la chaîne CSS du seed), `steps` au format du chef d'orchestre de handoff/docs/06 (`visual` en anglais : `pot`, `rice`, `pan`, `cooker`, `oven`, `board`, `bowl`, `plate`), `lastCookedAt` optionnel (Phase 3), `updatedAt`. Plus de champ `missing` : ce qui manque se calcule depuis le frigo (D-048) ;
  - `cookSessions` (Phase 3) pourra référencer la recette par son identifiant Convex ;
  - un changement du schéma n'atteint `prod` qu'au build suivant de Cooked (D-060) : l'import des recettes sur `prod` attend la première livraison de la Phase 2.

## D-053 — Langue des recettes : une seule, celle où elle naît (précise D-011) (2026-11-13)

- Contexte : l'interface est fr et en (D-011) ; le Pixel de Thomas est en anglais.
- Options : les deux langues, toujours · une seule, celle du moment · français seulement
- Décision (Thomas) : **une seule langue par recette**, celle dans laquelle elle est écrite, comme le « pourquoi » d'une bulle (D-033). Elle ne se retraduit pas.
- Conséquences : champ `locale` sur chaque recette ; tout ce qui entoure la recette (bandeau, raison calculée, noms des ingrédients tirés du catalogue, consignes) suit la langue du téléphone ; **une recette écrite en français s'affiche en français sur le Pixel réglé en anglais** (à garder en tête en lançant la session recettes) ; les recettes de démo de `dev` sont chargées dans la langue de l'appareil qui joue la démo (comme D-034), donc l'agent traduit les 14 recettes du seed en anglais pour l'adaptateur.

## D-054 — Base de recettes : session dédiée avec Thomas ; le seed reste une donnée de test (2026-11-13)

- Contexte : le seed a 14 recettes ; Thomas en vise une centaine. Ses accroches affirment des choses sur un frigo fictif (« Tes blancs de poulet sont à finir demain »).
- Options : l'agent en propose et Thomas valide · les 14 du seed seulement · Thomas fournit ses recettes
- Décision (Thomas) : **une session spéciale** construira avec lui la base de recettes (la base d'abord, elle évoluera), au format attendu par Cooked. Les recettes du seed sont des **données de test** : démo sur `dev` seulement ; **`prod` démarre sans recette** (D-034).
- Conséquences : la Phase 2 fixe le format (validateur Convex et fonction de validation pure testée en Jest) et le script d'import, pour que l'orchestrateur puisse lancer cette session dès l'étape 4 du plan ; la session recettes ne touche pas au code de l'app ; les ingrédients d'une recette absents du catalogue (l'huile d'olive, par exemple, que Thomas a toujours) posent la question d'ajouter des produits au catalogue, qui est dans l'app (voir les questions ouvertes).

## D-055 — La raison du plat vient du vrai frigo (2026-11-13)

- Contexte : sous le noyau, le copilote dit pourquoi il propose ce plat. Dans le seed, cette phrase est écrite dans la recette.
- Options : accroche intemporelle + raison calculée du frigo · texte de la recette seul
- Décision (Thomas) : **raison calculée par l'app** depuis le frigo réel ; la recette ne garde qu'une **accroche toujours vraie** (« Une seule poêle. »).
- Conséquences : `dishReason` pure (Jest, fr et en, sans tiret cadratin) : un produit orange à sauver (« Ton poulet est à finir demain. »), tout est là, ou ce qui manque ; le copilote dit d'où il le sait (le bandeau, au toucher d'une goutte, reprend le `why` de l'item) ; les accroches qui parlent de l'historique (« Change du curry de la semaine dernière ») attendent `lastCookedAt` (Phase 3) ou l'IA.

## D-056 — Toucher le plat en Phase 2 : il frémit, la cuisine arrive en Phase 3 (2026-11-13)

- Options : rien de nouveau · une lecture simple des étapes
- Décision (Thomas) : toucher (ou tirer vers le bas) le noyau **le fait frémir**, et le bandeau dit avec chaleur que la cuisine arrive bientôt. Tout le reste du plat marche.
- Conséquences : la vue cuisine est conçue en entier en Phase 3 ; les étapes sont déjà stockées au bon format (D-052) ; la consigne de gestes du plat ne promet pas encore « touche pour cuisiner ».

## D-057 — Points du plat : frigo seul jusqu'à la Phase 6 (2026-11-13)

- Options : frigo seul · frigo et mémoire, mémoire muette
- Décision (Thomas) : **un seul point, le frigo** (toucher, ou tirer vers le centre au-delà de 90 px, portail). Le point mémoire apparaît avec l'écran mémoire, en Phase 6.
- Conséquences : mise en page un peu différente de la capture 01 ; le portail (disque de la couleur du frigo, 560 ms) et le point qui grossit en suivant le doigt (×3,4, capture 09) sont à construire.

## D-058 — Le scrub de l'heure reste dans Cooked (remplace un report de handoff/docs/09) (2026-11-13)

- Contexte : handoff/docs/09 voulait le scrub de l'heure (glisser l'heure en haut à gauche pour simuler la journée) derrière un mode développeur.
- Options : dans Cooked dev seule · paramètre `?hour=` seul ; puis le retour : seul après un temps · au relâcher · jamais tout seul
- Décision (Thomas) : **gardé aussi en prod** : il sert à se projeter sur le plat du soir, et il est discret. **Retour à l'heure réelle tout seul** : sans toucher l'écran pendant 30 s, ou en quittant le plat, la lumière glisse vers l'heure réelle ; toucher l'heure y revient tout de suite.
- Conséquences : la lumière, le moment, le deck et le bandeau suivent l'heure simulée ; les plats poussés restent rangés sous leur vrai moment (D-050) ; le geste part de l'heure, pas du vide, donc il ne contredit pas « gauche-droite = pages » ; équivalent accessible : élément réglable (`accessibilityRole="adjustable"`, ± 30 min) et action « revenir à maintenant » ; le délai de 30 s vit dans `src/design/` ; le paramètre `?hour=` reste pour les mesures.

## D-059 — Accessibilité : actions tirées de fonctions pures, testées en Jest (tranche D-046) (2026-11-13)

- Options : Jest sur la logique · rendu Jest (RNTL) · revue de code seule
- Décision (Thomas) : **Jest sur la logique**. Les actions nommées de chaque élément de matière (plat, satellite, humeur, goutte accrochée, bulle du champ, point, heure) sont produites par une fonction pure, et un test vérifie que chaque geste a son action et que chaque libellé existe en fr et en.
- Conséquences : pas de nouvelle dépendance (pas de `@testing-library/react-native`) ; le test ne prouve pas que le composant branche bien les actions : cela reste à la revue de code ; le champ du frigo et du magasin est repris dans ce test (rattrapage de la Phase 1).

## D-060 — Déployer `prod` à la livraison de Cooked, comme geodoku (tranche la dette de déploiement) (2026-11-13)

- Contexte : rien n'automatise le déploiement de `prod` ; une build `prod` en avance sur ses fonctions a déjà fait planter l'app. geodoku déploie son Convex au build Vercel : `convex deploy --cmd …` avec une `CONVEX_DEPLOY_KEY` propre à chaque environnement.
- Options : job CI sur `main` quand `convex/` change · l'agent en fin d'étape · à la main ; puis la voie de geodoku proposée par Thomas
- Décision (Thomas) : **la manière classique, comme geodoku** : la mise en production de Cooked (build EAS `preview`) **déploie d'abord `prod`**, avec une `CONVEX_DEPLOY_KEY` de production.
- Conséquences :
  - **Thomas** crée la clé de déploiement de `prod` sur le tableau de bord Convex et la pose en variable secrète de l'environnement EAS `production` (l'agent ne manipule pas de secret) ;
  - le build `preview` lance `convex deploy` avant de compiler, seulement si la clé est présente (les builds `development` et les releases locales ne déploient rien) ; le mécanisme exact (script de build EAS ou commande d'enveloppe) est laissé à la réalisation ;
  - fonctions et APK de `prod` avancent ensemble ; `dev` reste poussé par `convex dev` ;
  - corriger des **données** (recettes) ne demande aucun déploiement.

## D-061 — Région de `prod` : gardée (2026-11-13)

- Contexte : l'URL de `prod` (`uncommon-spaniel-126.convex.cloud`) n'a pas de suffixe de région, donc très probablement US ; `dev` est en Irlande. geodoku a déjà basculé en Europe (`docs/bascule-europe.md`).
- Options : recréer en Irlande maintenant · garder · vérifier d'abord
- Décision (Thomas) : **on garde** `prod` telle quelle.
- Conséquences : environ 100 ms de plus par aller-retour, masqués par le cache hors ligne ; si cela change un jour, la méthode de geodoku s'applique (`convex deployment create … --type prod --region eu`, nouvelle clé de déploiement, données exportées puis importées).

## D-062 — Cooked est l'interface d'un agent IA (précise D-048, D-051, D-055) (2026-11-14)

- Contexte : pendant la session recettes, Thomas remet en cause le cap hérité du handoff, une app « viable sans IA » à laquelle on ajoute l'IA en Phase 4. Ses mots : « ça n'a strictement aucun intérêt sans IA cette app […] le but est que tout bouge, soit éditable, c'est une espèce d'interface pour un agent IA ». Frictions concrètes : catalogue figé dans l'APK (D-032), ingrédients en texte libre, règles du plat présentées comme définitives.
- Options : garder le cap « viable sans IA » · données prêtes pour l'agent, agent plus tôt (proposé par l'orchestrateur)
- Décision (Thomas) : **Cooked est l'interface d'un agent.** Toute donnée est structurée, Convex en fait foi, l'agent peut la lire et la modifier, et elle reste lisible hors ligne par un cache. La forme (matière, gestes, souffle) ne change pas.
- Conséquences :
  - les règles fixes déjà écrites (`rankDeck`, matcher, `dishReason`, humeurs, `validateRecipe`) restent, avec un autre rôle : **filet hors ligne**, **outils** que l'agent appelle et **garde-fous** qui valident ce qu'il écrit ; « en attendant l'IA » ne veut plus dire « en attendant de les remplacer » ;
  - les minuteurs et le chef d'orchestre restent déterministes (handoff/docs/07 §1) : un minuteur ne dépend jamais d'un modèle ;
  - toute nouvelle donnée est conçue éditable par l'agent : pas de liste figée dans l'APK, pas de texte libre là où une structure sert.

## D-063 — Catalogue : table Convex `products` (remplace D-032) (2026-11-14)

- Contexte : D-032 livrait le catalogue dans l'app ; « chorizo » ou « haricots verts » ne pouvaient pas exister sans nouvel APK, et une recette ne pouvait pas les nommer.
- Décision (Thomas, avec D-062) : **table Convex `products`**, qui fait foi, amorcée avec le catalogue actuel (bilingue, mots-clés dans les deux langues, rayon, couleur, conservation), gardée en cache MMKV comme `recipes`.
- Conséquences :
  - le matcher reste une fonction pure, hors ligne, appliquée au cache ;
  - un mot inconnu crée un **produit** (en épicerie, comme aujourd'hui) que l'agent complète ensuite (rayon, couleur, conservation, recettes liées) ; hors ligne, l'item garde son texte et le produit se crée à la synchronisation ; le détail est laissé à la réalisation, au plus simple ;
  - `catalogKey` devient la clé d'un produit de la table ; les items existants gardent leur clé ;
  - ajouter un produit ne demande plus d'APK.

## D-064 — Recettes : ingrédients structurés, nombre de repas propre à chaque recette (précise D-052) (2026-11-14)

- Contexte : les ingrédients d'étape sont du texte libre (« riz · 75 g ») ; Thomas compte en repas (1, 2 ou 4), pas en personnes.
- Décision (Thomas, avec D-062, corrigée le même jour) : chaque recette indique **son propre nombre de repas** (`meals`), comme un livre de recettes (« une quiche c'est une quiche, c'est pour 2 ou 3 repas ») ; pas de règle « une recette = X repas ». Elle porte une liste d'**ingrédients structurés** : produit (`catalogKey`), quantité et unité **pour ce nombre de repas** ; l'app recalcule les quantités au choix de 1, 2 ou 4 repas ; les étapes y renvoient au lieu de les recopier en texte ; `uses` (ingrédients principaux, D-048) se déduit de cette liste.
- Conséquences :
  - les placards toujours là (huile, sel, épices) peuvent être des produits marqués comme tels, sans compter comme manquants ; le détail est laissé à la réalisation ;
  - le choix de 1, 2 ou 4 repas et son geste se décident avec la phase cuisine ; le format, lui, est prêt dès maintenant ;
  - `validateRecipe`, l'import et les 14 recettes de démo passent au nouveau format ; les 7 recettes de Thomas (session recettes) sont réécrites dans ce format, puis importées sur `prod`.

## D-065 — Ordre des phases : l'agent avant la cuisine (2026-11-14)

- Décision (Thomas, avec D-062) : la **Phase 3 devient l'agent** : par le souffle, il reconnaît et complète un produit inconnu, écrit ou corrige une recette, propose un plat ; Claude et Gemini y sont comparés sur banc et Thomas choisit sur les chiffres, comme prévu (budget D-008). La cuisine et le chef d'orchestre deviennent la **Phase 4**. Voix et photo (5), mémoire et finitions (6) ne bougent pas.
- Conséquences : les renvois « l'IA en Phase 4 » des décisions antérieures (D-031, D-048, D-051, D-027…) se lisent désormais « l'agent en Phase 3 » ; ceux qui visent la cuisine en Phase 3 (D-056, `lastCookedAt`) se lisent « Phase 4 ».

## D-066 — Phase 2 : étape « produits et ingrédients structurés » avant l'écran du plat (2026-11-14)

- Contexte : l'étape 5 (logique du plat, `b7e447f`) était déjà poussée quand D-062 a été prise ; l'étape 6 (écran du plat) a commencé.
- Décision (Thomas) : une étape **5b** s'ajoute à la réalisation de la Phase 2 : table `products` et son cache (D-063), ingrédients structurés (D-064), adaptation de `rankDeck` et des gouttes accrochées, démo et import au nouveau format. Elle passe avant la fin de l'étape 6, dans l'ordre que la session de réalisation juge le plus simple vu son travail en cours.
- Conséquences : la session recettes réécrit ensuite les 7 recettes au nouveau format et les importe sur `dev`, puis sur `prod` avec l'accord de Thomas, après le build `preview` qui crée la table `products`.

## D-067 — Plus d'accroche sur les recettes (remplace en partie D-055) (2026-11-15)

- Contexte : en testant ses recettes sur Cooked dev, Thomas ne voit pas l'intérêt de l'accroche (`hook`) affichée sous le plat. Ses mots : « seuls les ingrédients manquants ou la justification par rapport au frigo devraient être affichés dessous, vire-moi la notion d'accroche ».
- Décision (Thomas) : **la notion d'accroche disparaît.** Sous le plat, seulement la raison calculée du frigo (`dishReason`, D-055) et les ingrédients manquants.
- Conséquences : `hook` sort de `recipeFields`, de `validateRecipe`, des recettes de démo, de l'import, de l'écran du plat, de `docs/recettes.md` et du glossaire ; la session recettes réimporte les 7 recettes de Thomas sans accroche une fois le format changé.

## D-068 — Phase 2 close, et choix techniques de sa réalisation (2026-11-15)

- Contexte : 9 étapes livrées, plus l'étape 5b (D-066) et D-067 (`docs/bilans/phase-2-realisation.md`) ; 165 tests Jest ; checklist manuelle cochée sur le Pixel, sauf la non-régression de chauffe du frigo ; chauffe du plat +3,2 °C en 10 min, 120 Hz sans image perdue (sous la référence D-040).
- Décision : Phase 2 close par la session de réalisation, Thomas ayant testé ses recettes sur Cooked dev pendant la phase ; à corriger par Thomas s'il ne la considère pas validée.
- Choix techniques de la réalisation, retenus :
  - la table `products` n'a pas de `userId` (un seul compte, D-035) ; `products:seed` n'ajoute que les clés absentes et tourne au build `preview` après le déploiement de `prod` ;
  - un mot inconnu devient un produit côté Convex : `items:create` cherche un produit par nom ou mot-clé normalisé, sinon le crée en épicerie, y compris pour une écriture rejouée hors ligne ;
  - un fichier d'import contient `{ products, recipes }`, validé contre les produits de Convex et du fichier ; une variante est dans le même fichier ;
  - les listes `items`, `recipes` et `products` rendent `null` tant que la session n'est pas confirmée ;
  - les plats poussés sont gardés par moment daté (`2026-11-14:evening`), la nuit après minuit garde la date de la veille.
- Écarts acceptés : le souffle du plat est vivant mais renvoie à l'agent (Phase 3), la saisie reste au frigo ; chuchotements par moment toujours vrais au lieu de ceux de la maquette ; « Pour {plat} » comme pourquoi d'un ingrédient ajouté depuis le plat ; le point du frigo vit dans la matière du plat ; humeur qui amène le plat déjà au centre : le bandeau le dit ; `meals` des recettes de démo choisi par l'agent. Dette reprise dans `docs/roadmap.md`.

## D-069 — « Chez toi » : le souffle ajoute là où tu es, la maison rangée par endroit (2026-11-15)

- Contexte : en entrant son stock au souffle sur Cooked dev (session recettes), Thomas constate que taper un produit sur la page du frigo l'ajoute à la liste du magasin, et que les bulles y sont rangées par rayon du magasin.
- Décision (Thomas) :
  - **le souffle ajoute là où tu es** : sur la page de la maison, taper un produit le crée chez toi (`state: "have"`, `source: "told"`, « tu me l'as dit le 15/11 », date de conservation comme au rangement, D-031) ; au magasin, rien ne change ; racheter depuis la maison passe par les gestes existants (D-028) ou, en Phase 3, par l'agent (« il faut racheter des lentilles ») ;
  - la page « Ton frigo » devient **« Chez toi » / « At home »**, en paire avec « Au magasin » ;
  - ses bulles se regroupent **par endroit de la maison** : Frigo, Placard, Épices & sauces, Corbeille, Ménage & salle de bain ; le magasin garde ses rayons (D-030) ;
  - les placards (`staple`) restent tous visibles, en **petites bulles serrées** avec leur niveau, comme une étagère ; les bulles fraîches restent grosses ; aucun nouveau geste ;
  - toucher une goutte du souffle vide le champ de saisie.
- Conséquences :
  - l'endroit est une donnée du produit, distincte du rayon : champ `place` (`fridge`, `cupboard`, `spices`, `basket`, `household`), rempli par l'import et complété par l'agent (D-062, D-063) ; la session recettes classe les produits de `dev` une fois le schéma prêt ;
  - D-034 (fausses courses pour remplir son frigo) n'a plus lieu d'être ;
  - un produit tapé chez toi alors qu'il est déjà sur la liste **passe chez toi et quitte la liste**, comme acheté (Thomas, 2026-11-15) ;
  - **un seul endroit par produit**, que l'agent corrige ; un item ne change pas d'endroit, pas de nouveau geste (Thomas, 2026-11-15) ;
  - réalisé dans une petite session avant la Phase 3 (Thomas, 2026-11-15).

## D-070 — Clé `pasta` au lieu de `penne` (2026-11-15)

- Contexte : le produit `penne` s'affiche « Pâtes » / « Pasta » sur `dev` depuis la session recettes (données seulement) ; le catalogue de départ (`convex/seed/catalog.ts`) dit encore « Penne ».
- Décision (Thomas) : **la clé devient `pasta`**, avec les noms « Pâtes » / « Pasta » et les mots-clés penne, spaghetti, etc.
- Conséquences : catalogue de départ, recettes de démo et tests passent à `pasta` ; les items, recettes et produits existants de `dev` et de `prod` qui portent `penne` sont migrés, sans perte ; fait dans la session « Chez toi » (D-069).

## D-071 — « Chez toi » livré : écarts confirmés et choix techniques (2026-11-16)

- Contexte : D-069 et D-070 réalisés (`docs/bilans/chez-toi-realisation.md`, commits `68d1306` à `da66d69`), validés par Thomas ; 178 tests Jest ; chauffe sur « Chez toi » +3,6 °C en 10 min, 125 img/s sans image perdue, sous la référence D-040 (mesurée sur les 13 items de Thomas sur `dev`, pas sur la démo de 40 bulles) ; builds `preview` et `development` installés.
- Écarts confirmés par Thomas :
  - chez toi, une bulle déposée sur un autre tas rentre dans le sien (un endroit par produit) ; au magasin, ce geste change toujours le rayon ; l'action TalkBack « ranger en… » n'existe plus chez toi ;
  - **le non-alimentaire acheté se range chez toi**, dans Ménage & salle de bain, sans date, au lieu de disparaître (modifie D-027) ;
  - retaper chez toi un produit déjà chez toi crée une deuxième bulle (un deuxième paquet) ; à revoir avec l'agent si ça gêne ;
  - le bandeau d'un achat dit l'endroit (« Oignons → corbeille. À finir mardi. »).
- Choix techniques retenus :
  - `place` est facultatif dans le schéma, complété par `products:seed` (endroit du catalogue de départ, sinon d'après le rayon : frais → frigo, épicerie → placard, non-alimentaire → ménage) ; un mot inconnu va au placard ;
  - chez toi, un tas par endroit ; au magasin, un tas par rayon ; tailles des tas dans `POOL_LAYOUT.home` ;
  - `products:renameKey` : migration générique et rejouable d'une clé de produit (produit, items et recettes, ingrédients et renvois des étapes) ;
  - `toldAtHome` (fonction pure) : un produit listé tapé chez toi met à jour son item au lieu d'en créer un ;
  - les actions TalkBack des bulles sont produites par `fieldA11y.ts` et testées en Jest (solde la dette d'accessibilité du champ de la Phase 2).

## D-072 — Première base de recettes (session recettes, D-054) (2026-11-16)

- Contexte : session recettes du 14 au 16 novembre (`docs/bilans/recettes.md`) ; ses questions de fond sont devenues D-062 à D-067, D-069 et D-070.
- Décisions (Thomas) :
  - **langue** : les recettes de Thomas sont écrites en français (`locale: "fr"`), affichées en français même sur le Pixel en anglais (D-053) ;
  - **première base** : 7 plats qu'il cuisine vraiment les soirs sans énergie (pâtes chorizo-crème et crème-fromages, quiche lorraine pour 3 repas, lentilles-saucisses, poulet curry-coco, poulet miel-soja, steak et haricots verts) ; les autres s'ajouteront quand il y pensera ;
  - **pas de sauvegarde** du fichier d'import : Convex fait foi (les sauvegardes ponctuelles des migrations sont dans les notes partagées des sessions) ;
  - **les placards de Thomas** : 25 produits qu'il a « tout le temps » sont des placards (`staple`), jamais comptés comme manquants, y compris les féculents (pâtes, riz, lentilles) et le lait ; contrepartie acceptée : un placard vide ne se voit pas dans les recettes ;
  - des produits génériques sont précisés : `curry` → « Curry madras », `oil` → « Huile d'olive », `soy` → « Sauce soja salée » à côté de `sweetSoy`.
- Conséquences : `dev` et `prod` ont les mêmes 84 produits, chacun avec son endroit, et les 7 recettes (importées sur `prod` par Thomas le 2026-11-16, les permissions de la session ayant refusé la commande) ; le stock du moment de Thomas n'est que sur `dev`, il le saisira dans Cooked ; reste à vérifier le deck sur le téléphone.

## D-073 — Plus de texte de remplissage, plus de consignes de gestes (2026-11-16)

- Contexte : après quelques jours d'usage, Thomas : « C'est une app pratique, pas esthétique » ; « 3 à prendre, dans l'ordre des rayons » « n'apporte STRICTEMENT rien » ; les consignes au-dessus de l'agent sont « un peu longues ou pas assez discrètes » (`docs/bilans/correctifs-realisation.md`).
- Décision (Thomas) :
  - **un texte qui n'apporte pas d'information ne s'affiche pas** : plus de compte sous les tas, plus de « x à prendre » ni « tout est pris », plus de voix des moments sur le plat, plus de phrase d'aide à la saisie ; le bandeau se tait quand il n'a rien à dire ; les réponses aux gestes se raccourcissent (« Crème : fini. ») ;
  - restent : le pourquoi des bulles, les échéances, les réponses aux gestes, la connexion et les erreurs ; le compte des tas reste pour TalkBack ;
  - **plus aucune consigne de gestes** sur le plat, chez toi et au magasin ; un **tuto interactif à l'accueil** viendra bien plus tard ; il remplace les consignes apprises après trois usages.
- Conséquences : `fridgeWhisper` et `dishWhisper` peuvent ne rien dire, `storeWhisper` n'existe plus ; tout nouveau texte doit porter une information.

## D-074 — « Le souffle » s'appelle « l'agent » (2026-11-16)

- Contexte : Thomas ne voyait pas le rapport avec un souffle, « c'est juste une grosse bulle d'interaction » ; « techniquement c'est ici qu'on interagira avec lui ».
- Décision (Thomas) : la bulle du bas s'appelle **l'agent** (code `agent` : `AgentInput`, `AgentCanvas`, `fromAgent`…) ; la grammaire est inchangée (toucher = écrire, maintenir = parler, elle reçoit les bulles ; déposer vers elle = vers toi, D-026).
- Conséquences : les décisions et bilans passés gardent « souffle » ; `breathe` reste le verbe de la respiration de la matière ; le glossaire distingue la bulle (`agent` côté interface) de l'agent IA (Phase 3, côté Convex).

## D-075 — Un seul point de navigation et un seul portail, dans les deux sens (2026-11-16)

- Contexte : du plat, tirer le point « chez toi » au milieu de l'écran ouvre un portail (D-057) ; de chez toi, le point du plat n'était qu'un dessin avec un toucher qui faisait descendre la feuille. Thomas : « ça devrait être même composant etc tout pareil ».
- Décision (Thomas) : **même point, même portail** du plat vers chez toi et de chez toi ou du magasin vers le plat : même place, geste, physique, seuils, dessin, haptique et action TalkBack ; toucher le point chez toi ouvre aussi le portail.
- Conséquences : `navSeed` (moteur) et `drawNavSeed` (dessin dans la toile de chaque écran, plus de seconde toile), jeton `NAV_SEED` ; le glisser vers le bas depuis le vide et le retour Android reviennent toujours au plat (D-026). La dette « portail du frigo vers le plat » est soldée.

## D-076 — Cadrage de la Phase 3, l'agent IA (2026-11-16)

- Contexte : questions de l'orchestrateur avant la session de décision de la Phase 3 (D-065).
- Décisions (Thomas) :
  - **périmètre d'abord** : l'agent comprend ce qu'on lui écrit (« j'ai fini la crème », « il faut racheter des lentilles », « j'ai acheté du jambon »), complète un produit inconnu (rayon, endroit, couleur, conservation) et écrit ou corrige une recette ; « c'est le cœur ». Proposer les plats selon les goûts et retenir les goûts viennent plus tard ;
  - **modèle** : une **session d'évaluation** de la rapidité et des coûts compare Claude Haiku 5.5, Claude Sonnet 5.5, Gemini 3.8 Flash et Gemini 4 Hydrogen ; Thomas penche pour Haiku ou Hydrogen, il choisit sur les chiffres ;
  - **autonomie** : comme les agents actuels, ce dont il est sûr, il le fait tout de suite ; pour les gros changements, il demande confirmation ;
  - **échanges** : une instruction bien comprise s'exécute, avec une réponse, et l'échange s'arrête ; si l'agent n'a pas compris, a besoin d'une précision ou a une question, il peut enchaîner et demander ; la forme (sans boîte de chat, D-073) est à trancher dans la session de décision ;
  - **la voix vient en Phase 3** (maintenir l'agent pour parler), pour pouvoir tester l'agent ; elle quitte la Phase 5, qui garde la photo de ticket ;
  - **budget** : 10 € par mois maintenu (D-008), à revoir selon les modèles retenus.

## D-077 — Modèle : Gemini 4 Hydrogen, sans banc (remplace l'évaluation de D-065 et D-076) (2026-11-16)

- Contexte : D-076 prévoyait une session d'évaluation de Claude Haiku 5.5, Claude Sonnet 5.5, Gemini 3.8 Flash et Gemini 4 Hydrogen. Le comparatif apporté par Thomas retient `gemini-4-hydrogen` avec `thinking_level: "low"`. C'est le seul des quatre qui comprend l'audio en natif : la voix et la compréhension tiennent en un seul appel. Claude n'accepte pas l'audio en entrée et demanderait un service de transcription à part. Chiffres du comparatif, à vérifier : 1,50 $ / 7,50 $ par million de jetons (entrée / sortie), audio à 25 jetons par seconde, environ 0,002 $ par commande vocale de 10 s, moins de 1 $ par mois à 15 demandes par jour. Le niveau de réflexion par défaut (`high`) est facturé au prix de la sortie.
- Options : Hydrogen par défaut avec un banc de vérification · Hydrogen tranché, sans banc · comparaison complète des 4 ; puis Gemini seul · Gemini et Claude pour le texte
- Décision (Thomas) : **Gemini 4 Hydrogen, tranché, sans banc ni session d'évaluation.** **Gemini seul** derrière `structured()` : pas d'adaptateur Claude tant qu'il ne sert à rien.
- Conséquences :
  - le nom du modèle est dans une variable d'environnement Convex (`AGENT_MODEL`) : changer de version Gemini ne demande ni APK ni déploiement ;
  - **Thomas** génère une clé **au niveau payant** (pas le niveau gratuit d'AI Studio) et la pose en `GEMINI_API_KEY` dans les variables d'environnement Convex de `dev`, puis de `prod` avant la livraison ; l'agent de code ne manipule jamais la clé (D-007) ;
  - `thinking_level: "low"` partout. Pour l'écriture de recettes, on ne le relève que si `validateRecipe` échoue souvent (voir les questions ouvertes) ;
  - au début de la réalisation, les tarifs et l'identifiant exact du modèle sont vérifiés sur ai.google.dev et reportés dans le calcul du coût (simple lecture, pas un banc) ;
  - la Phase 3 de la roadmap perd sa « session d'évaluation ».

## D-078 — Architecture : une action Convex, des sorties structurées, zod isolé dans `convex/agent/` (tranche la dette zod) (2026-11-16)

- Contexte : handoff/docs/07 §2 prévoyait des sorties structurées validées par zod ; geodoku s'en passe ; la dette « zod ou non » était ouverte.
- Options : zod dans `convex/agent/` · sans zod, JSON Schema écrit à la main · laisser les SDK des fournisseurs typer la sortie
- Décision (Thomas, avec son comparatif) : **zod (v4), isolé dans `convex/agent/`**. Un seul schéma par action : `z.toJSONSchema()` produit le schéma envoyé au modèle, et `safeParse()` valide la réponse, qui peut être incomplète malgré un statut 200 (troncature).
- Conséquences :
  - **le flux d'un appel** : action Convex `agent:ask`, puis `structured()`, puis `safeParse` de la liste d'actions, puis les règles métier des fonctions pures existantes (`validateRecipe`, `validateProduct`), puis l'exécution par des mutations internes, qui sont les outils de l'agent ;
  - **en cas d'échec** (zod ou règle métier) : **un seul nouvel essai**, avec le message d'erreur renvoyé au modèle, puis une réponse honnête dans le bandeau ;
  - **la réponse est une liste d'actions** : une phrase peut en porter plusieurs (« j'ai fini la crème et rachète du lait ») ;
  - **règles de schéma**, pour que Gemini accepte le schéma en mode strict :
    - `.nullable()` plutôt que `.optional()` : toutes les clés sont requises ;
    - `z.discriminatedUnion("type", …)` plutôt que `z.union()` ;
    - pas de `.min()`, `.max()` ni `.regex()` dans ce qui part au modèle ; ces contrôles restent dans les fonctions pures ;
  - Biome `noRestrictedImports` : `zod` interdit hors de `convex/agent/` (jamais dans l'app) ; l'app appelle l'agent par `src/data/` (D-012) ;
  - **le contexte envoyé à chaque appel** :
    - l'écran (plat, chez toi, magasin) et le plat au centre ;
    - les items vivants (état, clé, `clientId`) ;
    - les produits (clé, noms, rayon, endroit, placard) et les recettes (clé, titre) ;
    - la langue de l'app.
      La partie stable (consignes, schémas, produits) vient en tête, pour profiter du cache implicite de Gemini ;
  - les minuteurs restent déterministes (D-062) : aucun outil de l'agent ne touche à un minuteur.

## D-079 — Coût : compteur par appel, coupe-circuit à 10 € par mois (précise D-008) (2026-11-16)

- Options : 10 € par mois et 1 € par jour · 10 € par mois seulement · un plafond plus bas
- Décision (Thomas) : **un seul plafond, 10 € par mois**, comme D-008.
- Conséquences :
  - chaque appel est noté dans une table `agentCalls` : modèle, jetons (texte, audio, réflexion), coût en euros, latence, intention, réussite ou échec ;
  - avant chaque appel, l'action additionne le mois en cours. Au-delà de 10 €, l'agent IA se coupe : le bandeau le dit avec chaleur, sans jargon. Le pré-filtre local (D-084) et les gestes continuent de marcher. L'agent revient le mois suivant ;
  - la latence relevée dans `agentCalls` sert de mesure réelle, rapportée au bilan de réalisation ; il n'y a pas de seuil bloquant (D-077).

## D-080 — Forme des échanges : le bandeau répond, des gouttes pour répondre, un fil très court (2026-11-16)

- Contexte : D-073 interdit la boîte de chat et le texte sans information ; D-076 veut qu'une instruction comprise s'exécute puis que l'échange s'arrête, et que l'agent puisse enchaîner une question s'il en a une.
- Options (où répondre) : bandeau et gouttes · tout près de l'agent · matière seule ; (le fil) : tant que l'agent est ouvert · ouvert puis 2 min · un fil court gardé
- Décision (Thomas) :
  - **la réponse et la question de l'agent s'affichent dans le bandeau du haut**, une chose à la fois, comme les réponses aux gestes ; les effets se voient aussi sur la matière (la bulle part, arrive, change de tas) ;
  - **une question laisse l'agent ouvert**, avec des **gouttes de réponse** au-dessus de lui (« Frigo », « Placard ») ; répondre = toucher une goutte, ou écrire, ou parler ;
  - **le fil vit tant que l'agent est ouvert**, et **5 s après sa fermeture** : refermé par erreur puis rouvert dans les 5 s, on continue ; sinon, nouvel échange. Une instruction exécutée ferme le fil. Rien n'est gardé d'un échange à l'autre.
- Conséquences : le fil (dernières phrases et question en attente) vit sur le téléphone et repart avec l'appel suivant ; aucune table de conversation dans Convex. Chaque goutte de réponse a son action TalkBack (D-059) et un retour haptique (D-044).

## D-081 — Autonomie : seules les suppressions demandent confirmation (précise D-076) (2026-11-16)

- Options : recettes et suppressions demandent · seulement les suppressions · tout ce qui n'est pas un item
- Décision (Thomas) : **l'agent fait seul tout ce qui n'est pas une suppression** : items (fini, à racheter, acheté, j'en ai, retiré de la liste, courses finies, date corrigée), produits (complétés, corrigés), recettes (écrites, corrigées). **Il demande confirmation pour supprimer un produit ou une recette.** Un item fini ou retiré n'est pas une suppression.
- Geste de confirmation (Thomas, **revu après la maquette 02**, qui proposait l'inverse) :
  - le changement prend forme dans une **goutte de confirmation**, qui sort de l'agent et lui reste reliée par un fil de gluant (pour une recette, une petite bulle de plat) ; le bandeau dit ce qu'elle fera ;
  - **oui, supprimer** = **toucher la goutte ou la jeter** : le fil casse, la suppression se fait (« jeter = enlever » reste vrai) ;
  - **non, garder** = **toucher en dehors, ou toucher l'agent** ; fermer l'agent garde aussi. Lecture de l'agent, à corriger si besoin : ramener la goutte sur l'agent garde aussi ;
  - on peut aussi le **dire ou l'écrire** (« oui », « vas-y », « non »), compris par le pré-filtre local, sans appel au modèle.
- Conséquences :
  - « Normalement la suppression ne sera pas une étape courante » (Thomas) : le geste reste simple, sans maintien obligatoire ;
  - dans une phrase qui mêle une suppression et d'autres actions, les autres s'exécutent tout de suite et la suppression attend son geste ;
  - **plusieurs suppressions dans une phrase** se confirment **l'une après l'autre**, une goutte à la fois (Thomas). Détail, recommandation de l'agent à corriger si besoin : toucher l'agent garde celle-ci et passe à la suivante ; toucher en dehors ou fermer l'agent garde toutes celles qui restent ;
  - garde-fou : un produit utilisé par une recette ne se supprime pas, et l'agent le dit.

## D-082 — Annulation : une goutte de retour globale (2026-11-16)

- Contexte : l'ombre de 5 s (jeter) ne se voit que sur la bonne page. « Si depuis l'accueil je dis que j'ai fini le lait, on ne voit pas l'animation depuis mon placard, ni l'ombre » (Thomas).
- Options : toucher la réponse dans le bandeau · une goutte de retour · (écartés : maintenir l'agent, qui sert à parler ; secouer, qui fait déjà réagir la matière, D-024)
- Décision (Thomas) : **une annulation globale de la dernière action de l'agent**, quelle qu'elle soit : items ajoutés à une liste, produit consommé, recette modifiée, etc. Elle prend la forme d'une **petite goutte de retour (« ↺ ») au-dessus de l'agent, pendant 10 s** après chaque action. La toucher annule toute l'action, sur n'importe quelle page.
- Conséquences :
  - un **journal `agentActions`** dans Convex garde, par action, l'état d'avant de chaque document touché. Annuler le restaure, y compris un item déjà purgé, recréé avec son `clientId`, et un produit ou une recette supprimés ;
  - la goutte suit aussi les ajouts traités par le pré-filtre local, pour une seule manière d'annuler ce qui passe par l'agent ;
  - **dire ou écrire « annule »** (« laisse tomber », « undo ») marche aussi, tant que la goutte est là, compris par le pré-filtre local sans appel au modèle (Thomas, 2026-11-16) ;
  - le bandeau dit « Annulé. » ; la goutte a son action TalkBack et son haptique ;
  - durée de 10 s dans `src/design/` (D-016) ;
  - **une seule goutte de retour, celle de la maquette 01**, sur tous les écrans : bleue, **sur l'épaule droite de l'agent**, nulle part ailleurs ; quand son temps passe, elle **rétrécit vers son centre** (pas vers le bas) (Thomas, après les maquettes, D-091).

## D-083 — Intentions de la première version (précise D-076) (2026-11-16)

- Décision (Thomas) : en plus de celles de D-076, la première version comprend **retirer de la liste**, **courses finies**, **questions sur le stock** et **supprimer un produit ou une recette**.
- Liste retenue (types d'actions en anglais, D-010 ; noms exacts laissés à la réalisation) :

  | Phrase                                                                 | Action                          | Effet                                                                 |
  | ---------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------- |
  | « j'ai fini la crème »                                                 | `finished`                      | item fini ; une réserve repart vide vers la liste (D-028)             |
  | « il faut racheter des lentilles », « mets du lait »                   | `toBuy`                         | sur la liste, sans doublon                                            |
  | « j'ai acheté du jambon », « j'ai des œufs »                           | `have`                          | chez toi, retiré de la liste s'il y était (D-069)                     |
  | « pas besoin de lait finalement »                                      | `removeFromList`                | retiré de la liste                                                    |
  | « j'ai fini mes courses »                                              | `shoppingDone`                  | tout le panier acheté et rangé chez toi                               |
  | « le jambon est ouvert depuis hier », « les œufs tiennent 4 semaines » | `setExpiry`                     | date de l'item ; conservation du produit si la phrase vaut en général |
  | « le chorizo, c'est au frigo »                                         | `updateProduct`                 | endroit, rayon, conservation, couleur, noms, placard                  |
  | « ajoute la recette du tiramisu »                                      | `writeRecipe`                   | nouvelle recette (D-085)                                              |
  | « pour la quiche, 200 °C en bas du four »                              | `editRecipe`                    | recette corrigée (D-085)                                              |
  | « supprime le kiwi », « enlève la recette du steak »                   | `deleteProduct`, `deleteRecipe` | après confirmation (D-081)                                            |
  | « il me reste du riz ? », « qu'est-ce qui est à finir ? »              | `answer`                        | réponse dans le bandeau, rien ne change                               |
  | phrase ambiguë                                                         | `ask`                           | question dans le bandeau, gouttes de réponse (D-080)                  |

- Conséquences : les phrases reconnues sont celles que la dette de la roadmap attendait (D-027, D-031, D-065). Un item touché par l'agent garde la source `told` et le pourquoi « tu me l'as dit le 16/11 », dans la langue de l'app (D-033).
- Hors périmètre, plus tard (D-076) : propositions selon les goûts, mémoire des goûts, humeurs proposées par l'agent, variantes générées, twist au dernier moment.

## D-084 — Pré-filtre local et hors ligne (2026-11-16)

- Options : pré-filtre et file d'attente · pré-filtre et refus honnête · tout à l'agent
- Décision (Thomas) :
  - **en ligne**, Entrée sur un **produit connu seul** (« lait ») l'ajoute tout de suite là où tu es, sans appeler le modèle, comme aujourd'hui ;
  - le pré-filtre comprend aussi « oui », « vas-y », « non » quand une confirmation attend (D-081), et « annule » tant que la goutte de retour est là (D-082) ;
  - le reste part à l'agent ;
  - **hors ligne**, une phrase n'est pas traitée : le bandeau dit qu'il faut du réseau et le texte reste dans le champ. Un mot seul s'ajoute comme aujourd'hui, et un mot inconnu devient un produit à la synchronisation (D-063). **Pas de voix sans réseau** : maintenir l'agent hors ligne le dit, explicitement (« c'est rare ») ;
  - **les gouttes de suggestion restent locales**, en ligne comme hors ligne (le matcher sur le cache des produits).
- Conséquences : `prefilter` est une fonction pure (fr et en, Jest), dans `src/features/agent/logic/`. Un « produit seul » est un texte qui correspond entièrement au nom ou à un mot-clé d'un produit ; « poulet fermier » part à l'agent. Rien n'est mis en file pour l'agent.

## D-085 — Recettes par l'agent : la bulle de plat, le portail, le contexte de l'écran (précise D-052, D-064) (2026-11-16)

- Contexte : il n'y a pas de vue des étapes avant la cuisine (Phase 4). L'agent proposait une lecture provisoire des étapes ; Thomas la refuse : « on ne va pas faire un état intermédiaire juste en attendant la vue cuisine ».
- Décision (Thomas) :
  - **l'agent connaît l'écran** : en cuisine (Phase 4), « c'est plutôt 45 min de cuisson » vise la recette et l'étape en cours ; sur le plat, une correction vise le plat au centre ; ailleurs, la recette est nommée ;
  - **écrire une recette** depuis n'importe quelle page (« ajoute la recette du tiramisu ») : l'agent réfléchit, l'enregistre, puis **le portail ramène au plat avec la recette au centre**, comme d'habitude (noyau, gouttes des ingrédients). Le bandeau dit la durée et l'équipement nécessaire ;
  - **corriger une recette qui n'est pas en cours** : même chose, la bulle de plat de cette recette arrive au centre ;
  - **toucher la bulle, ou l'amener vers l'agent, lance la cuisine** de cette recette ; de là, on l'édite comme le reste. En Phase 3, le plat frémit encore (D-056) jusqu'à la vue cuisine de la Phase 4.
- Conséquences :
  - l'agent produit une recette complète au format D-064 (ingrédients structurés, `meals`, étapes, couleurs du noyau), validée par `validateRecipe` (un seul nouvel essai, D-078). Les produits qui manquent au catalogue sont créés dans la même action ;
  - une recette naît dans la langue de la demande (D-053) : demandée en français, elle est en français même sur le Pixel en anglais ;
  - durée et équipement sont **calculés des étapes**, par des fonctions pures (fin de la dernière étape ; ustensiles tirés de `visual`), en fr et en ;
  - écrire une recette se fait en deux appels : l'intention d'abord, rapide, qui donne le titre au bandeau (D-088), puis la recette ;
  - **à reporter dans la Phase 4** : le contexte « étape en cours », et la bulle de plat touchée ou amenée vers l'agent qui lance la cuisine (cohérent avec « tirer le noyau vers le bas », D-056).

## D-086 — Produit inconnu : complété tout de suite, dit en une phrase (précise D-063, D-031, D-041) (2026-11-16)

- Options : tout de suite avec une phrase au bandeau · tout de suite en silence · attendre l'agent avant d'afficher la bulle
- Décision (Thomas) : **la bulle naît aussitôt** (au placard, couleur par défaut, comme aujourd'hui). **L'agent complète le produit en tâche de fond** : noms fr et en, mots-clés, rayon, endroit, couleur, conservation, placard ou non. La bulle change alors de couleur et rejoint son tas, et son échéance est recalculée. **Le bandeau le dit en une phrase** : « Chorizo : au frigo, à finir vers le 10/12. »
- Conséquences :
  - toute création de produit, quel qu'en soit le chemin (pré-filtre, agent, synchronisation hors ligne), programme la complétion côté Convex. Hors ligne, elle se fait à la synchronisation ;
  - pas de mention « estimé » (D-041) ; le pourquoi de l'item reste « tu me l'as dit le 16/11 » ;
  - la clé est renommée en anglais (D-089).

## D-087 — La voix : maintenir pour parler, mains libres après 1 s, l'audio part au modèle (précise D-076 ; tranche les locales de D-011) (2026-11-16)

- Options (reconnaissance) : sur le téléphone, langue de l'app · sur le téléphone, toujours `fr-FR` · transcription côté serveur ; puis, avec le comparatif de Thomas, le schéma hybride ; (geste) : relâcher = envoyer · mains libres · les deux
- Décision (Thomas) :
  - **schéma hybride** : `expo-speech-recognition` affiche les mots partiels en direct (`interimResults`), en italique, là où s'écrit le texte. En même temps, il enregistre l'audio (`recordingOptions.persist`). À la fin, **l'audio brut part à l'action Convex** et Gemini le comprend en natif. **La transcription du téléphone ne sert jamais d'entrée au modèle**, seulement à l'affichage ;
  - locale de la reconnaissance : **`fr-FR` ou `en-US` selon la langue de Cooked** (réglable à part dans Android, D-045) ;
  - **le geste** :
    - toucher l'agent = écrire ;
    - maintenir = écouter (push-to-talk) : relâcher avant 1 s envoie ;
    - **tenu 1 s, il passe en mains libres** : on peut relâcher, il écoute jusqu'au silence ou jusqu'à ce qu'on touche la bulle, puis il envoie ;
  - **annuler** : doigt encore posé, le glisser hors de la bulle puis relâcher ; en mains libres, toucher en dehors de la bulle.
- Conséquences :
  - vérifier `supportsRecording()` ; supprimer le fichier audio local après l'envoi ;
  - échanges tour par tour, pas de Gemini Live (WebSocket) : les sorties restent structurées ;
  - pas de voix hors ligne (D-084) ;
  - module natif : nouveau build (D-090) ; permission micro demandée au premier maintien ;
  - les durées (1 s, silence de fin de parole) vivent dans `src/design/` ;
  - chaque état (écoute, mains libres, envoi, annulation) a son haptique (D-044). TalkBack a une action « parler » sur l'agent (D-059).

## D-088 — Pendant la réflexion : l'agent s'anime, le bandeau parle des longues tâches (2026-11-16)

- Options : l'agent s'anime sans texte · animation et bandeau
- Décision (Thomas) : **la bulle de l'agent change de souffle** (rythme plus rapide, matière qui tournoie) tant qu'il réfléchit, et ta phrase reste en italique au-dessus de lui. **Pour une longue tâche, le bandeau dit ce qu'il fait** (« J'écris le tiramisu. »). Un retour haptique marque l'arrivée de la réponse.
- Conséquences : le texte du bandeau vient du premier appel, celui de l'intention (D-085), jamais d'une phrase de remplissage (D-073). L'animation passe en Skia dans la toile de chaque écran (D-003), en pause hors écran et arrêtée en mouvement réduit (D-040).

## D-089 — Dettes soldées dans la Phase 3 (2026-11-16)

- Décision (Thomas) : les cinq dettes de la roadmap sont reprises dans la Phase 3, comme proposé :
  1. **chauffe de « Chez toi »** avec une quarantaine de bulles et le portail dans `drawField` (D-075), mesurée en tout début de phase ;
  2. **`place` obligatoire** dans le schéma (les 84 produits de `dev` et de `prod` en ont un), et `products:seed` n'a plus à le compléter ;
  3. **l'échéance d'un item vient du `shelfLifeDays` du produit** s'il existe, sinon du rayon (D-031), et l'agent le remplit ;
  4. **un produit né d'un mot inconnu** reçoit de l'agent ses noms fr et en, ses mots-clés, et une **clé anglaise** (`haricotsVerts` → `greenBeans`, par `products:renameKey`, D-071) ;
  5. **le kiwi de test** de `dev` est supprimé par la nouvelle intention (D-083).
- Conséquences : la dette « phrases du souffle » est soldée par D-083, celle des locales de la voix par D-087, celle de zod par D-078.

## D-090 — Livraison : release locale de Cooked dev, Cooked au 1er décembre (2026-11-16)

- Contexte : la voix ajoute un module natif ; les builds EAS gratuits sont épuisés jusqu'au 2026-12-01.
- Options : release locale de Cooked dev, puis `prod` au 1er décembre · release locale des deux · payer un build EAS
- Décision (Thomas) : **toute la phase se teste sur Cooked dev en release locale.** Cooked (`prod`) garde sa version actuelle jusqu'au 1er décembre. La phase se ferme avec le build EAS `preview`, qui déploie `prod` d'abord (D-060).
- Conséquences : d'ici le 1er décembre, l'usage réel de Thomas reste sans agent IA. Avant le build `preview`, Thomas pose `GEMINI_API_KEY` sur `prod`. Le schéma de `prod` (`place` obligatoire, nouvelles tables) n'y arrive qu'avec ce build. Repasser de la release locale au build EAS sur Cooked dev demande de désinstaller (D-042).

## D-091 — Les maquettes de la Phase 3 font référence, harmonisées (2026-11-16)

- Contexte : après les décisions D-077 à D-090, Thomas a demandé des maquettes de tout ce qui touche la phase avant de lancer la réalisation. Cinq maquettes jouables ont été faites en parallèle par des sous-agents, dans `docs/maquettes/phase-3/` :
  - `01-echanges-texte.html` ;
  - `02-confirmation-suppression.html` ;
  - `03-voix.html` ;
  - `04-recette.html` ;
  - `05-produit-inconnu.html`.

  Chacune a soulevé des questions de design ; Thomas les a jouées puis tranchées d'un bloc.
- Décision (Thomas) : les recommandations des maquettes sont validées (D-093 à D-097), sauf le geste de confirmation, revu (D-081). Ce qui diffère d'une maquette à l'autre est **harmonisé sur tous les écrans** :
  - **la goutte de retour** est celle de la maquette 01 (D-082) ;
  - **les animations de l'agent** sont celles où il ondule, vibre et devient lisse quand on parle, et celles de la réflexion. La maquette 03 fait référence pour tous ses états : repos, écoute, mains libres, réflexion, réponse, annulation, refus hors ligne.
- Conséquences :
  - en cas d'écart, ce bilan prime sur les maquettes ;
  - les maquettes de référence sont :
    - la 01 pour les échanges et la goutte de retour ;
    - la 03 pour l'agent ;
    - la 04 pour le portail et le plat ;
    - la 05 pour la complétion, dans sa variante B (D-097) ;
  - la 02 ne fait plus référence pour le geste. On y garde le fil de gluant qui relie la goutte de confirmation à l'agent ;
  - les maquettes ne sont pas commitées par cette session ; l'orchestrateur les commite avec ce bilan ;
  - **état de l'harmonisation, arrêtée par Thomas le 2026-11-18** (les sous-agents consommaient trop pour ce qu'ils apportaient) :

    | Maquette   | État                                                                                                                                                                                                            |
    | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | 01         | harmonisée et vérifiée au navigateur : goutte de retour qui rétrécit vers son centre, agent de la 03, erreurs en rouge (`#FF6B6B` nuit, `#C2362F` lait), marque hors ligne. C'est la référence de ces éléments. |
    | 02, 03, 05 | réécrites avec les blocs de la 01 ; la 02 avec le geste de D-081 revu et les suppressions en série, la 05 avec la variante B seule. Syntaxe JS vérifiée, **mais pas jouées au navigateur**.                     |
    | 04         | **pas harmonisée** : goutte de retour et agent d'avant, ni rouge ni marque hors ligne, portail encore réglable depuis l'agent, scénario des carottes à remplacer.                                               |

  - en cas d'écart, la réalisation suit ce bilan, puis la 01 pour la goutte de retour, le rouge et la marque hors ligne, et la 03 pour l'agent. Elle ne refait pas les maquettes.

## D-092 — Une erreur se voit : texte en rouge, marque hors ligne permanente (remplace en partie D-036) (2026-11-16)

- Contexte : dans les maquettes, le refus hors ligne et le coupe-circuit s'affichent comme une réponse normale. Thomas : il faut « faire la différence entre une erreur et une réponse normale » ; « on n'est pas censé être hors ligne ! ».
- Décision (Thomas) :
  - **le texte d'une erreur se distingue d'une réponse normale par sa couleur** (« rouge ou orange ») ;
  - **une marque hors ligne permanente** (un wifi barré) reste visible tant qu'il n'y a pas de réseau.
- Conséquences (recommandation de l'agent, à corriger si besoin) :
  - **rouge plutôt qu'orange**, parce que l'orange veut déjà dire « à finir vite » (`CLAUDE.md` : chaque couleur a un sens). Le rouge prend le sens « ça ne marche pas », dans un jeton de `src/design/` lisible dans les deux thèmes ;
  - sont des erreurs :
    - une phrase refusée hors ligne ;
    - la voix sans réseau ;
    - le coupe-circuit ;
    - l'échec après le nouvel essai ;
    - une erreur serveur (limite d'erreur de la Phase 2).

    « Je n'ai pas compris » et une question restent des réponses normales ;
  - la marque hors ligne vit dans le bandeau, à côté du surtitre, sur les trois écrans, et disparaît au retour du réseau. C'est, avec la goutte de retour, la seule icône du téléphone ;
  - D-036 disait que le bandeau ne parle du réseau que si une synchronisation échoue. Hors ligne, la marque le montre désormais en permanence ; une synchronisation qui échoue se dit toujours au bandeau.

## D-093 — Échanges en texte : détails tranchés sur la maquette 01 (précise D-080, D-084, D-088) (2026-11-16)

- Décision (Thomas, recommandations des maquettes validées) :
  - **le clavier se baisse** quand une phrase part au modèle, pour qu'on voie la réflexion et l'effet. Il reste levé pour un mot seul traité en local, pour enchaîner ;
  - **après une action exécutée par le modèle**, l'agent se ferme ; après un mot seul local, la saisie reste ouverte, comme aujourd'hui ;
  - **une question attend une réponse** : le pré-filtre reconnaît d'abord, en local, une des réponses proposées (« liquide »), avant d'y voir un produit (étend D-084) ;
  - **mot inconnu ou phrase** :
    - un seul mot inconnu devient un produit (D-086), sauf une petite liste de mots-outils (« merci », « ok », « oui ») ;
    - à partir de deux mots, le texte part au modèle (« poulet fermier ») ;
    - filet : si la complétion juge que ce n'est pas un produit, la bulle s'efface sans confirmation, et le bandeau le dit ;
  - **un mot ambigu seul** (« crème », qui désigne deux produits) part au modèle, qui pose la question ; le pré-filtre ne devine pas ;
  - **pendant les 5 s de grâce**, la question reste au bandeau, atténuée ;
  - **une phrase refusée** (hors ligne, coupe-circuit) **ou non comprise** revient dans le champ. Pour une phrase non comprise, le fil reste ouvert ; après un échec d'écriture de recette, toucher l'agent dans les secondes qui suivent rend la phrase ;
  - **le texte grisé du champ vide** devient « Dis-moi… » (« Tell me… ») au lieu de « lessive, œufs, kleenex… » : le champ ne sert plus seulement aux produits ;
  - **pas de signe hors ligne sur l'agent lui-même** : la marque du bandeau suffit (D-092) ;
  - **pas d'interruption de la réflexion** en v1 : la goutte de retour rattrape une erreur ;
  - **le bandeau de réflexion** (D-088) dépend du type d'action, pas d'une durée : il parle pour écrire une recette ; il se tait pour une correction, faute de titre à dire.

## D-094 — Confirmation : détails tranchés sur la maquette 02 (précise D-081) (2026-11-16)

- Décision (Thomas, recommandations validées, adaptées au geste revu) :
  - **toucher l'agent** pendant que la question attend garde (D-081 revu) ;
  - **garder est définitif** : rouvrir l'agent sous 5 s reprend le fil, jamais la question de suppression ;
  - **après un non**, le bandeau se tait si le produit ou la recette est visible à l'écran ; sinon, il le dit (« Je garde la recette… ») ;
  - **maintenir la goutte** dit ce qu'elle fera (« Le kiwi ne sert dans aucune recette. ») sans rien supprimer ; elle est inerte 450 ms après sa naissance ;
  - **une nouvelle phrase** pendant l'attente vaut non, puis la phrase part à l'agent ;
  - **phrase mixte** : avant la réponse, la goutte de retour annule la partie déjà faite et retire la question ; après le oui, une seule annulation défait toute la phrase ;
  - **un « oui » sans réseau** à une question posée en ligne : le bandeau dit qu'il faut du réseau (en rouge, D-092) et la goutte attend. Il n'y a pas de file hors ligne pour les produits et les recettes (D-005).

## D-095 — La voix : détails tranchés sur la maquette 03 (précise D-087) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **relâcher en mains libres** alors qu'on se tait depuis 0,55 s envoie tout de suite ;
  - le **silence de fin de parole** (1,3 s, à régler sur le Pixel) ne compte qu'une fois le doigt levé ;
  - **la seconde** se compte depuis l'appui ; glisser hors de la bulle la met en pause ;
  - **la frontière d'annulation** reste à la taille de l'agent au début de l'écoute, plus 44 px, à régler sur le Pixel : en mains libres, l'agent gonfle et recouvrirait sinon le doigt encore posé ;
  - **annuler** : le bandeau se tait. En mains libres, toucher dehors n'agit pas sur la bulle touchée ;
  - **rien d'entendu** : rien ne part, aucun appel ;
  - **la transcription du téléphone** n'entre jamais dans le modèle, mais **le pré-filtre la lit** (« oui », « annule ») ;
  - **les 10 s de la goutte de retour** se figent pendant l'écoute, la saisie et la réflexion ;
  - **hors ligne**, le refus tombe quand le maintien est reconnu (380 ms), pour qu'un toucher reste « écrire ». Texte : « Pas de réseau : je ne peux pas t'écouter. », en rouge (D-092). « C'est rare » était le commentaire de Thomas, pas un texte à afficher ;
  - **maintenir l'agent pendant qu'on tape** ferme le clavier et lance l'écoute ; le texte tapé revient si l'écoute est annulée ;
  - **la table des vibrations de l'agent**, dans `src/design/` (D-044) :

    | Moment               | Retour                     |
    | -------------------- | -------------------------- |
    | écoute               | tic franc                  |
    | mains libres         | double tic                 |
    | sortie de la bulle   | tic sourd                  |
    | retour dans la bulle | tic léger                  |
    | annulation           | trois tics qui s'éteignent |
    | envoi                | tic sec                    |
    | réponse              | double tic doux            |
    | hors ligne           | buzz d'arrêt               |

## D-096 — Recettes : détails tranchés sur la maquette 04 (précise D-085) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **le portail qui apporte un résultat part du point de navigation** (D-075), pas de l'agent : un seul portail ;
  - **la durée** sépare le travail d'une longue attente dès qu'une étape attend plus d'une heure : « 30 min, puis 4 h au frais » ;
  - **l'équipement** ne dit que ce qui ne va pas de soi (four, cocotte, batteur) ; `mixer` s'ajoute à la liste `visual` ;
  - **« 4 parts » plutôt que « 4 repas »** quand la recette n'est pas un plat (un dessert). La recette porte donc l'information plat ou non, dans un champ ajouté au plus simple et rempli par l'agent ; les 7 recettes de Thomas sont des plats ;
  - **un ingrédient ajouté qui n'est pas principal** apparaît en goutte au moins pendant les 10 s de la goutte de retour ;
  - **une recette non nommée hors du plat, avec un seul candidat** (« mets 200 °C » quand seule la quiche va au four) : l'agent devine, le dit dans sa réponse, et la goutte de retour rattrape une erreur ;
  - **sur le plat, la phrase en réflexion** se place au-dessus des humeurs.
- Conséquence : les lentilles-saucisses de Thomas ont déjà des carottes, en ingrédient secondaire (`docs/bilans/recettes.md`). Le scénario « ajoute des carottes » est à remplacer par un ingrédient absent, à choisir dans Convex avant de dérouler la checklist.

## D-097 — Produit inconnu : détails tranchés sur la maquette 05 (précise D-086, D-089) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **ajout et complétion forment une seule action** : la goutte de retour retire l'item et le produit créé. Pour une complétion faite à la synchronisation, pas de goutte : on corrige par une phrase ;
  - **variante B** (modifie D-086, qui faisait naître la bulle au placard) :
    - la bulle attend au-dessus du champ, au plus 3 s, pendant la complétion, puis rejoint directement son tas ;
    - elle va au placard si la complétion tarde ou si l'on est hors ligne ;
    - pendant la complétion, un reflet tourne dans la bulle elle-même ; l'agent ne s'anime que pour une phrase qu'il traite ;
  - **pas de date tant que le produit n'est pas complété** (précise D-089). Avec la durée de l'épicerie (300 j), un tofu serait dit « en stock » ; toucher sa bulle dit seulement d'où l'agent le sait ;
  - **l'écriture des dates, partout** (bandeau et bulles) : le jour de la semaine sous une semaine (« à finir samedi »), sinon « vers le 10/12 ». Elle remplace « dans 24 j » et « en stock » (Thomas, 2026-11-17) ;
  - **une phrase avec un produit inconnu** (« j'ai acheté des haricots verts ») : l'action `have` porte directement le produit complété, en un seul appel ;
  - **corriger l'endroit d'un produit** peut aussi changer sa conservation : l'échéance de l'item est recalculée depuis sa date d'ajout, et le bandeau ne dit la date que si elle change. Une date que Thomas a dite lui-même (`setExpiry`) garde la priorité ;
  - **une complétion qui arrive sur une autre page** : le bandeau parle quand même ;
  - **les réponses du bandeau** sont en Fraunces droit, comme dans l'app ; seuls le texte tapé et la phrase en cours sont en italique.

## D-098 — Gluant en demi-résolution, liquide à moitié opaque, liseré qui s'efface (précise D-040) (2026-11-19)

- Contexte : Chez toi chauffe bien au-delà de D-040. Au repos, le gluant pèse environ 45 % de la consommation, à cause du remplissage GPU de quatre calques sur environ 58 % de l'écran à 120 Hz. Mesures au banc, Pixel débranché, 60 s par variante : plein 5,3 W, demi 4,0 W, quart 3,7 W, sans gluant 3,3 W. Les noms et 60 img/s au repos ne changent rien.
- Banc : `cookeddev://fridge?bench=1` ouvre un panneau replié. Il bascule en direct :
  - le gluant : plein, demi, quart, sans ;
  - le repos à 120 ou 60 img/s ;
  - les noms ;
  - le liquide, de 0 à 100 % ;
  - le contour.

  Il affiche aussi les images/s et la raison du non-repos. C'est un outil de mesure : il n'existe que sur cette route.
- Décision (Thomas, au banc) :
  - **gluant tracé en demi-résolution** puis agrandi : Thomas ne voit aucune différence avec le plein. Le quart ne gagne que 0,2 W de plus, dans le bruit de mesure ;
  - **liquide à 50 % d'opacité** (`MATTER.liquidAlpha`). Le gluant garde la couleur pleine du produit ;
  - **le liseré s'efface à mesure que le liquide monte**. Au magasin, une bulle avec un liseré se lit « encore à prendre » ;
  - **le liseré orange des bulles à finir vite est tracé par-dessus le gluant**, continu, au lieu d'être recouvert par les ponts ;
  - **le liquide ne flashe plus** en fin de remplissage : pendant le fondu vers le plein, les deux liquides sont fondus dans un calque à l'opacité voulue.
- Conséquences :
  - **à mutualiser** : le plat dessine encore ses gouttes avec son propre pipeline (`DishCanvas`). Thomas veut une seule bulle de verre et un seul gluant partout ; une session dédiée s'en charge.
  - **observé, non corrigé** : un frigo de plus de 12 bulles ne se pose jamais. Les chocs relancent le tremblement des bulles. Mesures : 74 % du temps posé à 14 bulles, 32 % à 16. Le repos à 60 img/s n'agirait donc presque jamais. La correction passerait par un tas qui grandit ou des bulles qui rétrécissent, c'est-à-dire un choix visuel qui revient à Thomas.
  - **à refaire** : la mesure de chauffe de 10 min avec gestes, batterie chargée et téléphone refroidi.
  - **reste chaud** : le thread UI reste à 90-104 % dans toutes les variantes. Le prochain levier est le coût CPU de l'enregistrement de l'image (environ 100 appels de dessin par bulle et par image).

## D-099 — Gouttes d'ingrédients du plat : la bulle de verre de chez toi (précise D-049, D-098) (2026-11-19)

- Contexte : le plat dessinait ses gouttes d'ingrédients avec son propre pipeline (dégradés des maquettes, gluant flouté-seuillé). Rien de ce qui a été réglé sur chez toi (D-098) n'y arrivait. Thomas veut un seul kit de matière, quel que soit l'écran.
- Décision (Thomas, sur le Pixel) :
  - les **trois gouttes d'ingrédients** sont des bulles de chez toi : verre de la couleur du produit, liquide à son niveau, liseré qui s'efface, liseré orange et braise quand il est à finir vite ;
  - **un ingrédient qui manque est un verre vide de la couleur du produit**, avec son liseré (« encore à prendre », comme au magasin), au lieu d'une goutte pâle (D-049) ; déjà dans le panier, il est plein ;
  - le **même gluant** que chez toi les accroche au noyau ;
  - le noyau, les satellites et les humeurs restent des recettes, avec leurs dégradés ;
  - le noyau visible à travers les gouttes qui le chevauchent n'est pas gênant.
- Conséquences :
  - `src/ui/matter/glass.ts` porte la bulle de verre, la braise, le liseré et le gluant ; chaque écran place ses bulles (physique du champ, ressorts du plat) puis l'appelle dans le repère unité de la bulle ;
  - `createGlassKit` prépare la part verre et gluant du kit, complétée par `createMatterKit` pour chez toi et le magasin ;
  - **suite décidée** : le noyau, les humeurs et l'agent passent aussi sur ce gluant, pour qu'il n'y en ait plus qu'un.

## D-100 — Liquide opaque éclairci, bulles aplaties au contact (précise D-098) (2026-11-19)

- Contexte : en mode nuit, le liquide à 50 % d'opacité de D-098 laissait voir le fond sombre, et les bulles devenaient peu lisibles. Aux contacts, les liserés de deux bulles qui se chevauchent se croisaient.
- Décision (Thomas, au banc) :
  - **le liquide est opaque**, la couleur du produit mêlée à 30 % de blanc (`MATTER.liquidLighten`). Le pastel est le même de jour et de nuit. Le gluant garde la couleur pleine. Les gouttes de suggestion de l'agent suivent le même liquide ;
  - **le liquide descend jusqu'au fond de la bulle** : un liquide plein s'arrêtait à 0,96 du rayon et laissait un méplat de verre vide en bas ;
  - **deux bulles qui se chevauchent s'aplatissent l'une contre l'autre** sur la droite où leurs cercles se coupent (axe radical) ; leurs liserés ne se croisent plus. La bulle tenue et celle que l'agent aspire passent par-dessus, sans être rognées.
- Banc : `lighten=0..100` règle la part de blanc dans le liquide, `contacts=cross` rétablit les disques qui se croisent.
- Reste ouvert :
  - le choc entre deux bulles n'est pas encore fluide (Thomas) ;
  - le liseré orange s'interrompt à la frontière plate ;
  - le coût en chauffe des contacts n'est pas mesuré.

## D-101 — Tas calme : chaque bulle garde sa place, tremblement visqueux, liseré lisible la nuit (précise D-024, D-100) (2026-11-19)

- Contexte : au magasin, cocher une bulle au milieu d'un tas faisait tourbillonner tout le tas. Les places en phyllotaxie suivaient le classement du tas, et la bulle prise partait en périphérie : toutes celles qui la suivaient changeaient de numéro, donc de place à l'autre bout de la spirale. Les bulles tremblaient aussi vite (environ 5 oscillations par seconde), toujours sur le même axe, et la nuit le liseré d'un produit sombre (graines de pavot) se perdait dans le fond.
- Décision (Thomas, sur le Pixel) :
  - **une bulle garde sa place dans son tas** (`slot`) tant qu'elle reste dans sa bande : urgents, frais, réserves chez toi ; une seule bande au magasin. **Une bulle prise reste où elle est** et se remplit, au lieu de partir en périphérie (handoff/docs/03 §2) ;
  - **un trou se referme de proche en proche** : la voisine la plus proche, plus loin dans la spirale, y glisse, et ainsi de suite jusqu'au bord. L'ordre exact (urgents au centre) ne vaut qu'à l'arrivée des bulles ;
  - **le tremblement est visqueux** : environ deux oscillations par seconde, éteintes en 1,5 s, écrasées dans le sens du choc. Seul un vrai choc le lance (rapprochement de plus de 0,8 px par image) ; une secousse du téléphone fait toujours trembler les bulles (D-024) ;
  - **la nuit, le liseré d'un produit sombre s'éclaircit** vers le blanc jusqu'à une clarté de 0,5 (`MATTER.rimMinLight`), sans changer de teinte.
- Reste ouvert : le choc entre deux bulles reste à revoir sur le Pixel, avec ce tas plus calme.

## D-102 — Un seul gluant pour toute la matière (précise D-099) (2026-11-19)

- Décision (Thomas, sur le Pixel) : le plat n'a plus qu'**un gluant, celui de chez toi** (`drawGoo`). Il relie les gouttes d'ingrédients, le noyau, les satellites, les humeurs, l'agent et ses gouttes. L'agent de chez toi passe aussi par lui pour sa goutte de retour et sa goutte de confirmation.
- Conséquences :
  - tout est dessiné net, puis le gluant par-dessus ; l'ancien calque flouté-seuillé redessiné en `atop` (plat, `agentMatter`) disparaît ;
  - les humeurs et l'agent gagnent le fin liseré du gluant sur leur bord, comme le noyau ;
  - le flou passe de 8 à 7 : les ponts naissent d'un peu moins loin ; la goutte de retour et le collage des humeurs à l'agent sont à revoir à l'usage ;
  - la chauffe du plat reste à mesurer, téléphone débranché.

## D-103 — Plat : une seule physique, le noyau aspire ce qu'on lâche dedans (précise D-051, D-056) (2026-11-20)

- Contexte : les gouttes du plat se superposaient sans se heurter, et une humeur passait derrière le noyau. Les premiers essais de collision, faits cas par cas, laissaient une goutte tenue accumuler vitesse et creux, puis disparaître et rebondir au lâcher.
- Décision (Thomas, sur le Pixel) :
  - **toutes les gouttes se heurtent**, le noyau compris : elles se repoussent selon leur masse et se creusent un peu ; seules les gouttes d'ingrédients restent accrochées au noyau (D-099) ;
  - **une humeur ou un plat secondaire tenu dans le noyau y est aspiré** : il rétrécit et glisse vers son centre, le noyau prend une gorgée ; ressorti sans lâcher, il revient sous le doigt ;
  - **appliqué au lâcher dans le noyau seulement** : l'humeur est avalée (le plat change quand elle y arrive, puis elle renaît à sa place), le plat secondaire devient le plat ; le noyau reprend une gorgée. Lâché ailleurs, tout revient à sa place ; les distances de « lâcher près du noyau » disparaissent ;
  - le toucher d'une humeur ou d'un plat secondaire garde son effet.
- Conséquences :
  - `dishStage` n'a qu'un modèle : chaque goutte a une cible (sa place, le doigt, le centre du noyau qui l'aspire ou l'avale, sa sortie) et un ressort l'y emmène ; les contacts ne changent que les vitesses ; un seul état de passage (`entry`) dit si elle traverse le noyau ou s'il l'avale ;
  - une goutte tenue suit le doigt par un ressort ferme (`DISH.grab`), à juger à l'usage ;
  - un retour haptique marque l'entrée dans le noyau (D-044).

## D-104 — Gouttes d'ingrédients : une par ingrédient principal, en arc, qu'on peut tirer (précise D-049, D-099) (2026-11-20)

- Contexte : le plat montrait au plus trois gouttes, à trois places fixes. Sur la base `dev` (18 recettes), 7 ont 2 ingrédients principaux, 8 en ont 3 et 3 en ont 4 : la limite en cachait un. Les gouttes ne réagissaient qu'au toucher.
- Décision (Thomas) :
  - **une goutte par ingrédient principal**, autant que la recette en a ; les produits à finir vite d'abord (et en plus grand), puis ce qui manque, puis ce qui est là ; les secondaires n'apparaissent que via D-096 ;
  - **en arc sous le noyau**, centré en bas : trois gouttes gardent les places de la capture 01 ; au-delà de quatre, l'arc se resserre et elles rapetissent un peu ; six au plus ;
  - **une goutte se tire** comme les autres bulles : elle heurte ses voisines, et revient à sa place au lâcher ; le toucher garde son effet.
- Conséquences : `dropPlaces` (pure, testée) donne les places de l'arc, partagées par la matière et la couche TalkBack ; `DISH.dropArc` remplace les trois places fixes. Les noms de deux gouttes voisines peuvent se toucher quand leurs notes sont longues : à revoir à l'usage.

## D-105 — Variantes : un lien entre recettes, plusieurs par plat, posé par l'agent (précise D-051, D-052, D-083, D-085) (2026-11-20)

- Contexte : Thomas a demandé à l'agent un tiramisu au spéculoos « comme alternative au tiramisu ». L'agent a écrit une recette à part, sans lien : maintenir le noyau du tiramisu ne la montrait pas. Une recette ne portait qu'une variante (`variantKey`, D-052).
- Décision (Thomas) :
  - ses mots : « il faut changer le schéma pour que les variantes, ce soit simplement une autre recette […] et il peut y en avoir plusieurs. […] une recette peut être la variante de plusieurs recettes, et une recette peut avoir plusieurs variantes » ;
  - **un lien vaut dans les deux sens** : maintenir l'un montre l'autre ;
  - **maintenir le noyau montre d'abord la variante la plus faisable avec le frigo** ; maintenir encore passe à la suivante, puis revient au plat de départ ;
  - **l'agent pose et défait les liens** : seul, quand il écrit une version d'un plat existant ; quand on le lui dit (« en alternative au tiramisu ») ; entre deux recettes existantes ; pour détacher. La goutte de retour annule le lien (D-082).
- Plus tard, avec sa propre interview : **la variante inventée en direct**, quand on maintient un plat sans variante faisable et que l'agent en propose une avec ce qu'il y a au frigo (« l'agent puisse voir s'il peut me faire une variante avec ce que j'ai dans mon frigo sur le moment, en direct »). Elle lèvera la réserve « variantes générées » de D-083.
- Conséquences : `recipes.variantKeys` remplace `variantKey` (pas de migration : `prod` est vide). Le lien est lu dans les deux sens (`variantKeysOf`, pure, testée), même écrit d'un seul côté ; une clé disparue est ignorée. L'agent voit les variantes de chaque recette ; `writeRecipe` porte `variantOf` ; deux actions, `linkVariant` et `unlinkVariant`. Le bandeau dit « Variante de Tiramisu. », « … devient une variante de … », « … n'est plus une variante de … ». Corriger une recette garde ses variantes, comme sa date de cuisine.

## D-106 — Plat : faire venir une recette au centre, et maintenir ramène une variante poussée (précise D-049, D-050, D-084, D-105) (2026-11-20)

- Contexte : sur le Pixel, le cycle du tiramisu sautait le tiramisu spéculoos, poussé ce moment-ci. Et rien ne permettait de faire venir un plat qui n'était pas proposé : « pour l'instant, il n'y a pas de moyen de faire venir un plat devant ».
- Décision (Thomas) :
  - **maintenir ramène une variante même poussée** : « maintenir doit le ramener, vu que c'est une demande explicite » ;
  - **taper ou dire le nom d'une recette la met au centre** : « si je tape tiramisu, hop, ça la met devant. Ou si je dis montre-moi […] la quiche Lorraine, bah ça le met en avant aussi ».
- Conséquences :
  - un plat demandé explicitement (maintenir, goutte de recette, agent, recette écrite) sort des plats poussés (`withoutPushed`) ;
  - sur le plat, la saisie montre d'abord les recettes dont le titre ou le nom court commence par ce qu'on tape (« tira » : toute la famille du tiramisu), puis les produits, puis les recettes qui contiennent seulement le mot ; trois gouttes en tout (`matchRecipes`, pure). Toucher une goutte de recette la met au centre, même hors ligne ;
  - Entrée ou la voix part à l'agent : action `showRecipe` (« montre-moi la quiche lorraine », un nom seul, « un dessert »), depuis n'importe quel écran ; le bandeau se tait ;
  - plus tard, à cadrer : feuilleter toutes les recettes à la main, et une humeur Dessert.

## D-107 — Les données sont en français, une seule langue (précise D-053, D-054) (2026-11-20)

- Contexte : la base de `dev` mélangeait les recettes de démo chargées en anglais et les recettes écrites en français par l'agent ; la recherche du plat (D-106) en souffrait (le tiramisu spéculoos avait le nom court « Tiramisu »).
- Décision (Thomas) : « je suis un peu sur un franglais entre deux, c'est pas top. […] quand l'application arrivera en prod […] on part sur une base de 0 recette. Et du coup, l'application sera dans une langue et tout sera édité dans une seule langue. Il n'y aura pas de changement de langue. »
- Conséquences : `dev` est en français (22 recettes, phrases « pourquoi » des produits). Chaque nom court nomme le plat sans ambiguïté (« Tiramisu spéculoos ») et un titre commence par ce qu'on taperait. L'interface reste fr et en (D-011). `demoRecipes` garde ses deux langues : une démo jouée sur un téléphone en anglais rechargerait les recettes en anglais, sans importance en dev.

## D-108 — Erreurs en rouge, marque hors ligne à côté du surtitre : confirmé (précise D-092) (2026-11-18)

- Décision (Thomas, « Oui, comme la 01 ») : les erreurs sont en rouge (`#FF6B6B` la nuit, `#C2362F` le jour) ; la marque hors ligne vit dans le bandeau, à côté du surtitre, sur les trois écrans.

## D-109 — Plusieurs suppressions : toucher en dehors passe aussi à la suivante (précise D-081) (2026-11-18)

- Décision (Thomas, « Dehors = suivante aussi ») : toucher en dehors garde la suppression en cours et passe à la suivante, comme toucher l'agent ; fermer l'agent garde toutes celles qui restent.

## D-110 — Goutte de confirmation sans fil (modifie D-081) (2026-11-18)

- Contexte : le fil de gluant qui reliait la goutte à l'agent n'était « pas forcément très cohérent avec le reste de l'application » (Thomas).
- Décision (Thomas) : la goutte de confirmation flotte au-dessus de l'agent, dans son gluant, comme une bulle ; les gestes sont inchangés (toucher ou jeter = supprimer ; toucher en dehors ou l'agent = garder ; maintenir = dire ce qu'elle fera).

## D-111 — Saisie : Entrée part toujours à l'agent, les gouttes de suggestion ajoutent en local (modifie D-084, D-086, D-093, D-097) (2026-11-18)

- Contexte : Thomas, « au lieu d'envoyer lait, bah tu tapes lait. Si jamais j'envoie, ça part à l'agent, mais sinon, ça a les propositions et juste je clique et ça l'ajoute ».
- Décision (Thomas) :
  - **Entrée envoie toujours à l'agent**, même un mot seul ; **toucher une goutte de suggestion ajoute en local**, sans appel ;
  - **pas de gouttes de suggestion à l'ouverture**, seulement quand un mot tapé correspond à un produit ;
  - **un mot inconnu tapé en ligne part à l'agent** comme une phrase (« comme si j'avais dit ajoute le chorizo ») : plus de variante B, ni de complétion à la synchronisation (`completeProduct` n'est pas construit) ;
  - **hors ligne, Entrée ne fait rien partir**, même un mot seul (« cassoulet » ne doit pas devenir une bulle) ; seules les gouttes de suggestion ajoutent ;
  - **sur le plat, un produit connu tapé seul va sur la liste** (D-084 disait « là où tu es »).

## D-112 — Le voile : agent ouvert, tout derrière brunit et se fige (2026-11-18)

- Décision (Thomas) : dès que l'agent est ouvert (saisie, réflexion, question, confirmation), le fond se brunit et la matière derrière est inactive, portail compris, pareil sur les trois écrans ; seuls la phrase et l'agent restent, la phrase en réflexion posée sur un halo. Ses mots : « brunir le fond et laisser que mon texte et l'agent avec l'animation de réflexion » ; « j'aime pas le fait qu'il y ait des comportements différents pour une même action ».
- Conséquence : code `veil`.

## D-113 — Le fil vit 10 s, et la dernière réponse revient à la réouverture (modifie D-080) (2026-11-18)

- Décision (Thomas, « 10s je pense que c'est suffisant ») : le fil vit 10 s après la réponse, y compris après une instruction exécutée (D-080 : 5 s, et le fil se fermait sur une instruction). À la réouverture dans ce délai, la dernière réponse de l'agent revient au bandeau.
- Conséquence : la transcription d'une phrase dite entre dans le fil pour que la suite soit comprise ; le modèle reçoit toujours l'audio, jamais la transcription seule (D-087).

## D-114 — Recettes : l'agent interroge avant une recette large (précise D-085, D-096) (2026-11-18)

- Décision (Thomas, « je préfère un système d'interview ») : pour une demande large (« une tarte aux fraises »), l'agent pose ses questions avant d'écrire (pâte maison ou du commerce…), puis écrit une recette complète.
- Conséquences (réalisation) :
  - champ `notADish` pour refuser ce qui n'est pas un plat ;
  - la longue attente se dit « puis 4 h d'attente » (le `timerTag` est dans la langue de la recette) ;
  - l'équipement dit se limite au four, au cuiseur à riz et au batteur : une cocotte ne se distingue pas d'une casserole dans `visual` ;
  - chaque demande porte un `requestId` (index `agentActions.by_requestId`) : une correction de recette s'était faite deux fois, la seconde défaisant la première.

## D-115 — La voix d'abord : écoute dès l'appui, mains libres à 2 s, vibrations franches (modifie D-087, D-095) (2026-11-18)

- Contexte : « les 380 ms d'attente se ressentent énormément… il faudrait que ce soit instantané » ; la voix sert « pour 99,9 % des tâches », le texte est secondaire (Thomas).
- Décision (Thomas) :
  - **l'écoute commence dès l'appui** ; un toucher bref où rien n'est dit ouvre l'écriture ;
  - **mains libres après 2 s tenues** (D-095 : 1 s) ;
  - **vibrations de l'agent et de la dictée franches** (impacts du vibreur), surtout le passage en mains libres.
- Conséquences (réalisation) :
  - « rien d'entendu, rien ne part » se décide sur le fichier audio (niveau RMS par morceaux de 100 ms), pas sur la reconnaissance du téléphone, qui arrive 1 à 3 s en retard ;
  - la reconnaissance sur l'appareil (Android System Intelligence) a été essayée puis retirée ; elle passe par le service de Google habituel ;
  - le bord de l'agent ondule avec la voix (maquette 03) ; la lumière qui suit le doigt n'est pas faite.

## D-116 — Gemini 4 Hydrogen seul, par l'API Interactions (précise D-077) (2026-11-18)

- Décision (Thomas, « on peut oublier Flash 3.8 et repartir sur uniquement Hydrogen ») : l'essai de Gemini 3.8 Flash pendant les erreurs 503 est abandonné ; elles venaient de la facturation, pas encore activée sur le projet de la clé.
- Conséquences : l'appel passe par l'API Interactions (`/v1beta/interactions`, `Api-Revision: 2026-05-20`), que la documentation de Google met en avant, plutôt que `generateContent` ; l'audio compte 32 jetons par seconde (le comparatif disait 25).

## D-117 — Une phase tout à la fin : sons, voix de l'agent, intégration à Android (2026-11-18)

- Décision (Thomas, « une étape à la toute fin, une fois que le produit est quasi terminé ») : une dernière phase ajoutera les sons de l'app et la voix de l'agent (synthèse vocale), et l'intégration à ce qu'offre Android (Gemini sur l'appareil, Assistant, Android System Intelligence), par exemple envoyer la transcription plutôt que l'audio pour économiser des jetons.

## D-118 — La chauffe de « Chez toi » ne bloque pas (précise D-040) (2026-11-20)

- Contexte : « Chez toi » monte d'environ +10 °C en 10 min de gestes continus, contre +5,0 °C pour la référence de D-040, avec ou sans l'agent ; l'état thermique reste à 0 depuis D-098 et la matière tient 120 img/s.
- Décision (Thomas, « C'est vraiment un probleme ? j'en ai pas l'impression… Ok, note-la en dette non bloquante ») : dette non bloquante, à creuser si le téléphone chauffe en main, saccade, passe à l'état thermique 1 en usage normal, ou si la batterie fond l'app ouverte au repos ; alors avec une trace du Pixel, de préférence avant d'ajouter de la matière en Phase 4.

## D-119 — Phase 3 livrée sur Cooked dev (2026-11-20)

- Contexte : réalisation du 2026-11-18 au 2026-11-20 (`docs/bilans/phase-3-realisation.md`), étapes 0 à 7, avec la chauffe, le plat, les variantes et les données (D-098 à D-107).
- Constat : la checklist de fin de phase est vérifiée par Thomas sur le Pixel, sauf l'animation de réflexion après l'arrière-plan (dette, non bloquante) et le build `preview`. Sur `dev`, 122 appels ont coûté 1,60 € : phrase p50 3,0 s, recette p50 8,8 s ; à 15 phrases par jour, 5,5 à 6,5 € par mois, sous le plafond (D-079), parce que le contexte pèse ~6 900 jetons et que le cache implicite n'est presque jamais touché. L'agent n'ajoute pas de chauffe mesurable.
- Clôture : Thomas pose `GEMINI_API_KEY` et `AGENT_MODEL=gemini-4-hydrogen` sur `prod` ; le build EAS `preview` du 1er décembre ou après déploie `prod` (D-060, D-090). La phase est close à ce build.

## D-120 — On oublie `prod` pour l'instant ; les phases se livrent en release locale sur `dev` (modifie D-060, D-090, D-119) (2026-11-20)

- Contexte : les builds EAS gratuits sont rares, et les schémas vont encore bouger (remise à plat des données à cadrer).
- Décision (Thomas) : « pour l'instant prod on laisse tomber […] on va faire que des build release preview depuis l'ordi push sur le tel pour dev, et prod rarement de temps à autre. Pour l'instant on ne la tient pas à jour […] on fera une session de populate le moment venu, mais pour l'instant oublie prod ! »
- Conséquences :
  - **une phase se ferme sur Cooked dev**, release locale construite sur le Mac et installée sur le Pixel ; plus de build EAS en fin de phase. La Phase 3 est donc close (D-119 la fermait au build `preview`) ;
  - **`prod` n'est plus tenu à jour** : ni déploiement, ni import, ni vérification de ses données ou de ses variables ; ce qu'il contient (84 produits et 7 recettes du 2026-11-16, ancien schéma) ne compte plus ;
  - **une session « populate »** remettra `prod` d'aplomb le moment venu, avec un build EAS `preview` (D-060 reste la façon de le déployer) ; d'ici là, aucune session ne touche à `prod`.

## D-121 — Cadrage de la Phase 4, la cuisine (2026-11-20)

- Contexte : questions de l'orchestrateur avant la session de décision de la Phase 4 (cuisine et chef d'orchestre, D-065).
- Décisions (Thomas) :
  - **périmètre** : la vue cuisine (une étape à la fois, visuel du poste, feu, ingrédients) et les minuteurs avec le chef d'orchestre (notifications écran verrouillé, « prêt vers » recalculé). De l'après-repas, seuls **les restes** reviennent au frigo ; les avis (Encore, Bof, Plus jamais, raisons) attendent la mémoire des goûts (D-076) ;
  - **nombre de repas** : par défaut celui de la recette. Une recette dit si elle se multiplie : une quiche ou un gâteau ont un nombre fixe ; le poulet curry-coco fait 2 repas par défaut et se règle (un simple multiplicateur des quantités). Dans la recette, on peut augmenter ou diminuer ; à la voix, « pour 2 repas » lance directement pour 2 ;
  - **stock** : à la fin de la cuisine, l'app retire du frigo ce que la recette a consommé (fini, ou niveau qui baisse) ; la goutte de retour annule (D-082) ;
  - **les mains sales** : on garde le maintien de l'agent pour parler (D-115). Une écoute sans toucher en cuisine viendra avec l'IA locale, dans la phase de la fin (D-117) ;
  - **correction pendant la cuisine** : « c'est plutôt 45 min de cuisson » corrige la recette pour toujours, la goutte de retour annule ; l'agent répond aussi aux questions du moment au bandeau ;
  - **son du minuteur** : pour l'instant, le son de notification du système et une vibration franche ; la phase des sons le personnalisera (D-117) ;
  - **écran allumé** : en vue cuisine, l'écran ne s'éteint pas tout seul ;
  - **chef d'orchestre et visuels** : tout, comme le handoff : la partition (une ligne par poste, tête de lecture) et les huit visuels animés en Skia ; la chauffe se mesure après (D-118) ;
  - **maquettes** : on part de la maquette `CopiloteSoir` du handoff ; une maquette seulement si un geste change vraiment, par un seul sous-agent Sonnet, sans boucle de captures.

## D-122 — Entrer et sortir de la cuisine : une séance gardée, pas de point en cuisine (précise D-056, D-075, D-085, D-121) (2026-11-21)

- Contexte : session de décision de la Phase 4 (`docs/bilans/phase-4-decision.md`). Toucher le noyau, ou le tirer vers le bas, le fait frémir depuis D-056 ; D-085 veut que toucher la bulle de plat, ou l'amener vers l'agent, lance la cuisine. L'agent est juste sous le noyau : tirer le noyau vers le bas et l'amener vers l'agent sont le même geste.
- Options (le point de navigation en cuisine) : pas de point · point gardé ; (sortir sans finir) : séance gardée · séance abandonnée si aucun minuteur ne tourne (maquette)
- Décision (Thomas) :
  - **toucher le noyau, ou le tirer vers le bas (vers l'agent), ouvre la cuisine** du plat au centre ;
  - **pas de point de navigation en cuisine** : on en sort seulement en glissant vers le bas depuis le vide, ou par le retour Android, et toujours vers le plat. Chez toi reste à un portail du plat ;
  - **sortir sans finir garde la séance**. Il n'y a qu'une séance à la fois. Le plat cuisiné reste au centre, et ses minuteurs y deviennent des pastilles qui décomptent autour du noyau. Toucher le noyau reprend la cuisine à l'étape où on l'a laissée ;
  - **pousser le plat, ou en appeler un autre** (humeur, satellite, nom tapé ou dit, D-106), **est refusé tant qu'un minuteur tourne** ; sans minuteur en cours, cela abandonne la séance, et rien n'est retiré du stock.
- Conséquences : le frémissement de D-056 disparaît ; « vers le bas depuis le vide = revenir » reste vrai en cuisine (D-026, D-075) ; le refus se dit par un frémissement et une vibration, sans texte (D-073).

## D-123 — Les gestes de la cuisine : sur tout l'écran, sans consigne (précise D-073, D-082 ; tranche handoff/docs/04 § Cuisine) (2026-11-21)

- Contexte : la maquette `CopiloteSoir` (`?vue=cuisine`) fait tous les gestes de la cuisine sur tout l'écran, avec des consignes écrites (« Touche l'écran pour lancer », « maintiens pour arrêter · glisse ↑ pour +1 min »), que D-073 interdit.
- Options (où) : tout l'écran · sur le minuteur seul ; (rattraper un minuteur arrêté) : goutte de retour · ombre de 5 s · rien
- Décision (Thomas) :
  - **les gestes se font sur tout l'écran**, comme la maquette : toute l'aura est la matière de la cuisine, une grande cible pour des mains sales. La zone de l'agent, en bas, et les bords des gestes système d'Android en sont exclus : un glissé parti du bord ferait « retour », un ↑ parti du bas ferait « accueil » ;
  - **← étape suivante, → étape précédente** ; **← sur la dernière étape termine** la cuisine. **↓ ne termine jamais** : il sort (D-122) ;
  - **toucher lance le minuteur de l'étape** ; **maintenir 800 ms l'arrête**, avec l'anneau de progression ; **glisser ↑ ajoute 1 min**. La suite et « prêt vers » se recalent à chaque fois ;
  - **un minuteur arrêté par erreur se rattrape par la goutte de retour** (D-082), 10 s, qui le relance là où il en était : une seule façon d'annuler ;
  - **aucune consigne écrite** : les trois phrases de la maquette disparaissent.
- Conséquences : un toucher pendant qu'un minuteur tourne, ou sur une étape sans minuteur, fait frémir le minuteur, avec une vibration, sans texte ; un minuteur prêt à lancer doit se lire tel par sa matière ; chaque geste a son retour haptique (D-044) et son action TalkBack (D-059).

## D-124 — Nombre de repas : une bulle sous le noyau, les moules ne se multiplient pas (précise D-064, D-096, D-121) (2026-11-21)

- Contexte : D-121 veut qu'une recette dise si elle se multiplie, et qu'on règle le nombre de repas « dans la recette ». Il n'y a pas de vue de la recette en dehors de la cuisine. Sur `dev`, presque toutes les recettes valent 1 repas, les quiches 3, les desserts 4 à 6 parts (`notADish`).
- Options (où régler) : bulle en cuisine · bulle sous le noyau · à la voix seulement ; (valeur du nouveau champ) : se multiplie sauf ce qui va au four · ne se multiplie pas par défaut
- Décision (Thomas) :
  - **une petite bulle « 2 repas » sous le noyau du plat**, seulement si la recette se multiplie : la tirer vers le haut ajoute un repas, vers le bas en retire un (le geste part d'une bulle, pas du vide). Le nombre est **figé une fois la cuisine lancée** ;
  - ses mots : « tout ce qui se met dans un moule ne s'édite pas, sinon le reste je te laisse juger au cas par cas les quantités, je mange comme un homme actif de 26 ans » ;
  - à la voix, « pour 2 repas » lance directement la cuisine pour 2 (D-121).
- Conséquences :
  - champ `scalable` (booléen) sur la recette, rempli par l'agent : les quiches, le gratin, le cake et les tiramisus sont fixes ; un dessert garde « parts » (`notADish`, D-096) ;
  - les quantités sont revues recette par recette pour des portions d'homme actif, et le curry-coco passe à 2 repas par défaut (table proposée dans le bilan, appliquée sur `dev` en réalisation) ;
  - le multiplicateur ne touche que les quantités, jamais les temps ; l'arrondi reste celui de `scaleQuantity` (D-064) ;
  - la bulle demande une maquette avant la réalisation (D-130).

## D-125 — Stock consommé : l'agent calcule, au cas par cas (modifie D-121) (2026-11-21)

- Contexte : D-121 prévoyait que l'app retire du frigo ce que la recette a consommé, par une fonction pure. Proposé : un frais est fini, une réserve baisse d'un quart, les placards ne bougent pas.
- Options : règle fixe (frais fini, réserve −¼) · ingrédients principaux seulement · placards compris ; (hors ligne) : envoyé au retour du réseau · règle fixe en filet · rien
- Décision (Thomas) : « au cas par cas en fait, en fonction des quantités etc. Limite un appel à l'agent qui dit que j'ai terminé telle recette pour tant de personnes (si applicable) et que j'avais tels stocks, et l'agent s'occupe de calculer ». **Hors ligne, rien n'est retiré.**
- Conséquences :
  - à la fin de la cuisine, un appel à l'agent porte la recette, le nombre de repas et le stock chez toi ; il rend des actions `finished` et une nouvelle action qui baisse le niveau ou la taille d'une bulle ; le bandeau dit ce qui a changé, et la goutte de retour annule tout (D-082) ;
  - aucune fonction pure de consommation n'est écrite ; les placards et les ingrédients absents sont laissés au jugement de l'agent ;
  - hors ligne, le bandeau dit en rouge que rien n'a été retiré du stock (D-092) ; rien n'est mis en file pour l'agent (D-084).

## D-126 — Les restes : un bocal pré-rempli, une bulle « Restes de … » (précise D-121 ; tranche handoff/docs/04 § Après le repas) (2026-11-21)

- Options : bocal pré-rempli · bocal vide (maquette) · sans bocal, repas − 1 d'office
- Décision (Thomas) : après ← sur la dernière étape, **le bocal de la maquette, déjà rempli de repas − 1 portions** (un curry pour 2 : 1 reste). Le tirer vers le haut ou vers le bas règle le nombre ; **il se valide seul après 1,6 s sans toucher**. Les restes rejoignent le frigo en **une bulle « Restes de curry-coco »**, de la couleur du plat, **à finir à J+2**. Pas d'avis (D-121), rien de plus sur le plat.
- Conséquences : la bulle des restes est un item structuré (la clé de la recette et le nombre de portions), pas un texte libre (D-062) ; elle se finit comme toute bulle ; 0 portion ne crée rien.

## D-127 — Minuteurs : une alarme qui passe le silencieux, la séance sur le téléphone (précise D-005, D-121) (2026-11-21)

- Contexte : le son de notification du système (D-121) se tait en silencieux et en Ne pas déranger ; handoff/docs/06 garde la séance dans une table Convex `cookSessions`.
- Options (silencieux) : alarme qui passe · notification normale ; (la séance) : téléphone et copie Convex · téléphone seul
- Décision (Thomas) :
  - **un minuteur qui finit est une alarme** : il sonne et vibre même en silencieux ou en Ne pas déranger, app fermée ou écran verrouillé, jusqu'à ce qu'on le touche. Le son reste celui du système jusqu'à la phase des sons (D-117) ;
  - **la séance (étape, minuteurs) vit sur le téléphone seul** (MMKV), hors ligne compris : pas de table `cookSessions`. L'app envoie l'étape en cours à l'agent avec chaque phrase.
- Conséquences : plusieurs minuteurs peuvent tourner à la fois, un par étape ; toucher la notification ramène la cuisine sur l'étape de ce minuteur ; l'écran ne s'éteint pas en vue cuisine (D-121) ; la séance survit à l'app tuée ; `lastCookedAt` s'écrit à la fin de la cuisine, avec l'appel de D-125.

## D-128 — L'agent en cuisine : il comprend les commandes, l'app les exécute (précise D-062, D-085, D-121) (2026-11-21)

- Contexte : « suivant », « lance le riz », « +1 min » doivent rester déterministes, mais la transcription du téléphone arrive 1 à 3 s après la parole (D-115). Corriger une recette en cuisine la corrige pour toujours (D-121).
- Options (commandes) : course entre le téléphone et le modèle · attendre la transcription du téléphone · tout au modèle ; (un minuteur en cours quand sa durée est corrigée) : recalé · inchangé
- Décision (Thomas) :
  - **tout passe au modèle** : il comprend la commande et rend une action de cuisine (étape suivante ou précédente, lancer, +1 min, arrêter, sortir, terminer, cuisiner tel plat pour tant de repas) ; **l'app l'exécute elle-même**. Le minuteur reste déterministe ; seule la compréhension vient du modèle. Pas de commande dite hors ligne (pas de voix hors ligne, D-084) ;
  - **une correction qui touche un minuteur en cours le recale** : l'app recalcule sa fin depuis son départ et la nouvelle durée, la suite et « prêt vers » se recalent, la notification est reprogrammée.
- Conséquences : une commande dite prend le temps d'une phrase (environ 3 s, D-119), les gestes restent instantanés ; l'agent répond aux questions du moment au bandeau, avec l'étape en contexte (D-085) ; une correction vise la recette en cours.

## D-129 — Postes de la partition : une liste fermée (précise D-062, D-064) (2026-11-21)

- Contexte : sur `dev`, le poste d'une étape (`lane`) est du texte libre, déjà incohérent : « vous » dans le cake, « frigo », une « cocotte » dessinée en poêle. La partition fait une ligne par poste.
- Options : liste fermée · texte normalisé
- Décision (Thomas) : **le poste devient une clé anglaise d'une liste fermée**, affichée en français ou en anglais par l'app et vérifiée par `validateRecipe`.
- Conséquences : liste proposée dans le bilan (`you`, `pot`, `pan`, `oven`, `riceCooker`, `fridge`) ; les 22 recettes de `dev` sont corrigées ; l'agent écrit le poste dans cette liste.

## D-130 — Une session de maquettage avant la réalisation (précise D-121) (2026-11-21)

- Contexte : la bulle des repas sous le noyau (D-124) est un geste nouveau, absent de `CopiloteSoir`, et partage le dessous du noyau avec l'arc des ingrédients (D-104). Le bocal pré-rempli (D-126) change aussi.
- Décision (Thomas) : « Oui il faudra une session de maquettage ».
- Conséquences : l'orchestrateur lance cette session avant les étapes de la réalisation qui en dépendent, avec un seul sous-agent Sonnet, sans boucle de captures (D-121) ; le reste de la cuisine suit `CopiloteSoir`, et ces décisions priment en cas d'écart.

## D-131 — Phase 4, avant la réalisation : postes, quantités, arrondi, portail, maquettes d'abord (précise D-122, D-124, D-129, D-130) (2026-11-21)

- Contexte : questions laissées ouvertes par le bilan de décision de la Phase 4, posées par l'orchestrateur.
- Décisions (Thomas) :
  - **postes** : la liste proposée est gardée : `you`, `pot` (casserole et cocotte), `pan`, `oven`, `riceCooker`, `fridge` (D-129) ;
  - **quantités** : la table du bilan est gardée (curry-coco à 2 repas, riz 100 g, pâtes 150 g, lentilles 100 g…), appliquée sur `dev` à l'étape 0 (D-124) ;
  - **arrondi** : une pièce entière mise à l'échelle s'arrondit à l'entier quand le nombre de repas change (3 œufs pour 2 repas donnent 2 œufs pour 1, pas 1,5) ; ½ oignon reste ½ ;
  - **portail pendant un minuteur** : une recette écrite ou corrigée par l'agent pendant une séance avec minuteur en cours attend : elle arrive au centre dès que la séance est finie ou abandonnée ;
  - **ordre** : la session de maquettage (D-130) passe d'abord ; la réalisation est lancée une fois les maquettes validées.

## D-132 — La bulle des repas : sur l'axe sous l'arc, tirée par pas de 34 px (précise D-124, D-130) (2026-11-24)

- Contexte : session de maquettage de la Phase 4 (`docs/bilans/phase-4-maquettes.md`, maquette `docs/maquettes/phase-4/01-bulle-repas.html`), validée telle quelle par Thomas.
- Options (place) : sur l'axe sous l'arc des gouttes · dans l'arc ; (toucher bref) : rien · fait tourner les valeurs
- Décision (Thomas) :
  - **la bulle est sur l'axe, sous l'arc des gouttes** (centre 195, 542 dans un cadre 390 × 844), de 48 dp de diamètre, de la matière du plat, non fusionnée au noyau. L'accroche du plat descend de 56 px quand elle est là ;
  - **tirer ↑ / ↓ change d'un repas tous les 34 px**, en direct ; la bulle suit le doigt, freinée, 22 px au plus ; **de 1 à 6**, et au-delà elle frémit avec une vibration ;
  - **un toucher bref la fait seulement frémir** : le seul geste est tirer ;
  - **pendant une séance gardée, elle reste visible et figée** ; la tirer la fait frémir. La pastille du minuteur se pose sur le haut du noyau ;
  - « parts » pour un dessert (`notADish`) ; pas de bulle si la recette ne se multiplie pas.
- Conséquences : priorité des cibles bulle, goutte, noyau, vide ; toucher ou tirer le noyau vers le bas ouvre toujours la cuisine (D-122) ; TalkBack : élément réglable de 1 à 6, un texte sans action quand elle est figée ; les valeurs vont dans `src/design/`.

## D-133 — La fin de la recette : un écran de fin, le noyau se vide de ce qu'on a mangé, un seul appel (modifie D-123, D-125, D-126) (2026-11-24)

- Contexte : maquette `02-bocal-restes.html`, refaite quatre fois avec Thomas. Le nom du fichier est resté, mais il n'y a plus de bocal.
- Décision (Thomas) :
  - **← sur la dernière étape ne termine plus** : il ouvre un écran de fin. « Sinon un slide en pensant voir l'étape d'après termine la recette, ce qui est frustrant » ;
  - **l'écran de fin reprend la mise en page du plat**, sans satellites ni humeurs : le noyau au centre, les ingrédients en arc dessous (leur nom seul, sans quantité), la bulle de D-132 dessous ;
  - **le noyau est du verre rempli du liquide du plat au niveau restes ÷ repas** ; la bulle dessous règle les restes ↑ / ↓, de 0 au nombre de repas, pré-réglée à repas − 1 ;
  - **tirer le noyau vers l'agent confirme** (le geste qui ouvre la cuisine depuis le plat, même seuil), les gouttes suivent ; **toucher le noyau revient en cuisine**, sur la dernière étape. →, ↓ depuis le vide et le retour Android gardent leur sens ;
  - **plus de bocal, plus de validation seule après 1,6 s** : « comme ça un seul appel, pas besoin de se précipiter, et un seul écran » ;
  - **un seul appel à l'agent** porte la recette, le nombre de repas, les restes et le stock : **l'agent écrit le stock et les restes**, et la goutte de retour annule tout ;
  - **à la réponse**, les ingrédients finis plongent dans l'agent l'un après l'autre, ceux qui baissent rapetissent, et la bulle des restes sort du noyau et file vers le point de chez toi. « J'adore l'animation avec les ingrédients qui se rangent » ;
  - le nom reste « Restes de {nom court} » (« Restes de poulet curry-coco »).
- Conséquences : D-123 (← sur la dernière étape termine) et le bocal de D-126 sont remplacés ; TalkBack : la bulle est réglable (« 1 portion à garder »), le noyau a deux actions, « terminer » et « revenir en cuisine » ; les dimensions et durées sont dans le bilan des maquettes. **Le plat cuisiné qui quitte le centre n'est pas pour la Phase 4** : il peut revenir au centre après la fin, et c'est accepté jusqu'à la mémoire des goûts (`deck.ts` ne change pas) ; ce que fait la goutte de retour du plat au centre attend la même phase.

## D-134 — « Sans réseau » est une panne, pas un cas à prévoir (modifie D-125) (2026-11-24)

- Contexte : D-125 prévoyait un message rouge « je n'ai rien retiré du stock » à une fin de cuisine hors ligne.
- Décision (Thomas) : « continue de considérer que "sans réseau" c'est un bug, l'app peut être cassée ou quoi, on n'a pas besoin de prévoir "sans réseau". Quand on cuisine via cette app on est chez soi, et on a le wifi ou la 5G, toujours. Donc pas de code inutile pour prévoir des trucs qui n'arrivent pas. Donc pour moi on compte sur l'agent toujours ».
- Conséquences : la fin de la cuisine n'a pas de branche hors ligne ; pas de code « au cas où ». Ce que le principe change ailleurs (file hors ligne au magasin D-005, cache à l'ouverture, marque hors ligne D-092, minuteurs) reste à trancher par Thomas ; d'ici là il ne vaut que pour la cuisine.

## D-135 — Les restes au plat : plat entier ou ingrédient, l'agent juge et estime (modifie D-126, ajoute à la Phase 4) (2026-11-24)

- Contexte : maquette `03-restes-au-plat.html`, faite à la demande de Thomas : « quand il y a des restes, l'agent doit estimer combien de temps ça peut se conserver au frigo et combien il y a de plats, et ça peut m'être proposé comme n'importe quelle autre recette ».
- Décision (Thomas) :
  - **deux sortes de restes** : le **plat entier** (« s'il me reste du poulet curry coco et riz, c'est un plat »), proposé comme une recette ; le **reste-ingrédient** (« des patates sautées, c'est un ingrédient pour accompagner un steak » ; « du poulet en sauce mais pas de riz »), qui devient une goutte d'une recette composée par l'agent ;
  - **l'agent juge** à la fin d'une cuisine si c'est un plat entier ou un ingrédient (un plat entier par défaut), et **estime la conservation et le nombre de portions** : J+2 n'est plus fixe ;
  - **au plat, une seule phrase, « Au frigo depuis x jours »**, sur le bas du noyau : « le fait qu'il soit mis en avant veut déjà dire qu'il faut le manger » ;
  - **« à finir vite » est exactement le code d'un ingrédient** : liseré orange plein, braise, note orange, seuil `FRESHNESS.urgentDays` ;
  - **toucher un plat entier de restes le réchauffe** : une étape écrite par l'agent, avec son minuteur, comme une petite cuisine ; **le tirer vers l'agent = mangé** (des portions retirées, comme « fini » au frigo) ; la bulle dessous dit combien de portions on mange ce soir.
- Conséquences : `items` gagne la sorte (plat entier ou ingrédient) ; `leftoverOf` devient facultatif (des restes sans recette, avec un nom structuré et une couleur choisis par l'agent) ; le classement des plats propose les restes « plat entier » ; l'agent compose les recettes qui utilisent un reste-ingrédient (`writeRecipe`). Reste ouvert : quand dire « il reste du poulet mais plus de riz » (à l'agent sur l'écran de fin, ou plus tard depuis chez toi).

## D-136 — Restes : un produit pour chaque reste, une recette éphémère, classés comme un ingrédient à finir (précise D-133, D-135) (2026-11-24)

- Contexte : vérification, par la session de décision de la Phase 4, de ce que les maquettes laissaient ouvert (`docs/bilans/phase-4-decision.md`, « Après les maquettes »). Une recette ne nomme ses ingrédients que par une clé de produit (D-064).
- Options (le reste-ingrédient dans une recette) : c'est un produit · un champ sur l'item ; (la recette composée autour) : gardée et liée au reste · éphémère ; (le plat entier au classement) : comme un produit à sauver · toujours au centre · un satellite ; (dire « plus de riz ») : à l'écran de fin · plus tard seulement
- Décision (Thomas) :
  - **un reste est un produit** : l'agent crée une fois un produit « Poulet curry-coco (reste) », « Patates sautées », au frigo, avec sa couleur ; la bulle des restes porte sa clé, et une recette le nomme comme tout ingrédient ;
  - **la recette composée autour d'un reste-ingrédient est éphémère** : elle disparaît quand le reste est fini ou jeté ; l'agent en recompose une à chaque fois ;
  - **le plat entier au classement** : « au centre si ça urge vraiment ou qu'on en a pas mangé le repas juste avant (ça ira sûrement avec mémoire ce 2ème critère), sinon satellite, fin comme une recette classique avec ingrédient à finir quoi » ;
  - **« il reste du poulet mais plus de riz » se dit à l'agent sur l'écran de fin** : parler termine la cuisine avec cette précision, dans le même appel que le stock et les restes ; plus tard, depuis n'importe où, l'agent peut encore changer un reste. **Les portions sont celles de la bulle** ; l'agent estime seulement la conservation (précise D-135).
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `leftoverOf` (facultatif), le nom et la couleur vont sur le **produit**, avec un drapeau qui l'écarte des suggestions de la saisie et du magasin ; l'**item** garde `portions`, gagne la sorte (`dish` ou `ingredient`, propre à chaque fois) et le pas de réchauffage écrit par l'agent dans l'appel de fin, pour que toucher les restes ouvre la cuisine tout de suite ;
  - la recette éphémère porte la clé du produit du reste ; Convex l'efface quand plus aucun item de ce produit n'est chez toi. Ce n'est pas une suppression demandée à l'agent : D-081 ne s'applique pas ; le classement ne la propose que si le reste est chez toi ;
  - au classement, un plat entier est une recette dont le seul ingrédient est le produit du reste, avec l'échéance de son item (D-048) ; le critère « pas mangé au repas juste avant » attend la phase de la mémoire ;
  - réchauffer suit D-122 (une seule séance à la fois) ; ← sur l'unique étape revient au plat, et tirer les restes vers l'agent vaut « mangé », en local.

## D-137 — Les assemblages : une préparation sur le produit, composée par l'app (session de décision 4B) (2026-11-24)

- Contexte : demande de Thomas (roadmap, ligne 4B). Ses mots : « il y a un entre-deux : des recettes qui ne sont pas vraiment des recettes. Steak pâtes, cordon bleu pâtes, riz poulet, poisson pané purée : tu associes juste 2 ingrédients. On ne va pas enregistrer la recette poisson pané purée, poisson pané riz, poisson pané pâtes […] je trouve ça dommage d'appeler ça des recettes. Il faut que ce soient des trucs proposés assez facilement, qui sont des variantes les uns des autres. » Sur `dev`, `steakGreenBeans` est déjà un assemblage enregistré comme recette. Coûts mesurés sur `dev` : une recette écrite par l'agent, environ 0,023 € et 10 s (p90 12 s) ; une réponse, environ 0,0125 € et 3 s (D-079 : plafond 10 € par mois).
- Options (le modèle) : une préparation sur le produit, assemblage calculé · des assemblages enregistrés (une base et sa liste) · des recettes « simples » liées en variantes · une recette éphémère de l'agent à chaque fois ; (les accords) : l'agent les écrit sur chaque base · une règle par rôle · l'agent à chaque proposition ; (les recettes qui ne sont que deux produits cuits à part) : converties · gardées
- Décision (Thomas) :
  - **un assemblage n'est pas une recette enregistrée** : chaque produit sait se cuisiner seul (sa **préparation** : une à trois étapes, avec poste, feu, minuteur, et sa quantité par repas) et porte un **rôle** : base, féculent ou légume. L'app compose un assemblage à partir du frigo : **une base et un ou deux accompagnements**. Rien n'est enregistré ; c'est instantané et lisible depuis le cache ;
  - **l'agent écrit les accords sur chaque base**, une fois, quand il complète le produit (D-086) : « poisson pané : purée, riz, pâtes, courgettes ». On les corrige à la voix (« le cordon bleu, pas avec du riz »). Ensuite l'app compose seule, sans appel ;
  - **les recettes qui ne sont que deux produits cuits chacun de leur côté deviennent des assemblages** : `steakGreenBeans` disparaît, le steak et les haricots verts gagnent leur préparation et leur accord. Une vraie recette garde une sauce, un mélange ou un ordre qui compte (curry-coco, riz sauté) ;
  - **un assemblage est « une recette de flemme »** : « un assemblage au final c'est un peu comme une recette de flemme ».
- Conséquences (recommandations de la session, à corriger si besoin) :
  - le produit gagne un rôle, une préparation et, sur une base, ses accords ; l'agent les écrit et les corrige (`updateProduct`), `validateProduct` les vérifie. Les quantités par repas suivent la table de D-131 (riz 100 g, pâtes 150 g) ;
  - un assemblage prend la forme d'une recette, calculée sur le téléphone par une fonction pure : clé stable faite de ses composants, nom fait de leurs noms courts (« Poisson pané, riz »), couleurs tirées des produits, la base au noyau. Le classement, le plat, la cuisine et l'écran de fin s'en servent sans le distinguer d'une recette ;
  - il se multiplie toujours (pas de moule, D-124), 1 repas par défaut ; il porte toujours l'humeur Flemme, plus celles de ses accompagnements (D-138).

## D-138 — Au plat : maintenir change l'assemblage, jeter une goutte l'enlève, l'humeur cherche d'abord dans la famille (précise D-137 ; modifie D-051, D-104) (2026-11-24)

- Options (changer d'accompagnement) : maintenir le noyau et maintenir une goutte · maintenir le noyau seul · maintenir une goutte seule ; (enlever un accompagnement) : jeter la goutte · pas de geste ; (une humeur sur un assemblage) : la famille d'abord, partout · seulement sur un assemblage · seulement Léger
- Décision (Thomas) :
  - **un assemblage se montre comme un plat** : le noyau aux couleurs de la base, une goutte par composant dans l'arc (D-104), son nom fait des produits ;
  - **maintenir le noyau passe à l'assemblage suivant** de la même base, le plus faisable d'abord (riz → pâtes → patates sautées du frigo), comme une variante (D-105). Pas de geste sur une goutte pour changer un seul accompagnement : à la voix, « plutôt avec des pâtes » ;
  - **jeter la goutte d'un accompagnement l'enlève** (poisson pané, courgettes, riz → sans le riz), avec son ombre 5 s pour annuler ; la goutte de la base ne se jette pas, elle frémit : enlever la base, c'est pousser le plat ;
  - **une humeur cherche d'abord dans la famille du plat au centre**, puis ailleurs comme aujourd'hui, pour les recettes comme pour les assemblages : Léger sur poisson pané riz → poisson pané, courgettes, riz (« si sur le poisson pané je glisse la bulle un peu plus healthy, hop, ça rajoute des courgettes ») ; Léger sur le tiramisu → tiramisu aux fraises. Les trois humeurs jouent : Flemme, l'accompagnement le plus rapide ; Gourmand, la purée ;
  - **pas de maquette** : les gestes sont ceux qui existent ; le seuil du lancer d'une goutte et l'arrivée d'un légume se règlent sur le Pixel.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - D-051 change : une humeur ne prend plus le mieux classé de toute la base, mais d'abord celui de la famille du noyau (ses variantes, ou les assemblages de sa base) qui porte l'étiquette ;
  - D-104 change : une goutte d'accompagnement lancée **vers le haut ou le côté**, au-delà d'un seuil de vitesse, est enlevée ; tirée puis lâchée, elle revient à sa place ; **lâchée sur l'agent, elle revient aussi** (le geste « vers toi » veut dire « fini » au frigo, il ne doit pas finir un produit depuis le plat). Sur une recette, une goutte lancée revient à sa place ;
  - TalkBack : le noyau d'un assemblage garde l'action de la variante (« assemblage suivant ») ; une goutte d'accompagnement gagne « enlever » ; la base n'en a pas ;
  - l'assemblage choisi (avec un accompagnement enlevé) vit avec le plat du moment, sur le téléphone, comme un plat choisi (D-050) ; sa clé suit ses composants.

## D-139 — Au deck : un assemblage par produit à finir, et un autour d'une base présente (précise D-048, D-049, D-137) (2026-11-24)

- Contexte : les pâtes et le riz sont des placards (jamais manquants, D-064) : chaque base du frigo donne un assemblage sans manquant, qui battrait vite les recettes.
- Options (combien) : un au plus · un par base à finir · classés comme des recettes sans limite ; (un accompagnement à finir) : il fait venir un assemblage · les bases seules ; (un steak frais) : à la demande seulement · un en plus si rien n'urge · steak-haricots reste une recette
- Décision (Thomas) :
  - **un assemblage par produit à finir**, base ou accompagnement. Ses mots : « si un accompagnement reste en orange, et qu'il y a pas de recette avec, on lui trouve une base, et si j'en ai pas, on propose avec ingrédient manquant, genre cordon bleu, poisson pané, steak » ;
  - **même quand rien n'est à finir, un assemblage autour d'une base présente** peut venir, classé comme une recette : « même quand aucun produit n'est forcément à finir, on peut montrer un assemblage autour d'une base présente oui ».
- Conséquences (recommandations de la session, à corriger si besoin) :
  - les assemblages entrent dans le classement de D-048 comme des recettes ; **à rang égal, une recette passe devant un assemblage** (un critère avant le moment et la clé) : « s'il y a pas de recette avec » ;
  - un accompagnement à finir cherche sa base par les accords (les bases qui le nomment) : une base présente d'abord, sinon une base manquante, en goutte pâle (D-049, au plus 2 manquants) ;
  - taper ou dire le nom d'une base (« steak », « steak pâtes ») met son assemblage au centre, comme une recette nommée (D-106) ;
  - D-133 disait que `deck.ts` ne change pas en Phase 4 : il change, pour les assemblages et les restes.

## D-140 — La cuisine d'un assemblage : des étapes entrelacées par l'app (précise D-121, D-128, D-137) (2026-11-24)

- Options : entrelacées par l'app · une étape par composant, sans calage · écrites par l'agent à l'ouverture de la cuisine
- Décision (Thomas) : **l'app ordonne les préparations pour que tout soit prêt en même temps** : le riz d'abord, les courgettes à 10 min de la fin, le poisson pané à 8 min. Aucun appel ; le chef d'orchestre et « prêt vers » marchent comme pour une recette.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - une fonction pure fabrique les étapes (départs prévus, postes, minuteurs) à partir des préparations et du nombre de repas ; les quantités se multiplient, jamais les temps (D-124) ;
  - chaque étape fabriquée garde la clé du produit dont elle vient : « c'est plutôt 12 min » en cuisine corrige la **préparation du produit** (`updateProduct`), pour toujours, comme une recette (D-121, D-128) ;
  - l'écran de fin et l'appel de fin (D-133) marchent tels quels : l'assemblage a ses ingrédients. Il n'a pas de `lastCookedAt` : la mémoire des goûts dira où le noter.

## D-141 — Restes : un reste au rôle simple entre dans un assemblage, sinon une recette éphémère (modifie D-136) (2026-11-24)

- Contexte : l'exemple de Thomas, « quand tu as le poisson pané à finir, ils te proposent de l'accompagner avec un reste du frigo (des patates sautées) », est le reste-ingrédient de D-135 et D-136, pour qui l'agent devait écrire une recette éphémère.
- Options : il entre dans un assemblage · les deux · on garde D-136
- Décision (Thomas) : **les deux**. Un reste qui a un rôle simple (base, féculent, légume) entre dans un assemblage : patates sautées (reste) et steak ; poulet en sauce sans riz et riz. Sinon, l'agent compose une recette éphémère, comme D-136.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - à l'écran de fin, l'agent donne au produit du reste son rôle (ou aucun) et sa **préparation, qui est son réchauffage** : le pas de réchauffage passe de l'item (recommandation de D-136) au produit ;
  - **un reste « plat entier » est un assemblage d'un seul composant**, sa base, sans accompagnement : il se classe comme un produit à finir (D-136), et toucher le noyau le réchauffe ;
  - un reste-ingrédient sans rôle simple reçoit une idée de l'agent (D-142), éphémère parce qu'elle nomme le produit du reste ; elle disparaît avec lui (D-136).
  - l'assemblage d'un reste-plat entier garde les gestes de D-135 : toucher le réchauffe, le tirer vers l'agent veut dire « mangé » (pas « ouvrir la cuisine », D-122), et la bulle dessous dit les portions mangées ce soir.

## D-142 — Les idées de l'agent : une recette pour finir un produit, gardée ; maintenir invente une variante (précise D-062, D-139 ; lève les réserves de D-083 et D-105 ; modifie D-105) (2026-11-24)

- Contexte : à la question sur un accompagnement à finir, Thomas ajoute : « s'il reste des courgettes depuis 24h au frigo, on peut proposer une quiche aux courgettes (même si y'a pas la recette), un cake courgettes mozzarella, des pâtes aux courgettes et parmesan, tu vois ce genre de choses ? comment faire ? faut l'agent pour ça ». D-083 réservait les « variantes générées » et D-105 « la variante inventée en direct », chacune pour une interview à venir.
- Options (quand) : en fond, une fois par produit · à l'ouverture du plat · à la demande seulement ; (combien) : une, et maintenir en demande une autre · trois d'un coup · une seule ; (que devient-elle) : éphémère sauf si on la garde · gardée si cuisinée · toujours gardée ; (maintenir pour une autre) : tout plat sans autre variante · seulement sur une idée ; (quand) : dans la 4B · plus tard
- Décision (Thomas) :
  - **en fond, quand un produit est à finir et qu'aucune recette ne peut le finir** : « pour essayer de trouver une recette avec ce qu'on a chez soi pour le finir (voire acheter 1 ou 2 petits ingrédients en plus, ça permet de découvrir des recettes), sinon à la demande vocale » ;
  - **une idée par produit** ; **maintenir le noyau en demande une autre** ;
  - **une idée est toujours gardée** dans la base : « de toute manière la phase suivante sur la mémoire retiendra les recettes qui me plaisent et celles moins ». Seule exception, **une idée qui nomme un reste est éphémère** (D-136, D-141) ;
  - **maintenir invente une variante sur tout plat** : maintenir montre d'abord les variantes faisables (D-105) ; quand il n'y en a pas, ou au bout du cycle, l'agent invente une variante avec le frigo, liée au plat et gardée. Recettes, idées et assemblages compris ;
  - **dans la 4B**, donc dans la Phase 4.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - les réserves « variantes générées » (D-083) et « la variante inventée en direct » (D-105) sont levées ;
  - D-105 change : au bout du cycle, maintenir ne revient plus au plat de départ, il en invente une nouvelle ; le cycle suivant repasse par le plat de départ, puisque la nouvelle variante entre dans la famille ;
  - « aucune recette ne peut le finir » : aucune recette de la base (les assemblages ne comptent pas) qui l'utilise et à qui il manque au plus 2 ingrédients (D-049). L'idée suit le même seuil : au plus 1 ou 2 petits ingrédients à acheter ;
  - l'idée est une recette complète, écrite par le chemin de `writeRecipe` et validée par `validateRecipe`. Elle arrive au plat quand elle est prête, sans attente. Une fois gardée, la prochaine fois que le produit est à finir, une recette le finit déjà : pas de nouvel appel ;
  - une variante inventée en maintenant attend la réponse de l'agent (environ 10 s, D-088), puis arrive au centre par le portail (D-085) ;
  - maintenir pour inventer est refusé tant qu'un minuteur tourne, comme appeler un autre plat (D-122) : le noyau frémit, sans appel ni coût ;
  - chaque appel s'inscrit dans `agentCalls` et compte dans le plafond de D-079.

## D-143 — La 4B se fond dans la Phase 4, sans maquette (précise D-130, D-131) (2026-11-24)

- Options : fondue dans la Phase 4 · avant la Phase 4 · après la Phase 4 ; (maquette) : pas de maquette · une maquette courte
- Décision (Thomas) : **les assemblages et les idées se font dans la réalisation de la Phase 4**, en une seule release à la fin. **Pas de maquette.**
- Conséquences : le plan de réalisation de la Phase 4 change (`docs/bilans/phase-4b-decision.md`) : l'étape 0 ajoute rôles, préparations et accords et convertit steak-haricots ; une étape « assemblages au plat » vient après la vue cuisine ; les restes (étape 6) et l'agent en cuisine (étape 7) s'adaptent ; une étape « idées de l'agent » vient avant la fin de phase.

## D-144 — Plusieurs préparations par produit ; maintenir les parcourt ; les accords nomment le produit (modifie D-137, D-138) (2026-11-24)

- Contexte : mini-interview de la réalisation de la Phase 4. Le bilan 4B proposait une seule préparation par produit, la purée sur `potatoes`, et des humeurs sur le produit.
- Options (la purée) : préparation des patates · produit à part ; (maintenir) : parcourt aussi les préparations · à la voix seulement ; (les accords) : nomment le produit · nomment une préparation
- Décision (Thomas) :
  - **un produit a plusieurs préparations** : « y'a plusieurs manières de faire des patates hein, patates sautées, purée, etc. Comme des haricots qui peuvent se faire à la casserole ou sautés avec de l'ail et du beurre à la poêle » ;
  - **maintenir le noyau parcourt aussi les préparations**, comme un accompagnement : steak, riz → steak, pâtes → steak, purée → steak, patates sautées ;
  - **les accords d'une base nomment le produit** : toutes ses préparations vont avec ;
  - **les préparations sont de l'édito, pas du code** : « ça arrivera après avec les usages non ? le but c'est qu'il n'y ait rien dans l'app de base ». Pour commencer : la table du bilan 4B telle quelle, plus les patates (purée, sautées), les haricots verts (à l'eau, sautés ail et beurre) et les champignons à la crème.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `prep` devient `preps` : une liste de préparations, chacune avec sa clé, son nom (fr et en, une donnée, pas une clé de `translate()`), ses étapes (une à trois), sa quantité pour un repas, ses ingrédients secondaires (l'ail et le beurre des haricots sautés, la crème des champignons) et **ses humeurs** (purée et champignons à la crème `indulgent`, haricots à l'eau `light`) : les humeurs passent du produit à la préparation ;
  - les ingrédients secondaires d'une préparation comptent comme ceux d'une recette : à la cuisine, à la faisabilité (une crème absente est un manquant) et à l'appel de fin ;
  - la clé d'un assemblage nomme la préparation (`assembly:steak+potatoes.mashed`), et son titre le nom de la préparation (« Steak, purée ») ;
  - les champignons gardent la poêle de la table et **gagnent** « à la crème » ;
  - les préparations s'écrivent sur `dev` par une mutation interne ; rien n'est en dur dans `src/`. L'agent en ajoute ou en corrige ensuite à la voix (`updateProduct`).

## D-145 — Les garnitures : un œuf s'ajoute sur un assemblage, à finir, à la voix ou avec Gourmand (précise D-137, D-138) (2026-11-24)

- Contexte : le bilan 4B demandait si « œufs au plat, riz » était un assemblage.
- Options (base) : œufs comme base · non ; (quand) : à finir ou à la voix · aussi avec Gourmand · à la voix seulement
- Décision (Thomas) : les œufs ne sont pas une base. « C'est des ingrédients mais ça peut facilement s'ajouter sur un plat, par exemple sur un steak avec des haricots, ou dans des pâtes pour une recette. » **Un œuf s'ajoute sur un assemblage quand il est à finir, quand on le dit (« avec un œuf ») ou avec l'humeur Gourmand.**
- Conséquences (recommandations de la session, à corriger si besoin) :
  - un quatrième rôle, **garniture** (`topping`) : les œufs, avec une préparation (œuf au plat, poêle, 4 min) ;
  - **une garniture au plus**, en plus des un ou deux accompagnements de D-137 ;
  - **elle passe par les accords** de la base, comme un accompagnement : pas d'œuf sur le saumon si l'agent ne l'a pas écrit ;
  - **pas de goutte pâle pour une garniture** : elle ne vient que si elle est chez toi ;
  - **Gourmand dans une famille** choisit la préparation `indulgent` (la purée) et ajoute la garniture si elle est chez toi ; sans préparation `indulgent` ni garniture, il cherche ailleurs comme aujourd'hui ;
  - sa goutte se jette comme celle d'un accompagnement (D-138) ; les recettes gardent les œufs comme ingrédient.

## D-146 — Essais sur le Pixel à chaque étape (précise D-143) (2026-11-24)

- Décision (Thomas) : **la réalisation pousse une release locale de Cooked dev sur le Pixel à la fin de chaque étape qui a des critères « sur le Pixel »**, et Thomas essaie quand il peut. La release de livraison reste celle de l'étape 8 (D-120, D-143).

## D-147 — Un assemblage au plat : jeter une goutte la remplace, maintenir le noyau en ajoute une (modifie D-138, D-144 ; précise D-142, D-145) (2026-11-24)

- Contexte : tranché par Thomas avec la session de décision de la 4B, après D-144 à D-146 ; transmis à la session de réalisation pour être consigné.
- Ses mots :
  - « Si je prends le cordon bleu, donc la bulle de l'ingrédient cordon bleu, et que je la dégage sur le côté, avec l'animation comme d'hab, la shadow pendant 5 secondes, je peux le faire revenir. Si je le dégage, ça me propose un assemblage où on garde tout le reste, mais ça remplace automatiquement par une autre base. »
  - « Alors que si je maintiens, on garde la base et l'accompagnement, mais on peut en rajouter, par exemple ajouter des haricots ou ajouter un œuf. »
- Décision (Thomas) :
  - **jeter une goutte la remplace** par un autre élément du même rôle, et garde tout le reste ; la même règle vaut pour la base et pour les accompagnements :
    - cordon bleu → une autre base dont les accords couvrent les accompagnements gardés ;
    - riz → pâtes ou purée : le remplaçant se cherche parmi les produits et leurs préparations (D-144), ce qui est à finir d'abord, puis ce qui est chez toi, puis les placards, puis le manquant en goutte pâle (D-139) ;
    - l'ombre reste 5 s : la toucher ramène l'élément d'avant ;
    - enlever sans remplacer se dit à l'agent (« sans riz ») ;
    - exception : une garniture (l'œuf, D-145) n'a pas d'équivalent, jeter l'enlève ;
  - **maintenir le noyau ajoute un élément** de ses accords qui n'y est pas encore, ce qui est à finir d'abord, puis ce qui est chez toi (un légume, une garniture) ; un élément par maintien, jusqu'à six gouttes au plus (D-104) ; quand il n'y a plus rien à ajouter, l'agent invente une recette autour (D-142) ;
  - sur une recette, rien ne change : maintenir montre les variantes, puis invente (D-105, D-142).
- Conséquences :
  - D-138 tombe sur deux points : « la base frémit » et « jeter un accompagnement l'enlève » ; sur un assemblage, maintenir ne parcourt plus « l'assemblage suivant » ni les préparations (D-138 et la partie « maintenir » de D-144 sont remplacées) ;
  - recommandations de la session de décision, à corriger si besoin :
    - le plafond « un féculent et un légume au plus » ne vaut plus pour les ajouts (des haricots en plus des courgettes) ; une seule garniture reste la règle (D-145) ;
    - lâchée sur l'agent, une goutte revient toujours à sa place, elle ne finit rien au frigo (D-138) ;
    - pendant qu'un minuteur tourne, jeter et maintenir sont refusés, comme tout changement de plat (D-122) ;
    - TalkBack : chaque goutte a l'action « remplacer » (« enlever » pour une garniture), le noyau d'un assemblage a « ajouter » ;
    - les humeurs (la famille d'abord, D-138 et D-145) ne changent pas ; pousser un assemblage pousse toujours sa base ;
    - le bilan `docs/bilans/phase-4b-decision.md` décrit encore l'ancien maintien : D-147 fait foi.

## D-148 — L'alarme des minuteurs : expo-notifications pour l'instant, le module natif plus tard (précise D-127) (2026-11-24)

- Contexte : point d'arrêt de l'étape 3 de la réalisation. Le code natif d'`expo-notifications` 58.1.9 sait programmer une alarme exacte (`setExactAndAllowWhileIdle`, ou `setAlarmClock`), donner au canal l'usage audio « alarme » et passer Ne pas déranger (`bypassDnd`), mais pas répéter le son jusqu'au toucher (`FLAG_INSISTENT`) ni ouvrir un écran plein quand le téléphone est verrouillé (`fullScreenIntent`).
- Options : un petit module natif local · une librairie (type Notifee) · `expo-notifications` seul, une alarme moins insistante
- Décision (Thomas) : « expo notification pour l'instant, on notera pour plus tard le module natif spécial ».
- Conséquences : un minuteur fini sonne une fois, à l'heure exacte, avec le son du système en usage « alarme », passe le silencieux et Ne pas déranger (accès accordé par Thomas), en notification prioritaire ; l'app au premier plan, elle, vibre jusqu'au toucher. Le son répété jusqu'au toucher et l'écran plein verrouillé attendent un module natif, à reprendre plus tard (avec la phase des sons, D-117, si Thomas le veut).

## D-149 — Après le premier essai sur le Pixel : maintenir n'invente plus, la bulle compte un pas par geste, le titre du noyau en clair (modifie D-132, D-142) (2026-11-26)

- Contexte : premier essai de la réalisation de la Phase 4 sur le Pixel.
- Décision (Thomas) :
  - **maintenir sans variante n'appelle plus l'agent** : « le fait de maintenir si y'a pas de variant ça t'appelle direct l'agent, j'aime pas finalement ». Le noyau frémit et le bandeau dit qu'il n'y a pas d'autre version ; au bout du cycle, maintenir revient au plat de départ (D-105). Sur un assemblage, quand plus rien ne s'ajoute, il frémit aussi ;
  - **la bulle des repas compte un pas par geste** : « j'aimerais le fonctionnement où ça incrémente/décrémente de 1 en 1 à chaque geste, peu importe la hauteur tu vois ? là c'est trop sensible ». Tirer ↑ ajoute un, ↓ retire un, dès que le geste dépasse quelques pixels ; la bulle des restes de l'écran de fin fait pareil ;
  - **le titre du noyau s'écrit en clair** : « sur la recette du butter chicken par exemple le texte noir ne se voit pas, faut qu'il soit blanc ».
- Conséquences : D-142 garde les idées en fond pour finir un produit ; la variante inventée ne vient plus que de la voix (« invente une autre version du curry », `writeRecipe` avec `variantOf`). D-132 perd le pas de 34 px. Le titre prend une encre claire, sauf sur un noyau clair (une crème, des pâtes), où il garde une encre sombre (`titleInk`).

## D-150 — Sous la bulle des repas, l'accroche se masque (modifie D-132) (2026-11-27)

- Contexte : sur le Pixel 11 Pro, l'écran visible du plat est plus court que le cadre des maquettes (environ 806 px au lieu de 844). Descendue de 56 px sous la bulle des repas (D-132), l'accroche n'avait plus qu'une ligne coupée, qui touchait l'humeur Léger.
- Options : masquer l'accroche · remonter les humeurs
- Décision (Thomas) : **masquer l'accroche** quand la bulle des repas est là.
- Conséquences : sans bulle (une recette dans un moule, des restes d'une seule portion), l'accroche reste à sa place, sur les lignes qui tiennent au-dessus des humeurs ; des restes d'une seule portion n'ont plus de bulle, il n'y a rien à régler, et « Au frigo depuis… » se lit (D-135). TalkBack lit toujours la raison du plat sur le noyau.

## D-151 — En cuisine, le minuteur de l'étape devient une bulle ; la page se resserre (modifie D-121, D-123) (2026-11-27)

- Contexte : deuxième essai de la Phase 4 sur le Pixel, une recette cuisinée de bout en bout.
- Décision (Thomas) :
  - **le minuteur de l'étape est une bulle en haut à droite**, en tête de la colonne des autres minuteurs : « la petite bulle en haut à droite là, qui se cale [...] c'est génial. À tel point que je pense qu'on peut virer le minuteur marqué en gros qui est sous le titre principal de chaque étape ». Les gestes ne changent pas (D-123) : toucher n'importe où le lance, « la bulle est vide, et quand on appuie, hop, elle se remplit et elle baisse » ; maintenir ferme un anneau autour d'elle et « la bulle redevient vide pour annuler le minuteur » ;
  - **le liquide de la page est celui de l'étape à l'écran** : « quand je suis sur une étape, je vois où en est le minuteur en cours, visuellement avec le liquide qui descend [...] si je swipe et puis boum, visuellement le liquide descend, un truc un peu fluide, un peu organique ». Une étape sans minuteur lancé n'a pas de liquide ; d'une étape à l'autre, il se verse ou se vide en douceur ;
  - **les visuels des postes s'animent en boucle**, minuteur lancé ou non : « ça donne vraiment de la vie à l'application » ;
  - **toucher le plat ouvre la cuisine par un portail**, comme le point vers chez toi : « quand je clique sur le repas, boum, ça m'ouvre la recette et donc ça me fait ce même geste ». Il part du bord du noyau, à la couleur du plat ;
  - **la page se resserre** : « il y a un peu trop de texte à l'écran, ou alors il y a des espaces qui sont pas trop exploités ». Le nom du plat tient sur deux lignes au plus et va jusqu'à la colonne des minuteurs ; l'étape suit le visuel au lieu d'être poussée en bas ; **« ensuite » disparaît** : « si je veux voir l'étape d'après, je fais juste un glissement » ;
  - **un nombre ne quitte pas son unité** : « 250 grammes, parfois le G se met à la ligne. On pourrait mettre juste un espace insécable ».
- Conséquences : l'anneau du minuteur sous l'étape (`TimerRing`) disparaît ; le visuel et ses ingrédients commencent sous la colonne des bulles quand elle est longue. TalkBack lit le minuteur de l'étape sur la page, comme avant. Le portail vers la cuisine ne part que d'un geste sur le noyau ; une cuisine demandée à l'agent s'ouvre sans portail.

## D-152 — En cuisine, le minuteur se touche sur sa bulle ; toucher à droite ou à gauche change d'étape (modifie D-123, D-151) (2026-11-27)

- Contexte : après avoir joué avec la bulle du minuteur de D-151 sur le Pixel.
- Décision (Thomas) :
  - **toucher la bulle lance le minuteur, la maintenir l'arrête** : « je préférerais un tap sur la bulle du minuteur, tout simplement, et un maintien sur la bulle du minuteur pour l'arrêter » ; le liquide qui descend sur l'écran reste ;
  - **toucher à droite ou à gauche change d'étape**, « comme sur des stories Instagram » : à droite l'étape suivante, à gauche la précédente ; « le slide doit toujours marcher » ;
  - **une bulle vide n'a pas de halo** : « le halo de la couleur du plat qui est derrière le minuteur, quand la bulle est vide, il devrait ne pas exister pour laisser vraiment une bulle vide ».
- Conséquences : la grammaire de la cuisine devient ← ou toucher à droite = étape suivante, → ou toucher à gauche = précédente, toucher la bulle de l'étape = lancer, la maintenir 800 ms = arrêter, ↑ = +1 min, ↓ = sortir. Toucher à droite sur la dernière étape ouvre l'écran de fin, comme ←. Toucher la bulle d'une autre étape y mène, sans rien lancer. Vide, la bulle n'a que son verre et un bord à l'encre du thème ; le halo et la couleur du plat arrivent avec le liquide.

## D-153 — Arrêter un minuteur l'annule (précise D-123, D-152) (2026-11-27)

- Contexte : sur le Pixel, après avoir maintenu la bulle des saucisses, la cuisine disait « prêt vers 17:10 » alors qu'il restait 15 min de saucisses et le mijotage : le plan comptait un minuteur arrêté comme une étape finie.
- Options : annulé (l'étape reste à faire) · étape finie
- Décision (Thomas) : **annulé**.
- Conséquences : le plan de la séance (`sessionSchedule`) oublie un minuteur arrêté ; son étape repart de maintenant avec sa durée entière, comme si on ne l'avait pas lancée, et « prêt vers » ne recule plus. La goutte de retour le relance toujours là où il en était. Une étape finie se dit en passant à la suivante.

## D-154 — En cuisine : « dans 12 min » au lieu de « maintenant », la barre en cours à la couleur du plat, les repas se corrigent sur le plat (modifie D-124, D-151) (2026-11-28)

- Contexte : troisième essai de la Phase 4 sur le Pixel.
- Décisions (Thomas) :
  - **la bulle du minuteur n'arrive plus en frémissant** : « quand un minuteur apparaît à l'écran, il arrive en vibrant [...] comme s'il faisait une erreur ». Elle ne frémit qu'à un refus fait pendant qu'elle est là ;
  - **« maintenant · 22:40 » devient « dans 12 min », sinon rien** : « le maintenant, je le comprends pas bien [...] ce qu'on aimerait savoir, c'est par rapport à un minuteur qu'on a lancé, à quel moment est-ce qu'il faut faire l'étape d'après ». Options : « dans 12 min » sinon rien · lié au minuteur (« quand il reste 5 min au riz ») · supprimer ; choix : « dans 12 min » sinon rien. La ligne ne s'écrit que si l'étape est à faire plus tard (D-073) ;
  - **la barre de l'étape à l'écran prend la couleur du plat et se remplit** : « la barre courante n'est pas assez mise en avant [...] si un minuteur est lancé, voir l'avancement sur la barre ». Options : couleur et remplissage · animation · les deux ; choix : couleur et remplissage. Une étape sans minuteur se remplit avec le temps passé dessus ; un minuteur arrêté vide sa barre (D-153) ;
  - **le nombre de repas se corrige pendant la cuisine** : « imaginons que j'ai misclick et que j'ai lancé pour le mauvais nombre de personnes, bah, je suis niqué ». Options : sur le plat · une bulle en cuisine · à la voix ; choix : sur le plat.
- Conséquences : D-124 ne fige plus les repas d'une séance. On ressort (↓), la bulle des repas sous le noyau reste réglable, et les quantités de la cuisine suivent ; les temps ne bougent jamais. L'écran de fin propose ses restes sur le nombre corrigé.

## D-155 — La couleur d'un plat est celle de son corps ; la partition ne bouge qu'à un geste (précise D-121, D-151) (2026-11-28)

- Contexte : quatrième essai sur le Pixel, avec les pâtes aux tomates rôties. Thomas : « pourquoi est-ce que dans le minuteur et même dans le plat là, il est tout blanc ? [...] ce plat-là, c'est un fond rouge avec des petits ronds blancs » ; la bulle des portions de l'écran de fin « est d'un coup toute petite » ; « j'ai l'impression que les barres de la timeline en bas se décalent [...] pour moi la timeline devrait pas bouger ».
- Cause : le noyau est fait de calques, le premier dessiné par-dessus ; ce plat commence par deux reflets blancs qui s'effacent en transparent. Le liquide des minuteurs, la bulle des repas, l'écran de fin et l'encre du titre prenaient ce premier calque. La partition, elle, recalculait le plan à chaque seconde : en retard, l'étape à l'écran et la suite glissaient vers la droite et la fenêtre se tassait.
- Décision (correction, sur ces mots de Thomas) :
  - la couleur d'un plat est celle de **son corps**, le premier calque qui finit opaque (`bodyStops`) ;
  - les barres de la partition se calculent **au dernier geste** (lancer, arrêter, +1 min, changer d'étape, ouvrir la cuisine) : entre deux gestes, elles ne bougent pas, seule la tête de lecture avance ; un retard se lit à la tête de lecture qui dépasse la barre, puis le geste suivant recale la suite. « Prêt vers », le retard et « dans 12 min » suivent l'heure, à la minute : une étape qu'on tarde à lancer repousse la fin.
- Conséquences : le titre des pâtes aux tomates rôties passe en clair sur son corps rouge. Les humeurs, elles, ne changent pas : chacune garde la couleur du plat qu'elle amènerait, cherché d'abord dans la famille du plat au centre (D-138), et change donc avec lui.

## D-156 — Pas de règle pour un produit : la garniture ne s'invite plus d'elle-même (modifie D-145) (2026-11-29)

- Contexte : sur le Pixel, « Jambon, pâtes et œufs » et « Saucisses, pâtes et œufs » au plat. Thomas : « l'œuf est de trop à chaque fois [...] il devrait peut-être pas y être par défaut » ; puis : « je veux plus qu'il y ait de règles particulières sur justement ce genre de choses [...] faire une règle particulière sur l'œuf, je trouve ça un petit peu à l'encontre de la philosophie de l'application qui veut être assez générique [...] Imagine quelqu'un qui n'aime pas les œufs. »
- Revue du code et des consignes de l'agent : aucune logique ne nomme un produit (seules les données de démo le font). Deux règles visaient la garniture, c'est-à-dire l'œuf sur les données d'aujourd'hui : le plat par défaut l'ajoutait quand elle était à finir, et Gourmand ajoutait toute garniture chez toi.
- Décision (Thomas) :
  - **le plat par défaut n'a jamais de garniture** : la base, le féculent le plus faisable, et un légume s'il est à finir ;
  - **Gourmand suit les données** : il prend un féculent marqué gourmand, et une garniture seulement si sa préparation est marquée gourmande ; aucune ne l'est aujourd'hui ;
  - la garniture s'ajoute en maintenant le noyau (D-147), à la voix (« avec un œuf ») ou par une humeur que ses données portent.
- Conséquences : des œufs à finir n'apparaissent plus sur tous les assemblages ; les idées de l'agent (D-142) restent là pour les finir. Gardé, car générique : un légume à finir rejoint le plat par défaut (tout légume des accords, pour ne rien jeter) ; une garniture au plus ; Léger, Flemme et Gourmand ne lisent que les humeurs des préparations. Que le jambon soit une base est une donnée du catalogue de dev, à revoir avec la session « populate ».
- Puis, le même jour, Thomas revient sur le plat par défaut : « l'œuf, il était mis là parce qu'il était à finir [...] des œufs à finir, c'est rare [...] Peut-être qu'il faudrait remettre les règles ». Options : remettre la garniture à finir et garder Gourmand sur les données · remettre les deux. Choix : **la garniture à finir revient au plat par défaut**, la même règle que le légume à finir (ne rien jeter, quel que soit le produit) ; **Gourmand reste sur les données**. Sur `dev`, presque tout est « à finir aujourd'hui » : c'est ce qui mettait l'œuf partout.

## D-157 — Les défauts ouverts de la Phase 4 : une idée par quart d'heure, une alarme vibre dix minutes (précise D-127, D-142) (2026-11-29)

- Contexte : les défauts laissés ouverts dans le bilan de la Phase 4 ; Thomas : « Oui, les défauts ».
- Décisions (corrections, dans l'esprit de D-127 et D-142) :
  - **une idée de l'agent par quart d'heure au plus** (`FRESHNESS.ideaGapMs`) : six idées en 30 s coûtaient 0,15 € ; le délai part de la dernière idée demandée (`ideaAskedAt`), il tient quand l'app redémarre ;
  - **une alarme vibre au premier plan dix minutes au plus après sa fin** (`TIMER_ALARM.ringMs`), comme l'Horloge d'Android ; ensuite le bandeau et la bulle disent seuls qu'il est prêt. Une alarme finie depuis des heures ne vibre plus à l'ouverture de l'app ;
  - **le rectangle gris derrière la date n'est pas un défaut de l'app** : il vient de la touche Entrée envoyée par adb pendant les essais, qui fait sortir Android du mode tactile et souligne la première zone sélectionnable (l'heure) ; le clavier de l'écran ne le fait pas.

## D-158 — La partition d'un assemblage : une seule ligne par poste (précise D-140, D-121) (2026-11-30)

- Contexte : à la checklist de la Phase 4, la partition de « Steak, pâtes, courgettes et œufs » montrait trois lignes « poêle », une par élément (la session de réalisation de la 4B avait choisi une ligne par élément au même poste) ; on ne savait pas laquelle était laquelle.
- Options : une seule poêle · nommer chaque ligne d'après son élément · laisser tel quel.
- Décision (Thomas) : **« Une seule poêle »**. La partition garde une ligne par poste, pour une recette comme pour un assemblage ; les barres des éléments au même poste se suivent ou se chevauchent sur cette ligne.

## D-159 — La couleur d'un assemblage : deux couleurs au plus (précise D-137) (2026-11-30)

- Contexte : le noyau de « Steak, pâtes, courgettes et œufs » mêlait le rouge du steak, le jaune des pâtes et le vert des courgettes. Thomas : « la triple couleur pour les assemblages je trouve ça laid, il vaudrait mieux conserver une voire 2 couleurs max ».
- Décision : **la base et son premier accompagnement**, sur le cœur clair ; les autres accompagnements ne colorent plus le noyau (`ASSEMBLY.sideStops`).

## D-160 — Prod reprend à la Phase 4 : stock vide, catalogue et recettes de `dev` (lève D-120) (2026-11-30)

- Contexte : Thomas, le 30/11 vers 22 h : « à partir du 1er, on va pouvoir faire un build de prod et potentiellement mettre cette phase 4 en prod, où je vais pouvoir commencer à l'utiliser ». Prod n'était pas vide : son compte, 31 items (du 6 au 28/11), 7 recettes et 84 produits écrits avant D-089 et la 4B, que le schéma de la Phase 4 aurait pu refuser au déploiement du build.
- Options : aucun stock ni recette · aucun stock seulement · rien du tout, catalogue compris ; garder ou vider les anciennes données.
- Décision (Thomas) : **« Pas de stock seulement »** et **« Oui, tu fais tout ce soir »**. Prod part de son compte, sans stock, avec le catalogue et les recettes de `dev` ; Thomas renseigne son stock lui-même.
  - Fait le 30/11 par l'orchestrateur : export de prod (sauvegarde hors du dépôt, `~/Dev/perso/cooked-prod-backup-2026-11-30.zip`), tables `items`, `recipes` et `products` vidées (le compte et les tables d'authentification restent), Convex prod déployé depuis `1d51214`, import de 92 produits (ceux de `dev`, sans les quatre produits de restes) et des 30 recettes de `dev`. « Steak haricots verts », qui n'existait qu'en prod, est parti : c'est un assemblage depuis la 4B.
  - Le build EAS `preview` part le 1er décembre à 01:05 (tâche programmée sur le Mac ; 01:05 plutôt que 00:05 pour passer minuit UTC). Il redéploie Convex prod (D-060) et n'ajoute aucun produit.
- Conséquences : **D-120 est levée**. Prod est désormais tenu à jour : une phase se livre en release de Cooked dev pour les essais, puis en build `preview` de Cooked. Une correction de données sur prod reste une commande que Thomas lance lui-même, sauf accord explicite.

## D-161 — Un plat fait maison se dit à l'agent : c'est un reste (précise D-136, D-141) (2026-12-01)

- Contexte : premier soir sur prod. Thomas dit à l'agent qu'il a préparé la veille une sauce (poivrons, tomates, ail rôtis au four, écrasés à la fourchette), « pour à peu près 2 parts, pour accompagner des pâtes ou du riz ». L'agent répond qu'il ne peut pas l'ajouter à ce qui est à finir : un reste ne naissait qu'à la fin d'une cuisine dans l'app (D-133, D-136). Thomas : « Les 2 seuls trucs que je demande, ça marche pas. »
- Décision (Thomas, « Oui, les trois ») : **l'agent a une action `leftover`**. Un plat cuisiné hors de l'app devient un reste comme à la fin d'une cuisine : un produit `leftover` (plat entier ou ingrédient, son rôle s'il en a un, son réchauffage en une étape), et un item au frigo avec ses parts, à finir dans le temps que l'agent juge, compté depuis le jour où il a été fait. Le pourquoi de l'item est « Tu me l'as dit le 01/12 » ; le bandeau dit « Sauce poivrons au frigo, pour 2 repas. ».
- Conséquences : la création d'un reste (`storeLeftover`) sert la fin de cuisine et l'agent ; son schéma (`leftoverSchema`) et ses garde-fous (`leftoverProblems`) sont partagés. Un reste fait maison n'a pas de `leftoverOf`.

## D-162 — Chez toi, déposer une bulle sur le tas d'un autre endroit change l'endroit du produit (modifie D-069) (2026-12-01)

- Contexte : le même soir, Thomas range ses citrons à la corbeille et ses haricots au placard par l'agent. L'agent corrige bien les produits, mais les bulles restent au frigo : le champ gardait les endroits lus à l'ouverture de l'écran. En voulant les déplacer à la main, il n'y arrive pas : aucun geste ne le permettait (D-069, « pas de nouveau geste »). Les deux corrections ont ensuite été annulées par la goutte de retour, 8 s et 4 s après, sans doute touchée en cherchant à bouger une bulle.
- Décision (Thomas, « Oui, les trois ») :
  - **le geste du magasin vaut chez toi** : une bulle lâchée lentement sur le tas d'un autre endroit change l'endroit de son produit ; toutes ses bulles chez toi le suivent, et le bandeau dit « Citrons → corbeille. ». Un mot pas encore reconnu comme produit n'a pas d'endroit à changer ;
  - TalkBack : « déplacer vers corbeille », une action par autre endroit ;
  - **un produit qui change d'endroit déplace ses bulles tout de suite**, que le changement vienne de l'agent ou d'un geste, sans attendre la réouverture de l'écran.
- Conséquences : D-069 garde « un seul endroit par produit » ; seul « pas de nouveau geste » tombe. Mutation `products.setPlace`. Sans réseau, l'écriture échoue et la bulle reprend l'endroit du catalogue à la réouverture.

## D-163 — Un assemblage : une seule couleur, et des préparations qui se lisent seules (précise D-137, remplace D-159) (2026-12-01)

- Contexte : en prod, le plat proposait « Saucisses, à l'eau et pâtes », un noyau vert bordé de la couleur des saucisses, et seulement deux gouttes : saucisses et haricots. Le « à l'eau » était le nom de la préparation des haricots (« À l'eau »), qui ne se lit pas seul ; les pâtes, produit du placard (D-064) sans article au stock de prod, n'ont pas de goutte. Thomas : « Tout ce qui est assemblage, ça fait des couleurs absolument horribles [...] une seule couleur m'irait très bien ».
- Décision :
  - **le noyau d'un assemblage prend la seule couleur de sa base**, sur le cœur clair ; les accompagnements ne le colorent plus (`ASSEMBLY.baseStop`). D-159 tombe ;
  - **le nom d'une préparation se lit seul**, puisqu'il entre tel quel dans le nom de l'assemblage : « Purée », « Haricots à l'eau », « Pommes de terre sautées », jamais « À l'eau » ni « Sautées » (docs/recettes.md). Les six préparations à plusieurs façons (haricots verts, pommes de terre, champignons) sont renommées dans `dev` ; dans `prod`, c'est une commande que Thomas lance.
- Conséquences : rien ne change pour les gouttes ; un produit du placard sans article au stock reste dans le titre, sans goutte (D-064). Vérifié sur Cooked dev : « Steak, haricots à l'eau », un noyau rouge seul.

## D-164 — Une ligne par produit, en deux parties : chez toi et sur la liste (modifie D-071, handoff/docs/06) (2026-12-01)

- Contexte : cadrage de la Phase 5 (2026-12-01) : pas de photo de ticket (Thomas : « Pas de photo ») ; la phase remet `items` à plat et prend les retours d'usage de prod. Sur `dev`, un produit vit souvent sur plusieurs lignes : chez toi **et** sur la liste (le geste « racheter »), ou deux paquets chez toi (D-071). Détail dans `docs/bilans/phase-5-decision.md` (P5-1).
- Options : une ligne en deux parties indépendantes (`home`, `list`) · un seul état `buy → taken → have`, qui empêcherait de racheter ce qu'il te reste.
- Décision (Thomas) : **deux parties**. Une ligne par produit et par compte, repérée par sa `catalogKey`, vivante tant que `home` ou `list` existe :
  - à prendre puis dans le panier : `list.state` passe de `buy` à `taken` ;
  - rangé : `list` disparaît, `home` naît ou fusionne (D-165) ;
  - racheter : `list` apparaît, `home` reste ;
  - fini ou jeté : `home` disparaît et laisse une trace (D-168, D-169). Une réserve finie repart vide vers la liste (D-028).
- Conséquences : `clientId` ne repère plus qu'une écriture de la file hors ligne (D-036), qui vise un produit et dit une intention (`list`, `take`, `untake`, `unlist`, `stow`, `have`, `end`, `restore`, `setLevel`, `setPortions`) ; la dernière écriture gagne partie par partie ; une bulle a pour clé `<catalogKey>:home` ou `<catalogKey>:list` (fin de l'alias `-reN`) ; un reste garde sa ligne, `portions` et `leftoverKind` dans `home`.

## D-165 — Un deuxième paquet se fond dans la bulle et garde la date la plus proche (modifie D-071) (2026-12-01)

- Contexte : avec une ligne par produit, il faut une règle quand on rachète un produit encore là ou qu'on le redit à l'agent (P5-2).
- Options : fusion avec la date la plus proche · le paquet neuf remplace l'ancien · une liste de paquets dans la ligne.
- Décision (Thomas) : **fusion, date la plus proche**. La bulle redevient pleine et garde l'échéance la plus proche : l'orange ne se cache jamais. Quand les vieux sont finis, Thomas le dit à l'agent, qui corrige la date.
- Conséquences : `home.since` garde l'entrée du premier paquet ; les portions d'un même reste s'additionnent ; une date dite (`expiryTold`) garde la priorité tant qu'elle est la plus proche.

## D-166 — Rayon, couleur et réserve se lisent sur le produit (précise D-063, étend D-162 au magasin) (2026-12-01)

- Options : lus sur le produit seul · recopiés sur l'item (P5-3).
- Décision (Thomas) : **lus sur le produit**. La ligne ne garde que `catalogKey`.
- Conséquences : au magasin, déposer une bulle sur un autre rayon change le rayon du produit (`products.setAisle`, comme `setPlace` chez toi, D-162) ; `text` quitte les lignes de Convex : un mot inconnu est reconnu ou créé comme produit avant l'écriture (`productForText`), et seule l'écriture en attente sur le téléphone garde le texte tapé.

## D-167 — Le « pourquoi » est une source, une date et une recette ; la phrase s'écrit à l'affichage (modifie D-033) (2026-12-01)

- Contexte : D-033 écrivait une phrase une fois, dans la langue du moment. Aucune n'est écrite par le modèle : toutes viennent de `translate()`. Cadrage : un pourquoi structuré, dont la phrase suit la langue du téléphone (P5-4).
- Options (texte libre) : rien · garder en plus la phrase dite à l'agent.
- Décision (Thomas) : **rien en texte libre**. Le pourquoi est `{ source, at, recipe? }`, et le téléphone en fait la phrase dans sa langue, à son heure (`whyText`, fonction pure testée en Jest). Sources : `shopping` (coché au magasin), `told` (dit ou écrit à l'agent), `added` (goutte de suggestion ajoutée en local, D-111), `rebuy`, `recipe` (le titre est lu dans la recette, dans sa langue, D-053 ; une recette disparue donne « Pour une recette »), `cooked` (un reste), `finished` (une réserve repartie vers la liste).
- Conséquences : `estimated`, `habit` et `photo` disparaissent ; chaque partie a son pourquoi (`home.why` : comment il est arrivé ; `list.why` : pourquoi il est sur la liste) ; D-041 tient, aucune mention « estimé ».

## D-168 — L'historique : une table à part, une trace par séjour chez toi (2026-12-01)

- Contexte : sur `dev`, 67 lignes sur 120 sont enlevées et aucune purge n'existe ; `items.list`, `itemsOf` et `dropEphemeral` lisent 500 lignes **puis** filtrent, si bien que l'historique finirait par cacher du stock vivant (P5-5).
- Options : table à part · ligne archivée dans `items`.
- Décision (Thomas) : **table à part, `itemHistory`**. Quand `home` disparaît, une trace naît : produit, entrée (`since`), sortie (`endedAt`), comment il est sorti (D-169), pourquoi il était arrivé, ce qu'il en restait. `items` ne garde que le vivant ; `removedAt` disparaît.
- Conséquences : l'ombre de 5 s remet la ligne exactement comme avant le geste et retire la trace de cette sortie ; la goutte de retour (D-082) défait aussi les traces (`agentActions.changes.table` gagne `itemHistory` et `cooks`) ; rien ne lit `itemHistory` pour l'instant, ni l'app ni l'agent : la mémoire des goûts reste reportée, avec son interview.

## D-169 — Comment un produit sort : fini, cuisiné, jeté ; la liste ne laisse pas de trace (2026-12-01)

- Décision (Thomas, sur recommandation, P5-6) : `ending` vaut `finished` (fini, dit à l'agent, reste mangé), `cooked` (consommé par une cuisine jusqu'à zéro, D-125) ou `thrown` (jeté chez toi, l'ombre passée). **Seule la vie chez toi laisse une trace** : enlever un produit de la liste sans l'acheter n'en laisse pas.
- Conséquences : une réserve baissée sans être finie ne laisse pas de trace ; deux paquets fusionnés font une seule trace.

## D-170 — Une trace par cuisine terminée : la table `cooks` (2026-12-01)

- Contexte : une cuisine terminée ne note que `recipes.lastCookedAt`, et un assemblage, sans document (D-140), ne garde rien (P5-7).
- Options : une table `cooks` · s'en tenir à l'historique des produits.
- Décision (Thomas) : **une table `cooks`** : une ligne par cuisine terminée (écran de fin, D-133), avec le plat (clé de recette ou `assembly:<base>+…`), la date, les repas cuisinés et les portions gardées en restes. Elle est écrite dans la même mutation que le stock et défaite par la goutte de retour.
- Conséquences : `lastCookedAt` reste (le deck le lit) ; rien ne lit `cooks` pour l'instant ; manger un reste n'est pas une cuisine.

## D-171 — Les produits des restes restent au catalogue (2026-12-01)

- Options : gardés · supprimés quand le reste sort (P5-8).
- Décision (Thomas) : **gardés**. Ils sont déjà écartés des suggestions, l'historique y renvoie par sa clé, et le même plat recuisiné retrouve son produit. Seules les idées éphémères autour d'un reste s'effacent (D-136).
- Conséquence : `products` et `recipes` ne changent pas de forme ; seul `products.setAisle` s'ajoute (D-166).

## D-172 — Phase 5 sans maquette (2026-12-01)

- Décision (Thomas, P5-9) : **pas de maquette**. Ce qui se voit : une seule bulle par produit chez toi, une bulle rachetée qui reste chez toi en plus de celle du magasin (comme aujourd'hui), le pourquoi qui suit la langue du téléphone. Les gestes, les bulles et les phrases ne changent pas ; la vérification se fait sur le Pixel avec la checklist de la phase.

## D-173 — La réalisation de la Phase 5 commence après la clôture de la Phase 4 ; le stock de prod est ressaisi (2026-12-01)

- Contexte : le schéma neuf refuse les items de l'ancienne forme au déploiement. Dès qu'il est sur `main`, tout build `preview`, même un correctif de la Phase 4, le déploierait sur prod, qui le refuserait. Au cadrage, Thomas a choisi « Je ressaisis » plutôt qu'une migration.
- Décision (Thomas) : **la réalisation de la Phase 5 attend la clôture de la Phase 4**. Le passage sur prod suit l'ordre du bilan (`docs/bilans/phase-5-decision.md`, « Passage sur prod ») : réalisation vérifiée sur `dev` et le Pixel, sauvegarde de prod, Thomas arrête d'utiliser Cooked, puis vidage de `items` et `agentActions` de prod (commande lancée par Thomas), build `preview` avec son oui, installation (clés MMKV versionnées), et Thomas ressaisit son stock. Le compte, `products`, `recipes` et `agentCalls` restent.

## D-174 — Un reste prêt passe avant le cru dans un assemblage, et prend la place de son rôle (modifie D-137, D-141, D-156) (2026-12-02)

- Contexte : retour d'usage de prod du 2026-12-02. Thomas avait des courgettes cuisinées la veille (« environ 3 parts ») ; le plat proposé à midi était « steak (à finir vendredi) et pâtes ». Ses mots : « Le steak, je vais le manger avec mes courgettes puisque j'ai des courgettes préparées au frais. C'est juste logique. » Cause : `defaultAssembly` prend toujours le féculent le plus faisable et n'ajoute un légume que s'il est à finir (2 jours ou moins). Détail dans `docs/bilans/phase-5-decision.md` (P5-10).
- Options : steak, pâtes et courgettes (le reste s'ajoute) · steak et courgettes (le reste remplace le féculent par défaut).
- Décision (Thomas) : **« Steak et courgettes »**. Un reste chez toi qui a un rôle entre toujours dans l'assemblage par défaut d'une base, avant tout produit cru, même s'il n'est pas à finir. Il remplace le féculent par défaut : s'il est féculent, c'est lui ; s'il est légume, il n'y a pas de féculent par défaut. Maintenir le noyau en ajoute un (D-147).
- Conséquences : les consignes de l'action `leftover` (D-161) et de la fin de cuisine classent un produit cuisiné seul en `ingredient` avec son rôle, jamais en `dish` sans rôle. Correctif fait par la session de la Phase 4 avant sa clôture (Thomas), avec un test Jest « steak et courgettes ».

## D-175 — Des durées de conservation réalistes pour tout le catalogue (précise D-031, D-089) (2026-12-02)

- Contexte : retour d'usage du 2026-12-02 (« il va toujours le considérer plus court que ce que ça l'est vraiment […] très prudent […] ça donne lieu à des plats qui sont pas logiques »). Le catalogue n'a presque aucun `shelfLifeDays`, donc les durées par rayon s'appliquent : fruits et légumes 6 j, crèmerie 7 j, boucherie 3 j, restes 3 j (P5-11).
- Options : une durée pour chaque produit du catalogue, relue par Thomas · seulement la consigne du modèle et les durées par rayon.
- Décision (Thomas) : **le catalogue complet**. Chaque produit alimentaire reçoit une durée réaliste, fermé, à son endroit. L'agent propose la liste, Thomas la relit, puis elle s'écrit sur `dev`, et sur prod avec son oui, par une commande qu'il lance (D-160). `SHELF_LIFE_DAYS`, qui ne sert plus qu'aux mots nouveaux, est relevé. La consigne `shelfLifeDays` devient « réaliste, pas prudent » : la durée typique sur l'emballage, et 3 à 5 jours pour un reste selon le plat.
- Conséquences : correctif fait par la session de la Phase 4 avant sa clôture. Reste à trancher avec Thomas pendant cette réalisation : les items déjà chez toi sont-ils redatés quand la durée de leur produit change (`reexpire`, D-097) ?

## D-176 — Un calendrier implicite de deux repas par jour, recalculé (ajouté à la Phase 5) (2026-12-02)

- Contexte : un reste de 3 parts qui tient 4 jours est jugé comme un seul produit à 4 jours : personne ne compte qu'il faut en manger une part dès maintenant. Thomas : « l'agent devrait [avoir] maintenant une sorte de calendrier implicite, 2 repas par jour, pour pouvoir s'organiser, planifier, voir venir » (P5-12).
- Décisions (Thomas) :
  - **visible aussi**, sous la forme de D-177 ;
  - les repas pris dehors : « Je le dis à l'agent ou bien il déduit si un créneau passe et que j'ai rien dit » ;
  - **le plan est recalculé**, à chaque ouverture et hors ligne, depuis le stock et les absences ; l'agent ne l'écrit pas ;
  - « On remplit librement pour l'instant » : un même reste peut revenir midi et soir, et la variété reste reportée.
- Conséquences : la seule donnée écrite est la table `mealSkips` (`day`, `meal` : `lunch` ou `dinner`), remplie par l'action `skipMeal` de l'agent et défaite par la goutte de retour. Un créneau passé sans cuisine, sans reste mangé et sans produit fini compte comme pris dehors ; la déduction se relit dans `cooks` et `itemHistory`, sans rien écrire. `planMeals` est une fonction pure testée en Jest, lue par le plat, l'urgence des bulles et le contexte de l'agent. L'urgence d'un reste se compte en parts et en créneaux : « à finir » dès qu'il n'y a plus de marge. Le calendrier se réalise après le schéma (D-164 à D-171), sur lequel il s'appuie.

## D-177 — Le calendrier se voit au scrub de l'heure, jusqu'à 7 jours tant que ça presse (étend D-058, précise D-172) (2026-12-02)

- Options : scrub de l'heure au-delà de minuit, satellites datés, phrase au bandeau ; horizon de 3 j, de 7 j, ou tant que ça presse ; créneau libre vide ou plat du moment ; maquette ou non (P5-13).
- Décision (Thomas) :
  - **le scrub de l'heure va au-delà de minuit** : glisser jusqu'à demain soir montre le plat prévu à ce créneau, avec la lumière de l'heure. Aucun nouveau geste ;
  - **horizon : tant que ça presse, 7 jours au plus** ;
  - **un créneau libre montre le plat du moment**, choisi par le classement habituel (D-048) : le calendrier ne fixe que ce qui doit être mangé à temps ;
  - **une session de maquettes**, avec un seul agent de maquette, après la réalisation du schéma et avant celle du calendrier ; Thomas choisit sur la maquette.
- Conséquences : D-172 (pas de maquette) ne vaut que pour le schéma. Le scrub garde son retour à l'heure réelle et son équivalent accessible (D-058). La dette « jour du scrub qui ne change pas après minuit » se solde avec cette étape.

## D-178 — Les items chez toi sont redatés quand la durée de leur produit change (précise D-175, D-097) (2026-12-03)

- Contexte : point ouvert de D-175, écrire les durées du catalogue change-t-il la date des items déjà rangés ?
- Décision (Thomas) : **« Oui, redate-les »**. Leur échéance est recalculée depuis leur rangement (`reexpire`, D-097) ; une date dite (`expiryTold`) garde la priorité.
- Conséquences : mutation interne `products:setShelfLives` (les durées relues, et `datedWith`, les durées par rayon avec lesquelles le stock a été daté : celles d'avant D-175 pour un stock rangé avant). Sur prod, elle n'existe qu'une fois Convex prod déployé ; Thomas la lance lui-même (D-160).

## D-179 — Ouvert ou fermé : une durée une fois ouvert sur le produit, une date d'ouverture sur la ligne (précise D-097, D-175 ; ajoute au schéma de la Phase 5) (2026-12-10)

- Contexte : en relisant la liste des durées (D-175), Thomas a dit : « il manque peut-être la notion d'ouvert/fermé ; du lait au placard, fermé, se conserve des mois ; du lait ouvert au frigo, 10 jours ». Les durées de D-175 valent pour un produit fermé, à son endroit. Aujourd'hui, l'ouverture ne passe que par la voix : `setExpiry` pose une date estimée par le modèle. Détail dans `docs/bilans/phase-5-decision.md` (P5-14).
- Options : une durée ouvert sur le produit et une date d'ouverture sur la ligne, l'échéance calculée par l'app · l'agent estime comme aujourd'hui ; voix seulement · voix et un geste ; une cuisine qui baisse un produit l'ouvre d'elle-même · seulement si c'est dit ; la bulle suit l'endroit ouvert · elle reste.
- Décision (Thomas, sur recommandation) :
  - **modèle** : le produit gagne `openedShelfLifeDays` (absent quand ouvrir ne change rien) et `openedPlace` (lait UHT : placard → frigo). `items.home` gagne `openedAt`. L'échéance devient min(échéance, ouverture + durée ouvert), calculée par l'app ; une date dite (`expiryTold`) garde la priorité ;
  - **à la voix seulement**, sans nouveau geste : action `opened` de l'agent (`openedOn` facultatif : « depuis hier »), annulable par la goutte de retour ;
  - **ouverture implicite** : un niveau ou une taille baissés sans finir (fin de cuisine ou agent, `setLevel`) ouvrent le produit s'il a une durée ouvert ;
  - **la bulle suit** : une ligne ouverte vit à `openedPlace ?? place`, et le bandeau le dit (« Lait → frigo. »). Le produit garde son endroit fermé ; déposer la bulle sur un autre tas change `place` ou `openedPlace` selon que la ligne est ouverte (D-162).
- Conséquences : la fusion d'un deuxième paquet (D-165) garde l'ouverture ; un reste n'a pas d'ouverture ; le pourquoi (D-167) ne change pas ; la trace d'historique (D-168) garde `openedAt`. Les durées ouvert s'ajoutent en colonnes à `docs/bilans/durees-catalogue.md`, Thomas les relit, puis elles s'écrivent comme D-175 et D-178 : sur `dev`, puis sur prod par une commande qu'il lance. Réalisé dans l'étape « schéma » de la Phase 5, avec des tests Jest de l'échéance d'une ligne ouverte et de l'ouverture implicite.

## D-180 — Un geste du système ne réveille plus l'agent (précise D-087, D-095, D-115) (2026-12-10)

- Contexte : retour d'usage de Thomas, « l'agent vocal s'active tout le temps quand on utilise les gestes de navigation de smartphone […] retour à l'accueil, multitâche […] c'est très chiant ». C'est surtout l'écoute qui part. Causes : la zone de l'agent (`AgentLayer.tsx`, `bottom: 0`) descend dans la barre des gestes d'Android, et l'écoute part dès l'appui (D-115). Quand le système reprend le geste, `onTouchesCancelled` est traité comme un doigt levé. Détail dans `docs/bilans/phase-5-decision.md` (P5-15).
- Décision (Thomas) : **les deux corrections, tout de suite**, par la session de la Phase 4 :
  1. la zone de l'agent s'arrête au-dessus de l'encart des gestes système que donne Android, et garde ses 48 dp ;
  2. un toucher repris par le système s'efface sans bruit, par un nouvel événement `cancel` de `voiceStep` : ni écriture, ni envoi, ni vibration. L'écoute déjà partie est jetée.
- Conséquences : passer en arrière-plan pendant une écoute la jette aussi, sans rien envoyer. Tests Jest de `voiceStep` : un appui puis `cancel`, ou les mains libres puis `cancel`, n'ouvrent rien et n'envoient rien. Essai sur le Pixel : vingt retours à l'accueil et dix multitâches, depuis le plat, chez toi et le magasin, sans que l'agent s'active. Maintenir et toucher l'agent marchent comme avant.
- Réalisé (session de la Phase 4, 2026-12-10, `79983ef` et `623ebf5`) : une deuxième cause s'y ajoutait, les toiles du plat et de chez toi / du magasin lisaient un retour à l'accueil commencé dans la barre comme un toucher sur l'agent. Une touche qui commence dans la barre des gestes est maintenant ignorée par la matière (la cuisine l'excluait déjà). Vérifié sur le Pixel (Cooked dev), 388 tests ; en prod au prochain build EAS `preview`.

## D-181 — Les correctifs de la Phase 4 partent en prod tout de suite, avant le schéma (2026-12-10)

- Contexte : mini-interview de la réalisation de la Phase 5. Les correctifs faits depuis le 1er décembre (D-163, D-174, D-175, D-178, D-180) ne sont pas en prod, et il reste environ 8 builds EAS gratuits ce mois-ci.
- Options : un build `preview` tout de suite · le grouper avec le passage du schéma, quelques jours plus tard.
- Décision (Thomas) : **build tout de suite**, depuis `f454976` (la Phase 4 close, plus cette décision), avant toute écriture du schéma neuf sur `main`. Thomas lance ensuite lui-même `products:setShelfLives` sur prod (D-178). Un deuxième build partira avec le schéma.
- Conséquences : les noms des préparations (D-163) étaient déjà bons en prod (lu le 2026-12-10, sans rien écrire) : aucune commande à lancer pour eux.

## D-182 — Toucher une bulle ouverte : l'ouverture remplace le pourquoi (précise D-179, D-167) (2026-12-10)

- Options : l'ouverture remplace le pourquoi · le pourquoi puis l'ouverture · rien de plus.
- Décision (Thomas) : **l'ouverture remplace le pourquoi** : « Lait · à finir jeudi. Ouvert le 09/12. » Elle explique mieux la date qu'un « Coché au magasin ».
- Conséquences : seule la phrase du toucher change ; `home.why` garde le pourquoi d'arrivée, et la trace d'historique aussi (D-168).

## D-183 — Une réserve ouverte se montre comme un frais (précise D-179, D-182, D-028) (2026-12-10)

- Contexte : réalisation de la Phase 5. Le lait et le lait d'avoine sont des réserves : leur bulle montre un niveau, jamais une date ni l'orange « à finir vite ». La phrase de D-182 (« Lait · à finir jeudi. Ouvert le 09/12. ») ne pouvait donc pas apparaître pour le produit qui l'a inspirée. Les durées une fois ouvert de `docs/bilans/durees-catalogue.md` attendaient aussi la relecture de Thomas.
- Options : ouverte, la réserve montre sa date comme un frais · elle garde toujours son niveau.
- Décision (Thomas, sur recommandation) : **une réserve ouverte montre sa date comme un produit frais**, et passe à l'orange quand elle approche (bulle, bandeau, plat). Fermée, elle reste un niveau. Finie, elle repart quand même vers la liste (D-028). Les **20 durées une fois ouvert sont acceptées telles quelles**, lait au placard fermé compris.
- Conséquences : c'est la vue (`itemsOf`) qui montre la réserve ouverte comme un frais ; le produit garde `isReserve`. Finir une réserve ouverte fait disparaître sa bulle, puis son verre vide naît de l'agent pour la liste. Les durées sont posées sur `dev` ; Thomas lance la commande `products:setOpened` sur la prod après l'installation de la Phase 5.

## D-184 — Le passage de la prod se fait en fin de phase, avec le calendrier (précise D-173, D-181) (2026-12-11)

- Contexte : le schéma neuf est sur `main` et vérifié sur `dev` et sur le Pixel (checklist passée le 2026-12-10 et le 2026-12-11). La prod garde l'ancienne forme tant qu'aucun build `preview` ne part, et Thomas continue d'y utiliser Cooked.
- Options : passer la prod tout de suite (sauvegarde, vidage, build, ressaisie), puis un autre build pour le calendrier · un seul passage en fin de phase.
- Décision (Thomas) : **en fin de phase**, avec le calendrier, en un seul build `preview` et une seule ressaisie.
- Conséquences : aucun build `preview` avant ce passage, puisqu'il déploierait le schéma neuf sur une prod qui le refuse. Le passage suit l'ordre de D-173 ; les commandes `products:setOpened` et la durée du lait fermé (90 j) partent juste après l'installation, avant toute ressaisie.

## D-185 — L'agent n'écrit plus dans le cache de Gemini (2026-12-18)

- Contexte : relecture du coût des appels de la Phase 5. `cachedTokens` vaut 0 sur les 248 appels. Mesuré sur `dev` : notre lecture du champ est juste, et deux requêtes identiques lisent bien le cache (10 900 jetons sur 12 960), mais le même état avec des phrases différentes n'en lit rien, même avec la phrase dans un bloc à part. En usage réel, chaque appel est unique : le cache implicite ne sert jamais, et Gemini 4 n'offre pas de cache explicite. À partir du 12 janvier 2027, Google facture chaque écriture dans le cache 1,25 fois le prix d'entrée (aistudio.google.com/docs/caching).
- Options : couper les écritures (`cache_control: { mode: "off" }`) · laisser le cache tel quel.
- Décision (Thomas, sur recommandation) : **couper les écritures**, sur chaque appel (`convex/agent/gemini.ts`). Les lectures restent permises.
- Conséquences : vérifié par un appel réel sur `dev` le 2026-12-18 (réponse normale). L'option part en prod avec le build de fin de Phase 5 ; si ce build part après le 12 janvier, les appels de prod paient le surcoût d'ici là. Si Google rend le cache utile pour des préfixes partagés, la mesure est à refaire.
