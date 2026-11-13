# Bilan de la session de réalisation : Phase 1 (frigo et magasin)

Sessions du 2026-11-05 et du 2026-11-06 avec Thomas, sur le plan de `docs/bilans/phase-1-decision.md` (10 étapes).
Ce bilan ne modifie ni `docs/decisions.md` ni `docs/roadmap.md` : l'orchestrateur les met à jour à partir d'ici.

## Ce qui est livré

| #   | Étape                                           | Commits                                       | Vérification                                                                                                                                                 |
| --- | ----------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Test TalkBack de l'écran-banc                   | `ca6120d`                                     | Test sur le Pixel reporté par Thomas ; manques relevés dans le code (`docs/bench/phase-1-talkback.md`).                                                      |
| 2   | Grammaire « vers toi » (D-026 à D-029)          | `d979f2b`, puis `abfc3cb` (retours de Thomas) | Jest du champ ; gestes en adb puis au doigt par Thomas ; 63,6 img/s en gestes répétés, comme la Phase 0.                                                     |
| 3   | Convex : projet, schéma `items`, auth           | `05ec6b4`                                     | Lint (app et convex) et CI `quality` verts ; schéma déployé sur `dev` et `prod`.                                                                             |
| 4   | Connexion au souffle (D-035)                    | `a1c28fc`                                     | Sur le Pixel (`dev`) : première connexion, relance sans redemande, mauvais mot de passe dit dans le bandeau ; deuxième inscription refusée (`signUpClosed`). |
| 5   | Catalogue bilingue et correspondance (D-032)    | `7506197`                                     | Jest : « kle » → Mouchoirs / Tissues, « tis » → Tissues, accents et casse, inconnu → épicerie, doublons, catalogue complet.                                  |
| 6   | Démo et champ branché sur Convex (D-033, D-034) | `50cb404`                                     | Sur le Pixel (`dev`) : démo affichée ; chaque geste survit à une relance (adb puis Thomas au doigt).                                                         |
| 7   | Souffle en mode texte                           | `3e2168d`, `5c54898` (voile)                  | Jest ; au doigt par Thomas : gouttes, ajout, mot inconnu, doublon.                                                                                           |
| 8   | Bandeaux du frigo et du magasin                 | `57160f7`                                     | Jest fr et en ; captures du Pixel comparées aux maquettes 10 et 14.                                                                                          |
| 9   | Hors ligne (D-005, D-036)                       | `cfec9ed`                                     | Jest de la file ; sur le Pixel en mode avion : relance hors ligne sans mot de passe, ajout et gestes synchronisés une seule fois au retour du réseau.        |
| 10  | Corrections TalkBack, prod, fin de phase        | `dcfbc27`, `331a1de`, ce bilan                | Voir la checklist ci-dessous.                                                                                                                                |

Tests : 98 Jest verts (11 suites). CI `quality` verte à chaque push.

### Sur le Pixel 11 Pro, en fin de phase

- **Cooked** (`fr.thomasgendron.cooked`, schéma `cooked://`) : build EAS `preview`, branchée sur `prod`. Thomas y a créé son compte et fait ses premières « fausses courses » (2 produits au frigo, 2 sur la liste).
- **Cooked dev** (`fr.thomasgendron.cooked.dev`, schéma `cookeddev://`) : build EAS `development`, branchée sur `dev` (démo de 40 bulles). Elle a besoin de Metro.
- Les deux apps coexistent (choix de Thomas). `app.config.ts` choisit l'identifiant selon `APP_VARIANT`.
- Les deux builds EAS datent de `dcfbc27` : elles n'ont pas les en-têtes TalkBack par tas (ajoutés après, dans le dernier commit de la phase). Le prochain build EAS les apportera.

## Critères des étapes

Tous tenus, sauf :

- **Étape 1** : le rapport existe, mais il ne repose que sur la lecture du code (test reporté).
- **Étape 8** : capture de la maquette 11 (frigo à midi, thème lait) non faite, le Pixel s'étant verrouillé ; le thème lait a été vérifié en Phase 0 et le texte du bandeau est le même.
- **Étape 10** : test TalkBack à l'oreille abandonné (voir la checklist).

