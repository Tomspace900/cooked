# Bilan de la session de décision — Phase 2 (plat du moment, sans IA)

Session du 2026-11-13 avec Thomas. Mini-interview de début de Phase 2 (handoff/docs/00 : nombre de plats, humeurs), plus les sujets que la Phase 2 soulève et que D-001 à D-047 ne couvrent pas, et la dette reportée à cette décision (`docs/roadmap.md`).
Rien n'est commité ni modifié en dehors de ce fichier. L'orchestrateur reporte les décisions dans `docs/decisions.md` et la roadmap.

« Sans IA » veut dire ici : **en attendant la Phase 4**. Tout ce que la Phase 2 construit pour choisir les plats est déterministe et sera enrichi, pas remplacé, par l'IA.

## Décisions

### D-048 — Choix des plats : fonctions pures en attendant l'IA (2026-11-13)

- Contexte : dans la maquette, chaque moment sert trois plats fixes (`deckByMoment`), quel que soit le frigo. En prod, le frigo est réel.
- Options : règles pures sur le vrai frigo · decks fixes du seed · decks fixes réordonnés par le frigo
- Décision (Thomas) : **fonctions pures**, testées en Jest, sur le vrai frigo (`items`) : d'abord les plats qui **sauvent un produit orange** (à finir sous 2 jours), puis ceux dont Thomas a **le plus d'ingrédients**, et ainsi de suite ; puis les variantes. L'IA prendra le relais en Phase 4.
- Conséquences (recommandation de l'agent pour « et ainsi de suite », à corriger si besoin) :
  - `rankDeck` dans `src/features/dish/logic/`, sans React ni Convex : 1. sauve un produit orange (le plus urgent d'abord) ; 2. moins d'ingrédients manquants ; 3. recette marquée pour le moment courant (`moments`, tirés de `deckByMoment` pour le seed) ; 4. ordre stable (clé) ;
  - un ingrédient est présent s'il existe un item `have` de même `catalogKey` (D-032) ; les recettes ne nomment leurs ingrédients principaux que par `catalogKey` ;
  - la variété (plat cuisiné récemment, `lastCookedAt`) arrive avec la cuisine en Phase 3, les goûts et interdits avec l'IA en Phase 4.

### D-049 — Deck : 1 à 3 plats selon le frigo, jamais vide (2026-11-13)

- Contexte : handoff/docs/00, « combien de plats au maximum ? ». La maquette en montre trois (noyau et deux satellites) et ressert la même fournée une fois tout poussé.
- Options : 3 puis les suivants du classement · 3 puis la même fournée · 1 à 3 selon le frigo ; puis le seuil : ≤ 2 manquants · ≤ 1 manquant · deck vide possible
- Décision (Thomas) : **1 à 3 plats selon le frigo**. Un plat entre dans le deck s'il lui manque **au plus 2 ingrédients**. Le deck n'est **jamais vide** : si aucun plat ne passe, le mieux classé s'affiche seul. Thomas vise une centaine de recettes, puis des variantes infinies avec l'IA.
- Conséquences :
  - les ingrédients manquants sont des gouttes pâles accrochées au plat ; le bandeau dit ce qui manque ;
  - quand tous les plats du deck sont poussés, le classement sert les suivants ; quand toute la base a été poussée pour ce moment, la liste des plats poussés se vide (« Nouvelle fournée. », comme la maquette) ;
  - seul cas sans noyau : **aucune recette dans la base** (`prod` avant l'import de D-054). Le bandeau le dit avec chaleur, sans jargon.

### D-050 — Plat poussé : écarté jusqu'au moment suivant, gardé sur le téléphone (2026-11-13)

- Options : écarté jusqu'au moment suivant, sur le téléphone · en mémoire seulement · table Convex `suggestions`
- Décision (Thomas) : un plat poussé sur le côté **reste écarté jusqu'au moment suivant**, même si l'app est relancée. Gardé sur le téléphone (MMKV), par date et moment.
- Conséquences : **pas de table `suggestions`** (handoff/docs/06) en Phase 2 ; le deck se calcule sur le téléphone ; rien n'est appris d'un plat poussé (l'IA s'en chargera peut-être en Phase 4).

### D-051 — Humeurs : Flemme, Léger, Gourmand (2026-11-13)

- Contexte : handoff/docs/00, « les humeurs proposées ». Celles du handoff : Flemme totale, Plus léger, Patate douce, chacune liée à une recette fixe.
- Options : les trois du handoff · Flemme, Léger, Réconfort · au choix de Thomas
- Décision (Thomas) : **Flemme, Léger, Gourmand** pour l'instant. À terme, ces pastilles seront **proposées par l'IA** (un produit à finir peut devenir une humeur, comme « Patate douce » dans le handoff), mais d'ici là ces trois-là suffisent.
- Conséquences (recommandation de l'agent) :
  - chaque recette porte des étiquettes d'humeur (`moods` : `lazy`, `light`, `indulgent`, D-010) ; glisser une humeur dans le noyau, ou la toucher, met au centre la recette la mieux classée qui porte cette étiquette (même seuil que D-049, repli sur la mieux classée de l'étiquette) ;
  - une humeur prend la couleur de la recette qu'elle amènerait (une couleur a toujours un sens physique) ; une humeur sans aucune recette étiquetée n'apparaît pas ;
  - libellés fr et en à écrire (par exemple « Flemme », « Léger », « Gourmand » ; « Lazy », « Light », « Indulgent »).

### D-052 — Recettes : table Convex `recipes`, Convex fait foi (précise D-005) (2026-11-13)

- Contexte : les recettes changeront sans cesse : corrections (« pour la quiche, 200 °C, en bas du four »), nouvelles recettes (« ajoute le tiramisu »), recettes modifiées à la volée quand on change un ingrédient au dernier moment. Dans l'app, chaque correction demanderait un nouvel APK. D-005 limite le hors ligne à `items`.
- Options : Convex fait foi · fichier JSON du repo poussé vers Convex · (écarté après la réponse de Thomas : fichier de données dans l'app, comme le catalogue D-032)
- Décision (Thomas) : **table Convex `recipes`, qui fait foi**, sur `dev` et `prod`. La base est importée une fois par script ; ensuite on corrige directement dans Convex (par script depuis une session, puis par l'IA en Phase 4).
- Conséquences :
  - **cache MMKV en lecture** des recettes, pour que le plat (et la cuisine en Phase 3) marche hors ligne et au démarrage sans réseau (D-036). Ajouter un ingrédient manquant aux courses passe par la file existante d'`items` ; les recettes elles-mêmes ne s'écrivent pas hors ligne ;
  - l'historique des recettes n'est plus dans git ; un export de sauvegarde (`pnpm recipes:export`) est recommandé, non demandé ;
  - champs proposés (noms anglais, D-010) : `userId`, `key` (identifiant stable), `locale`, `title`, `short`, `hook`, `moments`, `moods`, `uses` (`catalogKey` des ingrédients principaux), `variantKey` optionnel, couleurs (`aura`, `aura2`, `ink`, dégradé en arrêts et positions pour Skia, au lieu de la chaîne CSS du seed), `steps` au format du chef d'orchestre de handoff/docs/06 (`visual` en anglais : `pot`, `rice`, `pan`, `cooker`, `oven`, `board`, `bowl`, `plate`), `lastCookedAt` optionnel (Phase 3), `updatedAt`. Plus de champ `missing` : ce qui manque se calcule depuis le frigo (D-048) ;
  - `cookSessions` (Phase 3) pourra référencer la recette par son identifiant Convex ;
  - un changement du schéma n'atteint `prod` qu'au build suivant de Cooked (D-060) : l'import des recettes sur `prod` attend la première livraison de la Phase 2.

### D-053 — Langue des recettes : une seule, celle où elle naît (précise D-011) (2026-11-13)

- Contexte : l'interface est fr et en (D-011) ; le Pixel de Thomas est en anglais.
- Options : les deux langues, toujours · une seule, celle du moment · français seulement
- Décision (Thomas) : **une seule langue par recette**, celle dans laquelle elle est écrite, comme le « pourquoi » d'une bulle (D-033). Elle ne se retraduit pas.
- Conséquences : champ `locale` sur chaque recette ; tout ce qui entoure la recette (bandeau, raison calculée, noms des ingrédients tirés du catalogue, consignes) suit la langue du téléphone ; **une recette écrite en français s'affiche en français sur le Pixel réglé en anglais** (à garder en tête en lançant la session recettes) ; les recettes de démo de `dev` sont chargées dans la langue de l'appareil qui joue la démo (comme D-034), donc l'agent traduit les 14 recettes du seed en anglais pour l'adaptateur.

### D-054 — Base de recettes : session dédiée avec Thomas ; le seed reste une donnée de test (2026-11-13)

- Contexte : le seed a 14 recettes ; Thomas en vise une centaine. Ses accroches affirment des choses sur un frigo fictif (« Tes blancs de poulet sont à finir demain »).
- Options : l'agent en propose et Thomas valide · les 14 du seed seulement · Thomas fournit ses recettes
- Décision (Thomas) : **une session spéciale** construira avec lui la base de recettes (la base d'abord, elle évoluera), au format attendu par Cooked. Les recettes du seed sont des **données de test** : démo sur `dev` seulement ; **`prod` démarre sans recette** (D-034).
- Conséquences : la Phase 2 fixe le format (validateur Convex et fonction de validation pure testée en Jest) et le script d'import, pour que l'orchestrateur puisse lancer cette session dès l'étape 4 du plan ; la session recettes ne touche pas au code de l'app ; les ingrédients d'une recette absents du catalogue (l'huile d'olive, par exemple, que Thomas a toujours) posent la question d'ajouter des produits au catalogue, qui est dans l'app (voir les questions ouvertes).

### D-055 — La raison du plat vient du vrai frigo (2026-11-13)

- Contexte : sous le noyau, le copilote dit pourquoi il propose ce plat. Dans le seed, cette phrase est écrite dans la recette.
- Options : accroche intemporelle + raison calculée du frigo · texte de la recette seul
- Décision (Thomas) : **raison calculée par l'app** depuis le frigo réel ; la recette ne garde qu'une **accroche toujours vraie** (« Une seule poêle. »).
- Conséquences : `dishReason` pure (Jest, fr et en, sans tiret cadratin) : un produit orange à sauver (« Ton poulet est à finir demain. »), tout est là, ou ce qui manque ; le copilote dit d'où il le sait (le bandeau, au toucher d'une goutte, reprend le `why` de l'item) ; les accroches qui parlent de l'historique (« Change du curry de la semaine dernière ») attendent `lastCookedAt` (Phase 3) ou l'IA.

### D-056 — Toucher le plat en Phase 2 : il frémit, la cuisine arrive en Phase 3 (2026-11-13)

- Options : rien de nouveau · une lecture simple des étapes
- Décision (Thomas) : toucher (ou tirer vers le bas) le noyau **le fait frémir**, et le bandeau dit avec chaleur que la cuisine arrive bientôt. Tout le reste du plat marche.
- Conséquences : la vue cuisine est conçue en entier en Phase 3 ; les étapes sont déjà stockées au bon format (D-052) ; la consigne de gestes du plat ne promet pas encore « touche pour cuisiner ».

### D-057 — Points du plat : frigo seul jusqu'à la Phase 6 (2026-11-13)

- Options : frigo seul · frigo et mémoire, mémoire muette
- Décision (Thomas) : **un seul point, le frigo** (toucher, ou tirer vers le centre au-delà de 90 px, portail). Le point mémoire apparaît avec l'écran mémoire, en Phase 6.
- Conséquences : mise en page un peu différente de la capture 01 ; le portail (disque de la couleur du frigo, 560 ms) et le point qui grossit en suivant le doigt (×3,4, capture 09) sont à construire.

### D-058 — Le scrub de l'heure reste dans Cooked (remplace un report de handoff/docs/09) (2026-11-13)

- Contexte : handoff/docs/09 voulait le scrub de l'heure (glisser l'heure en haut à gauche pour simuler la journée) derrière un mode développeur.
- Options : dans Cooked dev seule · paramètre `?hour=` seul ; puis le retour : seul après un temps · au relâcher · jamais tout seul
- Décision (Thomas) : **gardé aussi en prod** : il sert à se projeter sur le plat du soir, et il est discret. **Retour à l'heure réelle tout seul** : sans toucher l'écran pendant 30 s, ou en quittant le plat, la lumière glisse vers l'heure réelle ; toucher l'heure y revient tout de suite.
- Conséquences : la lumière, le moment, le deck et le bandeau suivent l'heure simulée ; les plats poussés restent rangés sous leur vrai moment (D-050) ; le geste part de l'heure, pas du vide, donc il ne contredit pas « gauche-droite = pages » ; équivalent accessible : élément réglable (`accessibilityRole="adjustable"`, ± 30 min) et action « revenir à maintenant » ; le délai de 30 s vit dans `src/design/` ; le paramètre `?hour=` reste pour les mesures.

### D-059 — Accessibilité : actions tirées de fonctions pures, testées en Jest (tranche D-046) (2026-11-13)

- Options : Jest sur la logique · rendu Jest (RNTL) · revue de code seule
- Décision (Thomas) : **Jest sur la logique**. Les actions nommées de chaque élément de matière (plat, satellite, humeur, goutte accrochée, bulle du champ, point, heure) sont produites par une fonction pure, et un test vérifie que chaque geste a son action et que chaque libellé existe en fr et en.
- Conséquences : pas de nouvelle dépendance (pas de `@testing-library/react-native`) ; le test ne prouve pas que le composant branche bien les actions : cela reste à la revue de code ; le champ du frigo et du magasin est repris dans ce test (rattrapage de la Phase 1).

### D-060 — Déployer `prod` à la livraison de Cooked, comme geodoku (tranche la dette de déploiement) (2026-11-13)

- Contexte : rien n'automatise le déploiement de `prod` ; une build `prod` en avance sur ses fonctions a déjà fait planter l'app. geodoku déploie son Convex au build Vercel : `convex deploy --cmd …` avec une `CONVEX_DEPLOY_KEY` propre à chaque environnement.
- Options : job CI sur `main` quand `convex/` change · l'agent en fin d'étape · à la main ; puis la voie de geodoku proposée par Thomas
- Décision (Thomas) : **la manière classique, comme geodoku** : la mise en production de Cooked (build EAS `preview`) **déploie d'abord `prod`**, avec une `CONVEX_DEPLOY_KEY` de production.
- Conséquences :
  - **Thomas** crée la clé de déploiement de `prod` sur le tableau de bord Convex et la pose en variable secrète de l'environnement EAS `production` (l'agent ne manipule pas de secret) ;
  - le build `preview` lance `convex deploy` avant de compiler, seulement si la clé est présente (les builds `development` et les releases locales ne déploient rien) ; le mécanisme exact (script de build EAS ou commande d'enveloppe) est laissé à la réalisation ;
  - fonctions et APK de `prod` avancent ensemble ; `dev` reste poussé par `convex dev` ;
  - corriger des **données** (recettes) ne demande aucun déploiement.

### D-061 — Région de `prod` : gardée (2026-11-13)

- Contexte : l'URL de `prod` (`uncommon-spaniel-126.convex.cloud`) n'a pas de suffixe de région, donc très probablement US ; `dev` est en Irlande. geodoku a déjà basculé en Europe (`docs/bascule-europe.md`).
- Options : recréer en Irlande maintenant · garder · vérifier d'abord
- Décision (Thomas) : **on garde** `prod` telle quelle.
- Conséquences : environ 100 ms de plus par aller-retour, masqués par le cache hors ligne ; si cela change un jour, la méthode de geodoku s'applique (`convex deployment create … --type prod --region eu`, nouvelle clé de déploiement, données exportées puis importées).

## Questions encore ouvertes

Aucune ne bloque la réalisation de la Phase 2.

- **Session recettes** : à lancer par l'orchestrateur après l'étape 4 (format et import en place). À trancher avec Thomas dans cette session : la langue d'écriture (D-053 : le Pixel est en anglais), le nombre de recettes de la première base, l'ajout au catalogue des ingrédients qui n'y sont pas (huile d'olive…), qui demande un nouvel APK puisque le catalogue est dans l'app (D-032).
- **Twist au dernier moment** (changer un ingrédient en cuisinant) : modifier la recette, ou créer une variante ? Phase 3 ou 4.
- **Humeurs proposées par l'IA** (D-051) et **variantes générées** : Phase 4.
- **Variété** (ne pas reproposer un plat cuisiné récemment) : avec `lastCookedAt`, Phase 3.
- **Sauvegarde des recettes** hors de Convex (export) : recommandé, non demandé.
- Les consignes de gestes apprises (trois usages) restent en dette (roadmap) ; le plat aura les siennes.

## Plan de réalisation de la Phase 2

Chaque étape se termine par son critère vérifié, un commit sur `main` et un push (D-014). Textes fr et en livrés à chaque étape (D-011), sans tiret cadratin. Chaque geste est livré avec son action nommée, sa zone de 48 dp et son retour haptique franc (D-044, D-059).

| #   | Étape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Critère de fin                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Limite d'erreur et repli** (dette) : une erreur d'une requête ou d'une mutation Convex ne ferme plus l'app. Limite d'erreur au-dessus des écrans ; le bandeau dit, avec chaleur, que quelque chose a coincé ; le frigo et le plat restent servis depuis le cache MMKV.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Jest : message du bandeau pour une erreur serveur (fr et en). Sur le Pixel (Cooked dev) : une requête vers une fonction absente (provoquée par un réglage de dev) ne ferme pas l'app, le bandeau le dit, le frigo reste affiché.                                                                                                                                                        |
| 2   | **Renommer l'écran-banc en frigo** (dette) : `src/features/bench/` → `src/features/fridge/` (avec `logic/` et `data/` déjà là), `BenchScreen` → `FieldScreen` ou `FridgeScreen`, `benchMessages` → `fieldMessages`, route `/bench` → `/fridge` (D-002), liens profonds de `pnpm bench:heat` et de `scripts/bench/` mis à jour. Les paramètres de mesure (`loops`, `goo`, `hour`) restent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `pnpm lint`, Jest et `check:design-system` verts ; plus aucune référence à `bench` dans `src/` ; sur le Pixel : le point du plat ouvre le frigo, `cookeddev://fridge?hour=19.75` aussi, `pnpm bench:heat` démarre.                                                                                                                                                                      |
| 3   | **Déployer `prod` à la livraison** (D-060) : Thomas crée la clé et la pose dans l'environnement EAS `production` ; le build `preview` lance `convex deploy` avant de compiler si la clé est là.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Script vérifié à blanc en local (sans clé : rien n'est déployé). Le critère complet est vérifié au premier build `preview` de l'étape 4 : le journal EAS montre le déploiement vers `uncommon-spaniel-126` avant la compilation.                                                                                                                                                        |
| 4   | **Table `recipes`, format, démo, import, cache** (D-052 à D-054) : schéma, requête par utilisateur, `validateRecipe` pure (visuel dans la liste, `plannedStartSec` cohérents, `uses` connus du catalogue, `moments` et `moods` valides, `locale`) ; adaptateur des 14 recettes du seed (clés anglaises, accroches intemporelles, couleurs en arrêts, `moments` tirés de `deckByMoment`, étiquettes d'humeur choisies par l'agent, fr et en pour la démo) ; `pnpm demo:reset` charge aussi les recettes sur `dev` ; script d'import d'un fichier de recettes (`dev` ou `prod`, jamais de remise à zéro sur `prod`) ; cache MMKV en lecture. Livraison `prod` (build `preview`) pour y créer la table.                                                                                                                                                                          | Jest : `validateRecipe` (cas valides et invalides), adaptateur du seed. Sur le Pixel : `dev` a 14 recettes dans la langue du téléphone ; en mode avion, app tuée et relancée, les recettes sont lues depuis le cache ; Cooked (`prod`) mis à jour, table `recipes` vide. **L'orchestrateur peut alors lancer la session recettes.**                                                     |
| 5   | **Logique du plat** (D-048 à D-051, D-055), pure, dans `src/features/dish/logic/` : `rankDeck` (orange d'abord, moins de manquants, moment, ≤ 2 manquants, jamais vide, poussés exclus, nouvelle fournée), choix d'une humeur, variante, gouttes accrochées (au plus 3 : orange présent, manquants, présents), `dishReason`, chuchotement par moment, actions accessibles du plat (D-059).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Jest : un plat qui sauve un produit orange passe devant ; à égalité, celui qui a le moins de manquants ; 3 manquants = hors du deck ; aucun plat éligible = le mieux classé seul ; base vide = pas de noyau ; poussé = écarté jusqu'au moment suivant ; toute la base poussée = nouvelle fournée ; humeur sans recette = absente ; chaque geste du plat a son action ; textes fr et en. |
| 6   | **Écran du plat** : noyau en goo (`GooCanvas`), titre, accroche et raison, satellites, gouttes du frigo accrochées par un filament, humeurs en bas, bandeau, souffle, lumière et contenu par moment, matière continue (D-040). Gestes : toucher ou tirer vers le bas le noyau = frémit (D-056) ; maintenir 520 ms avec anneau = variante (frémit s'il n'y en a pas) ; pousser à gauche ou à droite > 105 px = plat suivant (plats poussés gardés en MMKV par date et moment, D-050) ; toucher un satellite ou le ramener à moins de 140 px = au centre ; glisser une humeur dans le noyau (< 150 px) ou la toucher = fusion ; toucher une goutte présente = d'où le copilote le sait ; toucher une goutte pâle = ajoutée aux courses (`buy`, source `recipe`, `why` « pour ton … » dans la langue du moment), toucher encore = retirée. Placeholder et `dishDemo.ts` retirés. | Sur le Pixel (Cooked dev, démo) : tous les gestes du plat de la checklist ; captures comparées à la main aux PNG 01, 02, 03 et 04 à la même heure simulée (au point mémoire près, D-057) ; un ingrédient ajouté depuis le plat apparaît au magasin, y compris en mode avion.                                                                                                            |
| 7   | **Point du frigo et portail** (D-057) : toucher, ou tirer vers le centre au-delà de 90 px (le point suit le doigt et grossit jusqu'à ×3,4, sa légende s'efface) ; relâché avant, il revient en ressort ; portail de la couleur du frigo, 560 ms ; retour au plat par glisser vers le bas depuis le vide ou le retour Android.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Sur le Pixel : capture comparée au PNG 09 ; aller-retour plat ↔ frigo ↔ magasin ↔ plat sans à-coup ; aucune régression de fps en gestes répétés (`scripts/bench/layer-fps.sh`).                                                                                                                                                                                                         |
| 8   | **Scrub de l'heure** (D-058) : glisser l'heure en haut à gauche ; lumière, moment, deck et bandeau suivent ; retour seul à l'heure réelle après 30 s sans toucher ou en quittant le plat ; toucher l'heure y revient ; élément réglable et action « maintenant » pour TalkBack.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Jest : logique du retour (délai, sortie de l'écran, toucher) et correspondance glissé → heure. Sur le Pixel, dans Cooked (`prod`) aussi : à 19h, glisser jusqu'à 12h30 donne le thème lait et le deck de midi ; 30 s plus tard, retour au soir.                                                                                                                                         |
| 9   | **Chauffe, livraison et fin de phase** : mesure de 10 min sur l'écran du plat (`pnpm bench:heat` adapté, gestes du plat) et non-régression sur le frigo ; builds EAS `development` et `preview` installés ; checklist ci-dessous.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Chauffe du plat au plus égale à la référence (+5,0 °C en 10 min, D-040), 120 Hz sans image perdue ; frigo sans régression ; checklist entièrement cochée sur le Pixel ; bilan `docs/bilans/phase-2-realisation.md` écrit.                                                                                                                                                               |

Les étapes 1 et 2 viennent en tête, comme demandé. La session recettes (D-054) peut tourner en parallèle des étapes 5 à 9, puisqu'elle n'écrit que des données.

## Checklist manuelle de fin de phase (D-013)

À dérouler sur le Pixel 11 Pro, Cooked dev (démo) sauf mention contraire, téléphone en anglais puis en français pour les textes.

**Gestes du plat**
- [ ] Toucher le noyau, ou le tirer vers le bas : il frémit, le bandeau dit que la cuisine arrive bientôt.
- [ ] Maintenir le noyau (anneau, 520 ms) : la variante prend sa place ; sans variante, il frémit et le bandeau le dit.
- [ ] Pousser le noyau à gauche puis à droite : le plat suivant grossit et prend sa place ; le plat poussé ne revient pas après une relance de l'app, il revient au moment suivant.
- [ ] Toucher un satellite, puis en ramener un près du noyau : il passe au centre.
- [ ] Glisser chaque humeur (Flemme, Léger, Gourmand) dans le noyau, puis en toucher une : le plat change.
- [ ] Toucher une goutte présente : le bandeau dit d'où le copilote le sait ; une goutte orange pulse.
- [ ] Toucher une goutte pâle : ajoutée aux courses (visible au magasin) ; toucher encore : retirée.
- [ ] Chaque geste vibre franchement.

**Lumière et contenu selon l'heure**
- [ ] À l'heure réelle : lumière, deck et chuchotement du moment.
- [ ] Scrub vers 8h, 12h30, 19h45, 23h : thème, deck et bandeau changent (captures 01 à 04) ; retour seul après 30 s ; toucher l'heure revient tout de suite.
- [ ] Un plat qui sauve un produit orange du frigo passe au centre, avec sa raison.

**Données**
- [ ] `dev` : 14 recettes de démo dans la langue du téléphone.
- [ ] `prod` (Cooked) : sans recette, le bandeau le dit ; après l'import de la session recettes, le deck se remplit.
- [ ] Mode avion : l'app démarre, le plat est là ; un ingrédient ajouté depuis le plat se synchronise au retour du réseau, une seule fois.
- [ ] Une erreur serveur ne ferme pas l'app.

**Navigation**
- [ ] Toucher le point du frigo, puis le tirer au-delà de 90 px : portail ; relâché avant, il revient.
- [ ] Glisser vers le bas depuis le vide au frigo, ou retour Android : retour au plat.

**Langues**
- [ ] Bandeau, raison, humeurs, noms d'ingrédients et consignes en anglais puis en français ; une recette garde sa langue d'écriture.

**Accessibilité (D-059)**
- [ ] Test Jest des actions vert pour le plat, le point, l'heure et le champ.

**Sobriété et non-régression**
- [ ] Chauffe du plat sur 10 min ≤ +5,0 °C, 120 Hz sans image perdue ; pause en arrière-plan, arrêt en mouvement réduit.
- [ ] Frigo et magasin : gestes de la checklist de la Phase 1 (toucher, maintenir, vers toi, côté, réserve, dépôt sur un autre tas, ombre), souffle, hors ligne ; pas de régression de chauffe sur le frigo.
- [ ] Le premier build `preview` a déployé `prod` avant de compiler (D-060).

## Ce que l'orchestrateur doit aussi mettre à jour

- `docs/decisions.md` : D-048 à D-061 ; noter que D-058 remplace le report du scrub de handoff/docs/09, que D-052 remplace la table `suggestions` et le champ `missing` de handoff/docs/06, et que D-061 clôt la dette de région.
- `docs/roadmap.md` : Phase 2 décidée ; dettes « vérification de la couche accessible » (D-059), « déploiement de `prod` » (D-060) et « région de `prod` » (D-061) tranchées ; session recettes à lancer après l'étape 4 ; questions ouvertes ci-dessus.
- `CLAUDE.md` :
  - « Méthode › Tests » : la couche accessible se vérifie par un test Jest des actions tirées de fonctions pures (D-059) ;
  - déploiement : le build `preview` de Cooked déploie `prod` d'abord (D-060) ;
  - « Langue et ton » : une recette garde la langue où elle est écrite (D-053) ;
  - mention de l'écran-banc devenu frigo (`src/features/fridge/`, route `/fridge`) une fois l'étape 2 faite.
- `docs/glossary.md` :
  - recette `recipe` ; deck `deck` ; noyau `core` ; satellite `satellite` ; goutte accrochée (ingrédient) `ingredientDrop` ; pousser un plat `push` (plats poussés `pushed`) ; variante `variant` (`variantKey`) ; accroche `hook` ; raison du plat `reason` (`dishReason`) ;
  - humeurs : Flemme, Léger, Gourmand → `lazy`, `light`, `indulgent` (`moods`) ;
  - moments d'une recette `moments` ; langue d'une recette `locale` ;
  - scrub de l'heure `hourScrub` ; limite d'erreur `ErrorBoundary` ;
  - « écran-banc » : à retirer une fois le renommage fait (le banc de mesure reste `scripts/bench/`).
- handoff/docs/04 à 09 restent tels quels ; c'est `docs/decisions.md` qui fait foi.
