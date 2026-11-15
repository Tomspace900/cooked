# Bilan de la session de réalisation : Phase 2 (plat du moment)

Sessions du 2026-11-13 au 2026-11-15 avec Thomas, sur le plan de `docs/bilans/phase-2-decision.md` (9 étapes), plus l'étape 5b ajoutée par D-066 et la décision D-067 reçue en cours de route.
Ce bilan ne modifie ni `docs/decisions.md` ni `docs/roadmap.md` : l'orchestrateur les met à jour à partir d'ici.

## Ce qui est livré

| #   | Étape                                                   | Commits              | Vérification                                                                                                                                                                                                   |
| --- | ------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Limite d'erreur et repli                                | `87a6bd8`            | Jest du message fr et en ; Pixel : `cookeddev://fridge?fault=query` (fonction absente) ne ferme pas l'app, le bandeau le dit, le frigo reste ; `fault=render` montre l'écran de repli, toucher reprend.        |
| 2   | Écran-banc renommé frigo                                | `d081a10`            | Lint, Jest, design system ; plus de `bench` dans `src/` ; Pixel : point du plat → frigo, `cookeddev://fridge?hour=…`.                                                                                          |
| 3   | Déployer `prod` au build `preview` (D-060)              | `da2f78c`            | Essai à blanc local (sans clé, hors `preview`, mauvaise clé) ; journal EAS du premier `preview` : `convex deploy` vers `uncommon-spaniel-126` avant Gradle, clé masquée.                                       |
| 4   | Table `recipes`, format, démo, import, cache            | `d3c0c6c`, `4ef1166` | Jest ; import `dev` (14 ajoutées puis remplacées) ; Pixel : 14 recettes dans la langue de l'app, cache lu en mode avion après relance (Thomas) ; `prod` mis à jour, `recipes` vide.                            |
| 5   | Logique du plat                                         | `b7e447f`            | Jest : orange d'abord, moins de manquants, 3 manquants hors deck, mieux classé seul, base vide, poussés, nouvelle fournée, humeur absente, actions, fr et en.                                                  |
| 5b  | Table `products`, ingrédients structurés (D-063, D-064) | `71d3904`            | Jest (validation, mise à l'échelle 1/2/4 repas, placards jamais manquants) ; import `dev` avec produits ; Pixel : « kombucha » tapé au souffle devient un produit Convex et l'item y est relié.                |
| 6   | Écran du plat                                           | `085038a`, `c51fd84` | Pixel (adb) : toucher, maintenir, pousser, satellite, humeurs (toucher et glisser), goutte pâle ajoutée puis retirée, souffle, poussé gardé après relance ; captures 19h45, 12h30, 8h, 23h ; ajout hors ligne. |
| 7   | Point du frigo et portail                               | `6069177`            | Jest du point ; Pixel : tiré court → revient, tiré loin → portail → frigo (capture 09) ; aller-retour plat ↔ frigo ↔ magasin ↔ plat ; 120 img/s sans image perdue en gestes répétés.                           |
| 8   | Scrub de l'heure                                        | `ddb8e42`            | Jest (glissé → heure, 30 s, retour par le plus court chemin, ± 30 min) ; Pixel (Cooked dev) : 18h35 → 13h05 (thème lait, « Trois idées pour midi »), retour seul après 30 s ; toucher l'heure revient.         |
| —   | Plus d'accroche (D-067)                                 | `56c6eb0`            | Jest ; `dev` migré (recettes sauvegardées dans les notes, schéma poussé, démo réimportée).                                                                                                                     |
| 9   | Chauffe, livraison, fin de phase                        | `8c3c914`, ce bilan  | Voir les mesures et la checklist ci-dessous.                                                                                                                                                                   |

### Sur le Pixel 11 Pro, en fin de phase

- **Cooked** (`fr.thomasgendron.cooked`, `prod`) : build EAS `preview` d1733517 (commit `8c3c914`), mis à jour sur place ; `prod` déployé par le build, 66 produits amorcés, aucune recette (la session recettes importe après accord de Thomas).
- **Cooked dev** (`fr.thomasgendron.cooked.dev`, `dev`) : build EAS `development` 700f0491 (client de développement, s'ouvre avec Metro, `pnpm start`), installé le 2026-11-15 à la place de la release locale de travail ; Thomas doit s'y reconnecter.

## Mesures de chauffe

Pixel 11 Pro, release locale de Cooked dev, débranché, posé, 10 min de gestes continus (`pnpm bench:heat`, `docs/bench/`).

| Écran                           | Température batterie  | État thermique | Couche Skia                             | Interface React Native      |
| ------------------------------- | --------------------- | -------------- | --------------------------------------- | --------------------------- |
| Référence D-040 (frigo, gluant) | 27,2 → 32,2 °C (+5,0) | 0 → 0          | 120 Hz, 0 perdue                        |                             |
| Plat (Phase 2)                  | 27,9 → 31,1 °C (+3,2) | 0 → 0          | 125 img/s, 0 perdue, p50/p95/p99 = 8 ms | 118 img/s, 0,53 % saccadées |
| Frigo (non-régression)          | non mesurée           |                |                                         |                             |

Le plat chauffe moins que la référence, à 120 Hz sans image perdue. La couche React Native se redessine en continu : les textes du plat flottent avec leurs gouttes (styles animés à chaque image).

La mesure du frigo n'a pas été faite : après les vérifications, le téléphone était à 31-33 °C et ne refroidissait pas (écran resté allumé sur l'app) ; Thomas avait besoin de son téléphone. Aucun changement de la phase ne touche la boucle d'animation ni le dessin du champ (le catalogue passe seulement en paramètre des noms et du souffle), et le frigo a tenu 120 img/s sans image perdue en gestes répétés à l'étape 7, mais la non-régression de chauffe reste à mesurer, téléphone froid et écran éteint jusqu'au départ.

## Checklist manuelle de fin de phase

Sur le Pixel 11 Pro. « adb » : vérifié par la session en gestes adb, captures et journaux ; « Thomas » : au doigt.

**Gestes du plat**
- [x] Toucher le noyau, ou le tirer vers le bas : il frémit, le bandeau dit que la cuisine arrive bientôt (adb).
- [x] Maintenir le noyau : sans variante, il frémit et le bandeau le dit (adb, recettes de Thomas sans variante à ce moment-là) ; avec variante, Jest et maquette.
- [x] Pousser le noyau : le plat suivant prend sa place ; le plat poussé ne revient pas après une relance, même à une autre heure simulée (adb).
- [x] Toucher un satellite, puis en ramener un près du noyau : il passe au centre, l'ancien noyau devient satellite (adb).
- [x] Glisser une humeur dans le noyau, puis en toucher une : le plat change (adb) ; si l'humeur amène le plat déjà au centre, le bandeau le dit (`acdfc1a`).
- [x] Toucher une goutte présente : « Mozzarella · à finir dans 7 j. Coché au magasin le 15/11. » (adb).
- [x] Une goutte orange pulse, et un plat qui sauve un produit orange passe au centre : Thomas, au doigt ; Jest.
- [x] Toucher une goutte pâle : ajoutée aux courses (Convex, « Pour pâtes chorizo »), retirée au second toucher (adb).
- [~] Chaque geste vibre : chaque geste joue bien un retour (`dumpsys vibrator_manager`), mais Android l'atténue (intensité « retour au toucher » du téléphone au plus bas, échelle 0,51).

**Lumière et contenu selon l'heure**
- [x] Heure réelle : lumière, deck et chuchotement du moment (adb, 13h, 18h35, 19h).
- [x] Scrub 18h35 → 13h05 : thème lait, « Trois idées pour midi » ; retour seul après 30 s ; toucher l'heure revient tout de suite (adb, Cooked dev et Cooked `prod`).
- [x] Captures 19h45, 12h30, 8h, 23h comparées aux PNG 01 à 04 (étape 6).

**Données**
- [x] `dev` : 14 recettes de démo dans la langue de l'app.
- [x] `prod` (Cooked) : sans recette, le bandeau le dit (« Je n'ai pas encore de recettes. Elles arrivent bientôt, promis. »).
- [x] Mode avion : ingrédient ajouté depuis le plat visible au magasin, synchronisé une fois au retour du réseau (Thomas, étape 6) ; recettes lues du cache après relance (Thomas, étape 4).
- [x] Une erreur serveur ne ferme pas l'app (étape 1).
- [x] Un mot inconnu au souffle devient un produit Convex (« kombucha », adb).

**Navigation**
- [x] Point du frigo touché, tiré court (revient), tiré loin (portail) ; retour Android et glisser vers le bas : retour au plat (adb).

**Accessibilité (D-059)**
- [x] Test Jest des actions vert pour le plat, le point, l'heure ; le champ du frigo et du magasin n'est pas encore repris dans ce test (voir « Dette »).

**Sobriété et non-régression**
- [x] Chauffe du plat sur 10 min : +3,2 °C, 120 Hz sans image perdue.
- [x] Frigo et magasin : toucher, dans le panier, vers le souffle (acheté et rangé), jeter (ombre), pages, retour au plat (adb).
- [ ] Pas de régression de chauffe sur le frigo : non mesurée (voir « Mesures de chauffe »).
- [x] Langues anglais puis français, suppression des animations (la matière s'arrête), mode avion app relancée (le plat est là) : Thomas, au doigt.
- [x] Le premier build `preview` a déployé `prod` avant de compiler (D-060) ; le second a aussi amorcé `products` (66 produits).

## Écarts aux décisions

- **Souffle du plat (choix de Thomas, étape 6)** : visible et vivant, mais le toucher fait seulement dire au bandeau que parler au copilote arrive bientôt (Phase 3, agent). La saisie reste au frigo.
- **Humeurs (D-051)** : « Flemme / Léger / Gourmand », « Lazy / Light / Indulgent ». Une humeur prend la couleur du plat qu'elle amènerait ; si elle amène le plat déjà au centre, le bandeau dit « c'est déjà celui-là » (ajout de l'agent).
- **Chuchotements par moment** : ceux de la maquette affirmaient des choses sur un frigo fictif (« le poulet est à finir demain ») ; remplacés par des phrases toujours vraies, et un compte des plats à midi et le soir.
- **Pourquoi d'un ingrédient ajouté depuis le plat** : « Pour {plat} » (clé `why.recipe` existante), pas « pour ton … » (accord en genre impossible).
- **Point du frigo (D-057)** : vit dans la matière du plat (`dishStage`), plus de `Pressable` visible ; TalkBack garde son action.
- **Retour au plat depuis le frigo** : inchangé (glisser vers le bas, retour Android, toucher le point du plat). Le portail inverse demandé par Thomas n'est pas fait : une seconde toile Skia ne s'affiche pas sur le frigo ; tâche proposée à part (dessiner le portail dans `drawField`).
- **Heure affichée** : « SAM. 19:45 ⇆ » ; le jour reste celui de la date réelle quand le scrub passe minuit.
- **Mesure de chauffe** : `measure-heat.sh` garde l'écran allumé par une touche sans effet (`keyevent 59`) au lieu de `svc power stayon` (réglage système) ; le plat se place sous la vraie barre d'état, le frigo garde l'estimation de la Phase 1 pour rester comparable.
- **Recettes de démo** : `meals` choisi par l'agent (1 à 3) ; l'eau, les outils et les préparations intermédiaires restent dans le texte des étapes ; `uses` d'origine du seed = ingrédients principaux.

## Dette

0. **Mesure de chauffe du frigo** (non-régression) : à faire au début de la Phase 3, téléphone froid, écran éteint jusqu'au départ du script.
1. **Portail du frigo et du magasin vers le plat** (demande de Thomas) : tâche proposée, à dessiner dans `drawField` avec un mode de pointeur « point » dans le champ.
2. **Accessibilité du champ (D-059)** : le test Jest des actions couvre le plat, le point et l'heure ; les actions des bulles du frigo et du magasin sont encore construites dans `FridgeScreen` et pas reprises dans une fonction pure testée.
3. **Couche React Native redessinée en continu** : les textes du plat suivent le flottement de leurs gouttes (≈ 118 img/s). La chauffe reste sous la référence ; à surveiller avec plus de gouttes.
4. **Consignes de gestes apprises** (trois usages) : toujours pas construites ; le plat a sa consigne fixe en bas.
5. **Scrub et date** : le jour affiché ne change pas quand l'heure simulée passe minuit.
6. **Démo `dev` et données de test** : `pnpm demo:reset` efface items et recettes ; il a été refusé par les permissions de cette session en fin de phase (la vérification de la goutte orange au doigt attend donc des données à finir sous 2 jours).
7. **Clé `penne`** : affichée « Pâtes » sur `dev` (données seulement) ; le catalogue de départ (`convex/seed/catalog.ts`) dit encore « Penne ». Une clé `pasta` attend une décision.
8. **Produits créés d'un mot inconnu** : clé dérivée du texte (`kombucha`, `haricotsVerts`), noms identiques en fr et en, épicerie, couleur par défaut ; l'agent (Phase 3) doit les compléter.
9. **Haptique** : les retours sont joués avec l'usage « toucher » d'Android, donc atténués par le réglage « retour au toucher » du téléphone (au plus bas chez Thomas).

## Nouvelles décisions globales à consigner

- **Produits partagés** : la table `products` n'a pas de `userId` (un seul compte, D-035) ; `products:seed` n'ajoute que les clés absentes, lancé par le build `preview` après le déploiement de `prod`.
- **Mot inconnu → produit côté Convex** : `items:create` cherche un produit par nom ou mot-clé (normalisé), sinon le crée (épicerie) ; marche aussi pour une écriture rejouée hors ligne.
- **Fichier d'import** : `{ products, recipes }`, validé contre les produits de Convex et du fichier ; une variante doit être dans le même fichier.
- **Listes `items`, `recipes`, `products`** : rendent `null` tant que la session n'est pas confirmée (une liste vide écrasait le cache et faisait rejouer la démo).
- **Plats poussés** : stockés par moment daté (`2026-11-14:evening`), la nuit qui passe minuit garde la date de la veille.

## Savoir-faire pour la suite

- **Release locale de Cooked dev** : `APP_VARIANT=development pnpm expo prebuild --platform android --no-install` puis `./gradlew assembleRelease` dans `android/` (5 min la première fois, puis ~1 min) ; `adb install -r` garde la session. Passer d'une build EAS à une release locale demande de désinstaller.
- **Typed routes** : `.expo/types/router.d.ts` n'est régénéré que par `expo start` ; après un renommage de route, lancer Metro une fois avant `tsc`.
- **Worklets** : une fonction appelée par un worklet doit être déclarée avant lui (vu encore avec `openPortal`, « is not a function » en Jest).
- **Migrations Convex sur `dev`** : un champ retiré ou devenu obligatoire fait refuser le schéma tant que d'anciens documents existent ; sauvegarder (`convex data <table> --format jsonLines`), vider (`convex import --table <table> --replace` d'un fichier vide), pousser, réimporter. **Fermer Cooked dev avant** : l'app ouverte rejoue la démo dans la fenêtre.
- **Journaux EAS** : le fichier de log est compressé en Brotli (`zlib.brotliDecompressSync` en Node) ; la phase `POST_INSTALL_HOOK` montre le déploiement Convex.
- **Vérifier une transition** : `adb shell screenrecord`, puis extraire des images avec AVFoundation (petit script Swift) ; la couleur moyenne d'une image (sips 1×1) suffit à dater un changement d'écran.
- **Haptique** : `adb shell dumpsys vibrator_manager` montre chaque retour joué par l'app et son échelle.
- **Pixel en adb** : deux entrées pour le même téléphone (IP et mDNS) ; passer `ANDROID_SERIAL` aux scripts de `scripts/bench/`.