## Checklist manuelle de fin de phase

Légende : ✅ vérifié sur le Pixel ; ⚠️ vérifié autrement (Jest, adb, lecture du code) ; ❌ non vérifié.

**Gestes au frigo**
- ✅ Toucher une bulle : le bandeau dit d'où le copilote le sait.
- ✅ Maintenir une bulle (anneau) : à racheter, un verre vide part vers le magasin ; maintenir puis glisser : le maintien gagne.
- ✅ Amener une bulle vers le souffle (dépôt, puis lancer) : finie ; l'ombre l'annule dans les 5 s. ⚠️ « Plus après 5 s » : Jest.
- ✅ Lancer une bulle sur le côté : finie, même ombre.
- ✅ Finir une réserve (lait, riz) : elle repart vide vers le magasin ; l'ombre la remet au frigo.
- ✅ Déposer une bulle sur un autre tas : elle change de rayon.

**Gestes au magasin**
- ✅ Toucher : dans le panier (le liquide monte) ; toucher encore : ressortie.
- ✅ Amener vers le souffle depuis « à prendre » et depuis « dans le panier » : rangée au frigo avec une date ; le non-alimentaire disparaît.
- ✅ Lancer sur le côté : retirée de la liste ; l'ombre l'annule.
- ✅ Maintenir : pourquoi elle est sur la liste.
- ✅ Revenir au frigo en plein magasin : rien ne se range ; les bulles du panier attendent.
- ✅ Bandeau : « N à prendre », avec le panier compté. ⚠️ Panier complet : Jest.

**Navigation**
- ✅ Glisser à gauche et à droite dans le vide : frigo ↔ magasin.
- ✅ Glisser vers le bas dans le vide : retour au plat ; le retour système Android fait pareil.
- ✅ Un lancer vers le bas ne déclenche jamais le geste « accueil » d'Android.

**Souffle**
- ⚠️ « kle » propose Mouchoirs (Tissues en anglais) ; Entrée l'ajoute dans Maison & hygiène : Jest. Sur le Pixel, la démo a déjà les mouchoirs sur la liste, donc « kle » montre « Tissues ✓ » et dit « déjà sur ta liste ».
- ✅ Mot inconnu → épicerie, avec le message ; doublon → « déjà sur ta liste ».

**Connexion et données**
- ✅ Première connexion au souffle en saisie masquée ; relance sans redemander ; mauvais mot de passe dit avec chaleur (sur `dev`, puis première connexion sur `prod`).
- ✅ `dev` montre la démo, `prod` est vide.

**Hors ligne**
- ✅ Mode avion : l'app démarre, le frigo et la liste sont là.
- ✅ Parcours complet au magasin en mode avion (panier, vers toi, retrait, ajout au souffle), app tuée et relancée.
- ✅ Retour du réseau : tout est synchronisé, sans doublon.

**TalkBack**
- ❌ Chaque bulle se lit et propose ses actions nommées.
- ❌ Changer de page, revenir, annuler par l'ombre, sans geste.
- ❌ Zones de 48 dp ; connexion faisable avec TalkBack.

TalkBack a été activé sur le Pixel : la couche d'accessibilité des bulles se monte, mais l'arbre lu par `uiautomator` ne la montre pas. Thomas, voyant, a essayé brièvement : TalkBack passe bien de bulle en bulle, dans l'ordre de l'écran. Les en-têtes de tas ajoutés ensuite sont lus, mais l'ordre reste celui de l'écran (voir la dette 1). Il ne testera pas plus loin : l'accessibilité n'est pas prioritaire tant que l'app est en développement pour lui. Dans le code : chaque geste a son action nommée (`A11yAction` : toucher, maintenir, fini, vers toi, ranger en…), l'ombre a son élément « Annuler », les points du plat et du frigo sont de vrais boutons (`onPress`), les zones font au moins 48 dp.

**Sobriété**
- ✅ Aucune régression de fps ni de chauffe sur l'écran-banc (10 min, `pnpm bench:heat`) : voir les mesures.
- ✅ Champ figé téléphone posé (0 image affichée au repos, mesuré en adb), matière qui réagit téléphone en mouvement.

**Langues** : interface vue en anglais sur le Pixel (langue du téléphone) ; le français est vérifié par Jest (textes du bandeau, de la connexion, des messages, mêmes clés dans les deux langues).

## Mesures de chauffe

Écran-banc de « Cooked dev » (démo de 40 bulles sur `dev`), release locale, `loops=motion`, 10 min, 36 cycles de gestes, téléphone débranché et posé. Relevé : `docs/bench/heat-2026-11-06_1006.md`.

|                                          | Phase 0 (référence, `heat-2026-11-05_1013`) | Phase 1                          |
| ---------------------------------------- | ------------------------------------------- | -------------------------------- |
| Température batterie                     | 29,9 → 30,3 °C (+0,4)                       | **31,9 → 31,2 °C (−0,7)**        |
| État thermique                           | 0 → 0                                       | 0 → 0                            |
| Couche Skia                              | 105 img/s, 0 perdue, 8 / 8 / 8 ms           | 82 img/s, 0 perdue, 8 / 8 / 8 ms |
| Interface React Native, images saccadées | 0,20 %                                      | 0,45 %                           |

Pas de régression : le téléphone a même un peu refroidi (départ légèrement plus chaud), 120 Hz tenus sans image perdue. La moyenne d'images plus basse vient d'un champ qui se met plus souvent en pause entre deux gestes. Au repos, téléphone posé : 0 image affichée.

## Écarts aux décisions

- **« Estimé » (D-031 et `CLAUDE.md`)** : à la demande de Thomas, l'app ne dit « estimé » nulle part sur les dates (« je le sais que c'est estimé »). Les sources restent dites (« coché au magasin le 06/11 », « tu me l'as dit »).
- **Erreurs de connexion (D-035)** : en prod, Convex masque la raison d'un refus de Convex Auth. Une requête publique `users.hasAccount` choisit entre inscription et connexion, et tout refus se dit « ce n'est pas le bon mot de passe » (y compris « trop d'essais »).
- **Catalogue (D-032)** : les réserves du catalogue (lait, pâtes, riz, nouilles, soja, lentilles, farine, sucre, café, miel) sont un choix de l'agent. L'huile d'olive de la démo n'est pas au catalogue : elle est gardée en texte.
- **Démo (D-034)** : ce sont les 40 bulles de l'écran-banc (le seed et ses compléments de la Phase 0), pour garder les mesures de chauffe comparables. `pnpm demo:reset` la rejoue sur `dev`.
- **Date courte** : jour/mois dans les deux langues (« 06/11 »), comme le seed.
- **Ajouts de l'agent, non demandés mais dans l'esprit** : le souffle rebondit et vibre en recevant une bulle (retour de Thomas), un lancer rapide qui finit au-dessus d'un tas reste un lancer, le voile sombre pendant la saisie (retour de Thomas, maquette 08).

## Dette

1. **TalkBack** : vérifié seulement en partie (voir la checklist). Souhait de Thomas, basse priorité : parcourir **tas par tas**, dans l'ordre des rayons. Essayé en fin de phase : chaque tas est un groupe qui couvre ses bulles, avec un en-tête « Boucherie, 3 » (`accessibilityRole="header"`). Les en-têtes sont lus, mais TalkBack garde l'ordre de l'écran (de haut en bas) au lieu de lire un tas avant le suivant. Thomas a choisi d'abandonner. Piste : `accessibilityViewIsModal`, ou un ordre explicite (traversée avant/après) ; ou un test automatique de la couche (rendu Jest, ou Maestro, reporté par D-013), seule vérification possible sans Thomas.
2. **Une erreur serveur fait planter l'app** : une requête Convex qui échoue (fonction absente, par exemple) remonte au rendu et ferme l'app. C'est arrivé avec la première build `prod`, déployée avant `users.hasAccount`. Il manque une limite d'erreur (error boundary) et un repli.
3. **Déployer `prod` à chaque changement de `convex/`** : rien ne l'automatise. À intégrer à la fin de chaque étape qui touche Convex, ou à la CI.
4. **Consignes de gestes apprises** : la règle de `CLAUDE.md` (elles disparaissent après trois usages) n'est pas construite. Sur la démo, le tas Maison & hygiène recouvre la consigne du magasin. Le souffle du champ n'affiche pas « touche pour écrire » (maquette).
5. **L'écran-banc est devenu le frigo** : le code vit encore dans `src/features/bench/` (`BenchScreen.tsx`, `benchMessages.ts`) et la route est `/bench`. Un renommage en `fridge` est à faire.
6. **Le champ est construit une fois** : un item ajouté ailleurs (autre appareil) pendant que l'écran est ouvert n'apparaît qu'à la réouverture. Sans importance avec un seul téléphone.
7. **`prod` en région par défaut** : son URL ne porte pas de région (probablement US) alors que `dev` est en Irlande. À vérifier sur le tableau de bord Convex ; on peut le recréer en Irlande tant qu'il reste peu de données.

## Nouvelles décisions globales à consigner

- **Identifiant du compte** (D-035, D-038) : `thomas`. **Plusieurs comptes plus tard** : fonctionnalité à reporter (docs/09).
- **« Estimé » nulle part** : à reporter dans `CLAUDE.md` (règle « Ne jamais présenter une estimation comme une certitude ») et dans D-031.
- **Deux apps côte à côte** : « Cooked » sur `prod` (`fr.thomasgendron.cooked`) et « Cooked dev » sur `dev` (`fr.thomasgendron.cooked.dev`, schéma `cookeddev`). L'identité de `CLAUDE.md` ne cite que la première.
- **Retours haptiques généreux** sur chaque geste (préférence de Thomas).
- **TalkBack** : Thomas ne testera pas TalkBack lui-même. À trancher : test automatique, ou exigence allégée.
- **Nom de « vers toi » dans le code** : `toYou` (événements `bought` et `emptied`, actions `toYou` et `recat:<rayon>`) ; à reporter dans `docs/glossary.md` à la place de `toBreath`.
- La CLI Convex avait ajouté un bloc à `CLAUDE.md` : retiré (comme geodoku), le pointeur vers `convex/_generated/ai/guidelines.md` reste dans `AGENTS.md`.

## Retours de Thomas après usage (2026-11-06 et 2026-11-13)

- **Gouttes du souffle à la couleur du produit** (`cc5123a`) : liquide de la bulle (blanc, couleur, ombre), texte clair sur un produit sombre. Le dégradé crème de la maquette est retiré des jetons.
- **Langue de l'app dans les réglages Android** (`cc5123a`) : français et anglais déclarés (`expo-localization`, `supportedLocales`), Cooked apparaît dans Réglages > Applis > Langue. Vérifié par Thomas.
- **Gluant entre les bulles** : traité dans sa propre session (`98725e0`, `f23a676`, bilan dédié) ; gardé, gel au repos levé, +5,0 °C accepté par Thomas.
- Les deux apps du Pixel ont été réinstallées depuis EAS au commit `f23a676` (Cooked mise à jour sur place ; Cooked dev réinstallée, la session du gluant ayant laissé une release locale signée autrement).

## Savoir-faire pour la suite

- **Builds de travail** : release locale (`APP_VARIANT=development pnpm expo prebuild --platform android`, puis `./gradlew assembleRelease`) installée en adb, sans Metro. Une release locale et une build EAS ont des signatures différentes : passer de l'une à l'autre demande de désinstaller (la session et le cache du téléphone partent).
- **Mesures de chauffe** : sur une release de « Cooked dev » (le build EAS `development` compile le natif en debug). `pnpm bench:heat` vise `cookeddev://` par défaut.
- **adb** : si `adb connect` répond « No route to host » alors que `nc -z` passe, redémarrer le serveur adb depuis le shell (`adb kill-server`). Le mode avion change le port du débogage sans fil.
- **Démo** : `pnpm demo:reset`, puis rouvrir le frigo de Cooked dev.
