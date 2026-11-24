# Bilan de la session de décision — Phase 4 (la cuisine et le chef d'orchestre)

Session du 2026-11-20 au 2026-11-21 avec Thomas. C'est la mini-interview de la Phase 4 sur ce que le cadrage (D-121) laissait ouvert :
- entrer et sortir de la cuisine ;
- les gestes ;
- le nombre de repas ;
- le stock consommé et les restes ;
- les minuteurs et la séance ;
- l'agent en cuisine ;
- les postes de la partition.

Les décisions sont écrites dans `docs/decisions.md` (**D-122 à D-130**), qui fait foi. Cette session a commité ce bilan et `docs/decisions.md`. Elle n'a touché ni la roadmap, ni `CLAUDE.md`, ni le glossaire, ni le code.

Sources lues :
- `CLAUDE.md`, les décisions et la roadmap ;
- handoff/docs/04 à 07 ;
- la maquette `CopiloteSoir` (`?vue=cuisine`), jouée au navigateur ;
- le code du plat (`DishScreen`, `dishStage`) ;
- le schéma des recettes ;
- une lecture seule des 22 recettes de `dev` (étapes et ingrédients).

## Résumé des décisions

Déjà tranché par D-121 et non reposé :
- le périmètre : la cuisine, les minuteurs et le chef d'orchestre, les restes sans les avis ;
- le maintien de l'agent pour parler ;
- la correction de recette valable pour toujours ;
- le son système et la vibration franche ;
- l'écran qui ne s'éteint pas ;
- la partition et tous les visuels ;
- la maquette `CopiloteSoir` comme référence.

| Réf.  | Sujet             | Décision (Thomas)                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-122 | Entrer, sortir    | Toucher le noyau, ou le tirer vers le bas (vers l'agent), ouvre la cuisine. Pas de point de navigation en cuisine : on sort par ↓ depuis le vide ou par le retour Android, toujours vers le plat. La séance est gardée, une seule à la fois. Ses minuteurs deviennent des pastilles autour du noyau, et toucher le noyau reprend la cuisine. Changer de plat est refusé tant qu'un minuteur tourne ; sinon, la séance est abandonnée. |
| D-123 | Gestes            | Tout se fait sur tout l'écran, sauf la zone de l'agent et les bords système. ← étape suivante (sur la dernière, termine), → étape précédente. Toucher lance le minuteur, maintenir 800 ms l'arrête, ↑ ajoute 1 min. ↓ ne termine jamais. La goutte de retour relance un minuteur arrêté. Aucune consigne écrite.                                                                                                                      |
| D-124 | Nombre de repas   | Une bulle « 2 repas » sous le noyau, si la recette se multiplie : ↑ ajoute un repas, ↓ en retire un. Le nombre est figé une fois la cuisine lancée. Ce qui va dans un moule ne se multiplie pas. Les quantités sont revues « pour un homme actif de 26 ans ». « Pour 2 repas » dit à la voix lance la cuisine pour 2.                                                                                                                 |
| D-125 | Stock consommé    | Un appel à l'agent à la fin de la cuisine porte la recette, le nombre de repas et le stock ; l'agent calcule au cas par cas. Hors ligne, rien n'est retiré. La goutte de retour annule.                                                                                                                                                                                                                                               |
| D-126 | Restes            | Le bocal arrive pré-rempli de repas − 1 portions ; on le règle en le tirant ↑ ou ↓, et il se valide seul après 1,6 s. Une bulle « Restes de … » de la couleur du plat rejoint le frigo, à finir à J+2.                                                                                                                                                                                                                                |
| D-127 | Minuteurs, séance | Un minuteur fini est une alarme qui passe le silencieux et Ne pas déranger, jusqu'à ce qu'on la touche. La séance vit sur le téléphone seul (MMKV), sans `cookSessions` ; l'étape en cours part avec chaque phrase à l'agent.                                                                                                                                                                                                         |
| D-128 | Agent en cuisine  | Le modèle comprend toutes les commandes et rend une action de cuisine ; l'app l'exécute. Une correction qui touche un minuteur en cours le recale : l'app recalcule sa fin.                                                                                                                                                                                                                                                           |
| D-129 | Postes            | Le poste devient une clé anglaise d'une liste fermée, vérifiée par `validateRecipe`.                                                                                                                                                                                                                                                                                                                                                  |
| D-130 | Maquette          | Une session de maquettage avant la réalisation : la bulle des repas sous le noyau et le bocal pré-rempli.                                                                                                                                                                                                                                                                                                                             |

Trois réponses de Thomas s'écartent du brief et des recommandations :
- **D-125** : le stock consommé n'est **pas** une fonction pure, contrairement à ce que prévoyait le brief ; c'est l'agent qui calcule ;
- **D-127** : pas de copie de la séance dans Convex ;
- **D-128** : les commandes ne passent pas par un pré-filtre local, elles passent toutes par le modèle.

Les minuteurs restent déterministes, car c'est l'app qui les exécute.

## Ce que montrent les données de `dev` (lecture seule, 2026-11-20)

- Tous les minuteurs (`timerSec > 0`) ont un `timerTag`. Les départs prévus sont cohérents.
- **Les postes sont du texte libre, et incohérents** : `toi`, `rice cooker`, `poêle`, `casserole`, `four`, `cocotte` (dessinée en `pan` dans `redLentilCoconut`), `frigo`, et `vous` dans `lemonPoppySeedCake`. C'est ce qui a mené à D-129.
- `meals` vaut 1 partout, sauf les quiches (3), `redLentilCoconut`, `roastSweetPotato`, `sweetPotatoGratin` et `sweetPotatoSoup` (2), et les desserts (4 à 6 parts, `notADish`).
- Les portions sont légères pour Thomas : 75 g de riz, 120 g de pâtes ou 80 g de lentilles par repas.

## Recommandations techniques (non soumises à Thomas, à corriger si besoin)

### Le chef d'orchestre

Il est porté dans `src/features/cook/logic/schedule.ts`. Le chemin `features/plat/conductor` du handoff date d'avant la structure actuelle.

`schedule()` est repris de handoff/docs/07 §1, avec ces corrections :
- **un minuteur arrêté reste dans la séance** (`stoppedAt`, sa fin devient `stoppedAt`). La maquette le supprimait, et `schedule()` oubliait alors que l'étape avait démarré : le plan revenait en arrière ;
- **+1 min et les corrections se comptent à part.** Chaque minuteur garde `start`, `durationSec` (celle de la recette au moment où il tourne) et `addedSec`, et `end = start + durationSec + addedSec`. Un recalage (D-128) remplace `durationSec` sans perdre les minutes ajoutées ;
- **la séance travaille sur une copie des étapes**, prise au lancement. Quand l'agent corrige la recette en cours, l'app remplace cette copie :
  - si le nombre d'étapes est le même, les minuteurs suivent leur étape par son numéro ;
  - sinon, ils suivent leur `timerTag` ;
  - un minuteur dont l'étape a disparu tourne jusqu'au bout tel quel ;
- **le nombre de repas ne multiplie jamais les temps** (D-124).

Cas de test Jest :
1. Rien ne démarre : `ready` vaut l'heure prévue.
2. Le minuteur 1 lancé 2 min en retard : tout glisse de 2 min.
3. +1 min sur le chemin critique : `ready` prend +1 min ; hors du chemin critique, rien ne change.
4. L'étape en cours ouverte en avance : son départ devient `now`, ce qui peut rattraper du retard.
5. Un minuteur arrêté : son départ fait toujours foi, et sa fin devient l'arrêt.
6. Un recalage après une correction de durée, avec +1 min déjà ajoutée.
7. Deux minuteurs en parallèle sur deux postes : `ready` est le plus tard des deux.

### La séance (D-127)

- C'est une fonction pure `cookSession.ts`, une suite d'actions : lancer, changer d'étape, lancer, ajouter, arrêter et relancer un minuteur, appliquer une correction, terminer, abandonner. Elle est testée en Jest.
- Son état : `recipeKey`, `meals`, la copie des étapes, `t0`, l'étape en cours, `entered` (le moment d'entrée dans les étapes sans minuteur), et les minuteurs par étape (`start`, `durationSec`, `addedSec`, `stoppedAt`, `doneAt`, `notificationId`).
- Elle est écrite dans MMKV à chaque action. Au lancement, l'app la relit ; si elle existe, le plat cuisiné revient au centre avec ses pastilles.
- Une séance sans minuteur en cours et sans action depuis 12 h est oubliée. C'est un garde-fou : une séance laissée ouverte un soir ne doit pas bloquer le plat le lendemain.
- L'étape en cours part dans le contexte de chaque appel à l'agent (D-085) : la recette, le numéro et le texte de l'étape, les minuteurs avec leur temps restant.

### Les notifications et l'alarme (D-127)

Nouveaux modules natifs : `expo-notifications` et `expo-keep-awake`. La release locale suffit (D-120).

**Canal Android dédié aux minuteurs** :
- son identifiant porte une version, par exemple `cook-timers-v1`, parce que le son d'un canal ne change plus après sa création. La phase des sons (D-117) créera un `v2` ;
- importance maximale, son d'alarme système (usage audio « alarme »), vibration franche ;
- il doit passer Ne pas déranger : cela demande l'accès « Ne pas déranger », accordé par Thomas une fois dans Android, et la réalisation dit où.

**À vérifier au début de l'étape, ne pas le supposer :**
- ce qu'`expo-notifications` sait faire sur la version d'Android du Pixel :
  - permission d'alarme exacte (`SCHEDULE_EXACT_ALARM` ou `USE_EXACT_ALARM`) ;
  - usage audio « alarme » ;
  - passage de Ne pas déranger ;
  - son répété jusqu'au toucher ;
  - écran plein si verrouillé.
- Si un de ces points manque, **la session s'arrête et demande à Thomas** avant d'ajouter une librairie ou un module natif.

**Permissions** : notifications et alarme exacte sont demandées au premier minuteur lancé.

**Fonctionnement** :
- une notification est programmée par minuteur à sa fin. Elle est reprogrammée à +1 min et au recalage, et annulée à l'arrêt ;
- au premier plan, quand un minuteur finit :
  - le liquide du minuteur pulse ;
  - l'alarme sonne et vibre ;
  - le bandeau dit « C'est prêt : riz. » (fr et en) ;
  - un toucher pendant qu'une alarme sonne la fait seulement taire, quelle que soit l'étape à l'écran : il ne lance pas le minuteur de l'étape en cours ;
- **toucher la notification** ouvre `cookeddev://cook?step=<n>` : la cuisine, sur l'étape de ce minuteur ;
- `expo-keep-awake` n'est actif que pendant que la vue cuisine est à l'écran, pas pour les pastilles du plat.

### La vue cuisine

- Route `/cook` dans `src/app/`, code dans `src/features/cook/` ; la matière, les visuels et la partition sont dans `src/ui/` et `src/engine/` (Biome, D-012).
- **La surface des gestes** (D-123) est tout l'écran, moins :
  - la zone de l'agent ;
  - les bords latéraux (gestes système de retour) ;
  - le bas de l'écran (geste système d'accueil). Les marges des gestes système viennent d'Android, comme la zone de dépôt de D-026.
- Les seuils sont dans `src/design/` : 60 px pour ←/→, 70 px pour ↑, 110 px pour ↓, 800 ms de maintien après 120 ms. Le maintien ne vaut que si un minuteur tourne.
- **Sans consigne** (D-123) :
  - un minuteur prêt à lancer est un anneau vide qui respire ;
  - un toucher pendant qu'il tourne, ou sur une étape sans minuteur, le fait frémir avec une vibration ;
  - au maintien, l'anneau de progression se remplit autour du minuteur.
- **Le bandeau** : « Étape 1/6 · prêt vers 20:11 », le titre du plat, et rien d'autre tant qu'il n'a rien à dire (D-073). Le retard (« +9 min ») ne s'affiche que s'il existe.
- **Les ingrédients de l'étape** sont dans la langue de la recette (D-053), avec leurs quantités pour le nombre de repas choisi (`ingredientLine`).
- **Les visuels**, au nombre de **neuf** avec `mixer` (pot, rice, pan, cooker, oven, board, bowl, plate, mixer), sont dessinés au trait en Skia :
  - un visuel s'anime quand le minuteur de son étape tourne, et se fige sinon (« les animations se figent quand rien ne cuit ») ;
  - ils suivent D-040 : pause hors écran ou en arrière-plan, arrêt en mouvement réduit ;
  - une animation tourne en worklet, jamais par un état React à chaque image.
- **La partition** :
  - une ligne par poste (D-129), une barre par étape, la tête de lecture à maintenant, et « prêt vers » ;
  - elle se recalcule une fois par seconde, ce qui suffit pour des minutes. Le temps des pastilles suit le même rythme.
- Les messages montent du bas, au-dessus de l'agent, pour ne pas couvrir l'étape (handoff/docs/05).

### Les postes (D-129)

La liste proposée, à corriger par Thomas s'il en veut une autre :

| Clé          | Affichage                    |
| ------------ | ---------------------------- |
| `you`        | toi / you                    |
| `pot`        | casserole (et cocotte) / pot |
| `pan`        | poêle / pan                  |
| `oven`       | four / oven                  |
| `riceCooker` | rice cooker                  |
| `fridge`     | frigo / fridge               |

- `lane` devient `station` dans le schéma. Comme `dev` est en phase de développement, la migration se fait sans cérémonie (mémoire « dev phase, no ceremony »).
- `validateRecipe` ajoute ces règles :
  - le poste est dans la liste ;
  - `timerSec > 0` impose un `timerTag` ;
  - `plannedStartSec ≥ 0` ;
  - `workSec ≥ 0`.

### Le nombre de repas (D-124)

- Le champ `scalable: v.boolean()` est obligatoire, et c'est l'agent qui l'écrit (`writeRecipe`, `editRecipe`).
- La bulle « N repas » sous le noyau :
  - elle n'existe que si `scalable` vaut vrai ;
  - elle s'adapte à `notADish` : « parts » au lieu de « repas » ;
  - le nombre choisi vit avec le plat du moment (MMKV) et revient au nombre de la recette quand le plat change ;
  - pour TalkBack, c'est un élément réglable (`adjustable`, plus ou moins un repas).
- **L'arrondi** : `scaleQuantity` reste tel quel ; les pièces vont à la demi, parce que des recettes utilisent déjà ½ oignon ou ½ mozzarella. Recommandation de l'agent, non tranchée par Thomas : arrondir une pièce à l'entier **seulement quand le nombre de repas change et que la quantité de départ est entière** (3 œufs pour 2 repas ne deviennent pas 1,5 œuf pour 1).
- **Proposition de l'agent**, que Thomas lui a laissée (« je te laisse juger au cas par cas ») et que la réalisation applique sur `dev` à l'étape 0 :

  | Recette                                                                                                                              | `scalable`      | Repas    | Quantités (pour ce nombre de repas)                                                        |
  | ------------------------------------------------------------------------------------------------------------------------------------ | --------------- | -------- | ------------------------------------------------------------------------------------------ |
  | `coconutCurryChicken`                                                                                                                | oui             | **2**    | riz 200 g, poulet 2, lait de coco 40 cl, oignon 1, curry 2 c. à café                       |
  | `honeySoyChicken`                                                                                                                    | oui             | 1        | riz **100 g**                                                                              |
  | `riceChickenLeeks`                                                                                                                   | oui             | 1        | riz **100 g** (150 g aujourd'hui, c'est beaucoup pour un repas)                            |
  | `chorizoCreamPasta`                                                                                                                  | oui             | 1        | pâtes **150 g**, chorizo **80 g**                                                          |
  | `creamyCheesePasta`, `stretchyMozzaPasta`, `roastTomatoPasta`                                                                        | oui             | 1        | pâtes **150 g**                                                                            |
  | `lentilsSausages`                                                                                                                    | oui             | 1        | lentilles **100 g**                                                                        |
  | `redLentilCoconut`                                                                                                                   | oui             | 2        | saucisses **4** (2 par repas)                                                              |
  | `mozzaToastie`                                                                                                                       | oui             | 1        | pain de mie **4 tranches**, mozzarella 1, crème 4 c. à soupe, parmesan 30 g (deux croques) |
  | `steakGreenBeans`, `chickenNoodles`, `chickenFriedRice`, `roastSweetPotato`, `sweetPotatoSoup`                                       | oui             | inchangé | inchangées                                                                                 |
  | `quicheLorraine`, `zucchiniQuiche`, `sweetPotatoGratin`, `lemonPoppySeedCake`, `tiramisu`, `tiramisuSpeculoos`, `strawberryTiramisu` | **non** (moule) | inchangé | inchangées                                                                                 |

### Le stock consommé (D-125)

- Une action Convex `agent:finishCooking` (`purpose: "cooking"` dans `agentCalls`). Elle reçoit :
  - la recette et le nombre de repas ;
  - les ingrédients mis à l'échelle ;
  - les items `have` chez toi qui correspondent, avec leur `clientId`, leur quantité et leur réserve.
- Elle rend des actions `finished` et une **nouvelle action `setLevel`** (produit, nouvelle quantité entre 0 et 1), qui baisse un niveau ou la taille d'une bulle. Une réserve qui tombe à 0 suit D-028.
- La consigne de l'agent : il juge au cas par cas, et ne touche pas à un ingrédient qu'il ne voit pas chez toi.
- Les actions passent par les outils et le journal existants (`agentActions`, `requestId`). La goutte de retour annule tout.
- La même action écrit `lastCookedAt` (D-127).
- **Hors ligne** (D-125) : aucun appel. Le bandeau dit en rouge « Pas de réseau : je n'ai rien retiré du stock. » (texte fr et en à finaliser).
- La goutte de retour de cet appel ne vit qu'en ligne, comme toute action de l'agent. La bulle des restes, elle, s'écrit par la file hors ligne des items (D-005).
- L'ordre à la fin :
  1. ← sur la dernière étape ;
  2. l'appel part ;
  3. le bocal s'affiche en même temps ;
  4. la réponse de l'agent arrive au bandeau quand elle est prête (« Poulet et crème finis, un peu moins de riz. ») ;
  5. au bout de 1,6 s sans toucher, le bocal se valide, la bulle des restes part au frigo, et l'écran revient au plat.

  Il ne reste qu'une goutte de retour, celle de l'agent. Une bulle des restes en trop se finit comme toute bulle.

### Les restes (D-126)

- `items` gagne `leftoverOf` (la clé de la recette) et `portions`, tous deux optionnels :
  - le nom affiché « Restes de {nom court} » est fabriqué à l'affichage (fr et en) ;
  - la couleur est l'`aura` du plat ;
  - l'endroit est le frigo ;
  - `expiresAt` = J+2 ;
  - `source: "recipe"`, et le pourquoi est « cuisiné le 21/11 » (D-033).
- Ce n'est pas un produit : la bulle ne compte pas comme ingrédient dans le deck, et l'agent la voit dans le contexte des items.
- Le bocal est réglable de 0 à `meals` portions. Pour TalkBack, c'est un élément réglable, avec une action « garder ».

### L'agent en cuisine (D-128)

Nouvelles actions dans `actionSchema` :
- `cook` : une recette et un nombre de repas (`nullable`). Il ouvre la cuisine, comme « pour 2 repas » ou « on fait le curry » ;
- `cookCommand` : une commande parmi `next`, `previous`, `startTimer`, `addMinute`, `stopTimer`, `exit`, `finish`, avec un `timerTag` (`nullable`) pour « lance le riz ».

L'app les exécute avec la même fonction que les gestes. Une commande impossible (« arrête » sans minuteur en cours) se dit au bandeau, sans erreur rouge.

Le reste :
- `editRecipe` en cuisine vise par défaut la recette en cours (D-085). L'app applique la correction à la séance (copie des étapes, puis recalage, D-128) dès que la recette mise à jour arrive par Convex ;
- en cuisine, le voile (D-112) couvre la cuisine, et les minuteurs continuent derrière ;
- une commande dite coûte un appel, environ 0,01 € et 3 s (D-119). À surveiller dans `agentCalls` ; c'est assumé par D-128.

### L'accessibilité (D-059)

Une fonction pure `cookA11y.ts` produit les actions de la vue cuisine :
- étape suivante ;
- étape précédente ;
- lancer le minuteur ;
- +1 min ;
- arrêter le minuteur ;
- sortir ;
- terminer.

Les autres éléments ont aussi leurs actions :
- les pastilles du noyau : « reprendre la cuisine » ;
- la bulle des repas : réglable ;
- le bocal : réglable, « garder ».

Un test Jest vérifie que chaque geste a son action, et que chaque libellé existe en fr et en.

## Plan de réalisation

L'ordre est fait pour livrer tôt ce qui est risqué (l'alarme) et attendre la maquette (D-130) seulement là où elle sert. **Les étapes 0 à 4 ne dépendent pas de la maquette** ; les étapes 5 et 6 l'attendent.

Chaque étape se termine par Biome, `tsc`, Jest verts, un commit `[FEAT]`/`[FIX]`/`[UPDATE]` en français, et un push (D-014).

### Étape 0 — Données et schéma (D-124, D-126, D-129)

- `recipes` :
  - `lane` devient `station` (liste fermée) ;
  - ajout de `scalable` ;
  - nouvelles règles dans `validateRecipe` ;
  - la consigne et les schémas zod de l'agent (`writeRecipe`, `editRecipe`) écrivent `station` et `scalable`.
- `items` : `leftoverOf`, `portions`.
- Migration des 22 recettes de `dev` : postes, `scalable`, puis la table des quantités ci-dessus. `demoRecipes` est mis au même format.
- `scaleQuantity` : si Thomas valide la recommandation, une pièce entière mise à l'échelle s'arrondit à l'entier ; ½ oignon reste ½.
- **Critères** :
  - Jest : `validateRecipe` (poste hors liste refusé, minuteur sans nom refusé, `scalable` manquant refusé) et `scaleQuantity` (½ mozzarella reste ½ au nombre de repas de la recette) ;
  - une requête sur `dev` : aucune recette refusée par la nouvelle validation.

### Étape 1 — Le chef d'orchestre et la séance (D-122, D-123, D-127, D-128)

- `schedule.ts` et `cookSession.ts`, purs.
- La persistance MMKV de la séance, et l'oubli après 12 h sans minuteur en cours.
- **Critères Jest** :
  - les 7 cas de `schedule()` ;
  - la séance : lancer, changer d'étape, arrêter puis relancer (la goutte de retour), +1 min, recalage par une correction (même nombre d'étapes, puis un autre nombre), terminer, abandonner ;
  - le refus de changer de plat avec un minuteur en cours.

### Étape 2 — La vue cuisine (D-122, D-123)

- La route `/cook`, l'entrée depuis le noyau (toucher, tirer vers le bas), la sortie par ↓ et par le retour Android.
- Le fond d'aura, le bandeau, l'étape, les ingrédients à l'échelle, l'étape suivante avec son heure.
- La surface des gestes, avec ses exclusions, l'haptique et `expo-keep-awake`.
- Les pastilles autour du noyau, et le toucher qui reprend la cuisine.
- `cookA11y`.
- **Critères** :
  - Jest : `cookA11y` ;
  - sur le Pixel :
    - chaque geste fait ce qu'il dit ;
    - un ← parti du bord fait le retour Android ;
    - un ↑ parti du bas fait l'accueil, sans ajouter de minute ;
    - l'écran reste allumé 10 min en cuisine ;
    - les pastilles décomptent sur le plat.

### Étape 3 — Minuteurs, notifications et alarme (D-123, D-127)

- Commencer par la **vérification** d'`expo-notifications` décrite plus haut. Si un manque apparaît, **s'arrêter et demander à Thomas**.
- Le canal `cook-timers-v1`, les permissions, la programmation, la reprogrammation et l'annulation.
- L'alarme au premier plan.
- La notification touchée qui ramène sur l'étape.
- Plusieurs minuteurs à la fois.
- La goutte de retour après un arrêt.
- **Critères sur le Pixel** :
  - un minuteur de 20 min lancé, écran verrouillé, téléphone posé (Doze), sonne **à l'heure** (à moins de 5 s près) ;
  - il sonne en silencieux et en Ne pas déranger, jusqu'au toucher ;
  - toucher la notification rouvre la cuisine sur la bonne étape ;
  - l'app tuée pendant un minuteur : il sonne quand même, et la séance revient au relancement ;
  - deux minuteurs en même temps sonnent chacun.

### Étape 4 — Les visuels et la partition (D-121)

- Les neuf visuels au trait en Skia, animés seulement quand leur minuteur tourne.
- La partition : les lignes par poste, les barres, la tête de lecture, « prêt vers ».
- Les pauses et le mouvement réduit (D-040).
- **Critères** :
  - on compare à la main avec `handoff/screens/05-cuisine-etape.png` et `06-cuisine-minuteur.png` ;
  - 120 Hz sans image perdue pendant un minuteur ;
  - les visuels sont figés quand rien ne cuit (relevé à l'écran-banc ou au compteur d'images).

### Étape 5 — La bulle des repas (D-124), après la maquette (D-130)

- La bulle sous le noyau, ↑ / ↓, figée en cuisine, réglable pour TalkBack.
- **Critères** :
  - Jest : l'action d'accessibilité ;
  - sur le Pixel :
    - le curry-coco montre « 2 repas » ;
    - ↑ passe à 3 et les quantités de la cuisine suivent ;
    - la quiche n'a pas de bulle ;
    - la bulle n'est pas confondue avec l'arc des gouttes ni avec ↓.

### Étape 6 — La fin : stock et restes (D-125, D-126), après la maquette (D-130)

- `agent:finishCooking` et l'action `setLevel`, `lastCookedAt`.
- Le bocal pré-rempli, la bulle « Restes de … ».
- Le message hors ligne en rouge.
- **Critères** :
  - Jest : le schéma de `setLevel` et l'item des restes (fonction pure de création) ;
  - sur le Pixel :
    - finir le curry pour 2 retire ce qu'il faut, dit au bandeau, et la goutte de retour annule ;
    - le bocal montre 1 portion ;
    - la bulle des restes est au frigo, de la couleur du plat, « à finir » à J+2 ;
    - en mode avion, rien n'est retiré, le bandeau le dit en rouge, et les restes rejoignent quand même le frigo.

### Étape 7 — L'agent en cuisine (D-128)

- Les actions `cook` et `cookCommand`, et leur exécution par l'app.
- L'étape en cours dans le contexte de l'agent.
- La correction de recette appliquée à la séance, avec le recalage.
- **Critères** :
  - Jest : l'exécution d'un `cookCommand` par la séance (fonction pure) ;
  - sur le Pixel :
    - « suivant », « lance le riz », « +1 min », « arrête » agissent ;
    - « on fait le curry pour 2 repas » ouvre la cuisine pour 2 ;
    - « c'est plutôt 25 min » pendant le minuteur du riz recale sa fin et « prêt vers » ;
    - une question (« je mets le couvercle ? ») reçoit une réponse au bandeau.

### Étape 8 — Fin de phase

- La mesure de chauffe : 10 min en cuisine avec un minuteur en cours et des gestes, comparée à la référence de D-040. Elle est non bloquante, dans l'esprit de D-118.
- La checklist manuelle ci-dessous, cochée par Thomas.
- Le bilan `docs/bilans/phase-4-realisation.md`.
- La release locale de Cooked dev installée sur le Pixel (D-120). Pas de `prod`.

## Checklist manuelle de fin de phase (D-013)

Sur Cooked dev en release locale, sur le Pixel 11 Pro :

**Entrer et sortir**
- [ ] Toucher le noyau ouvre la cuisine ; le tirer vers le bas aussi.
- [ ] ↓ depuis le vide et le retour Android ramènent au plat ; il n'y a pas de point en cuisine.
- [ ] Sorti avec un minuteur en cours : des pastilles décomptent autour du noyau, et toucher le noyau reprend à la bonne étape.
- [ ] Pousser le plat ou appeler un autre plat avec un minuteur en cours : refusé (frémissement, vibration).
- [ ] Sorti sans minuteur, puis un autre plat appelé : la séance est abandonnée, et le stock n'a pas bougé.

**Gestes**
- [ ] ← et → changent d'étape ; ← sur la dernière étape termine.
- [ ] Toucher lance le minuteur.
- [ ] Maintenir 800 ms l'arrête, avec l'anneau ; la goutte de retour le relance là où il en était.
- [ ] ↑ ajoute 1 min, et « prêt vers » se recale.
- [ ] Aucune consigne de geste écrite.
- [ ] Un glissé parti du bord de l'écran fait le retour Android, sans changer d'étape.
- [ ] Un ↑ parti du bas fait l'accueil, sans ajouter de minute.
- [ ] Chaque geste vibre franchement.

**Minuteurs**
- [ ] Un minuteur de 20 min, écran verrouillé, sonne à l'heure.
- [ ] Il sonne en silencieux, puis en Ne pas déranger, jusqu'au toucher.
- [ ] Toucher la notification ouvre la cuisine sur l'étape du minuteur.
- [ ] Deux minuteurs en parallèle sonnent chacun.
- [ ] L'app tuée pendant un minuteur : l'alarme sonne, et la séance revient au relancement.
- [ ] L'écran ne s'éteint pas en vue cuisine ; il s'éteint normalement sur le plat.

**Repas, stock, restes**
- [ ] Le curry-coco montre « 2 repas » sous le noyau ; ↑ / ↓ le règlent ; les quantités de la cuisine suivent ; le nombre est figé en cuisine.
- [ ] La quiche n'a pas de bulle des repas.
- [ ] Fin du curry pour 2 : le stock retiré est dit au bandeau, et la goutte de retour l'annule.
- [ ] Le bocal arrive avec 1 portion et se valide seul.
- [ ] « Restes de Curry-coco » est au frigo, de la couleur du plat, à finir à J+2.
- [ ] En mode avion à la fin : rien n'est retiré, et le bandeau le dit en rouge.

**Agent**
- [ ] Dits en maintenant l'agent : « suivant », « lance le riz », « +1 min », « arrête », « sortir », « c'est fini ».
- [ ] Sur le plat, « on fait le curry pour 2 repas » ouvre la cuisine pour 2.
- [ ] « C'est plutôt 25 min » pendant le minuteur du riz recale sa fin, et la recette est corrigée pour la fois suivante.
- [ ] Une question du moment reçoit une réponse au bandeau.

**Visuels et sobriété**
- [ ] Les neuf visuels se dessinent ; ils ne s'animent que quand leur minuteur tourne.
- [ ] La partition montre une ligne par poste, la tête de lecture avance, et « prêt vers » est juste.
- [ ] Mouvement réduit d'Android : tout est figé.
- [ ] Chauffe en cuisine mesurée et rapportée au bilan.
- [ ] Comparaison à la main avec les captures 05 et 06.

## Questions encore ouvertes

- **Un portail de l'agent pendant un minuteur** : D-122 refuse de changer de plat tant qu'un minuteur tourne, mais une recette écrite ou corrigée par l'agent arrive au centre par le portail (D-085). Deux choix : le portail attend la fin de la séance, ou il est refusé comme le reste. C'est à trancher en réalisation, avec Thomas.

- **L'alarme d'`expo-notifications`** : son répété, passage de Ne pas déranger, écran plein. Si elle ne suffit pas, Thomas choisit entre une librairie, un petit module natif, ou une alarme moins insistante. La question se pose à l'étape 3, pas avant.
- **`lastCookedAt` hors ligne** : avec D-125, il ne s'écrit pas si la cuisine finit sans réseau. C'est sans effet aujourd'hui ; à revoir quand la variété (D-048) l'utilisera.
- **Les restes et le deck** : le handoff proposait les restes « le lendemain midi ». Rien ne change sur le plat dans cette phase (D-126). C'est à cadrer avec la mémoire des goûts.
- **Le coût des commandes dites** (D-128) : environ 0,01 € par « suivant ». À relire dans `agentCalls` à la fin de la phase. Si c'est gênant, la course avec la transcription du téléphone (refusée ici) reste possible.
- **La liste des postes** (D-129), **la table des quantités** (D-124) et **l'arrondi des pièces** sont des propositions de l'agent. Thomas les corrige s'il le souhaite, en début de réalisation.
- **La place de la bulle des repas** sous le noyau, avec l'arc des gouttes (D-104), sera tranchée par la session de maquettage (D-130).

## Ce que l'orchestrateur doit mettre à jour

**Roadmap :**
- **Phase 4** : la séance sur le téléphone (pas de `cookSessions`), le stock consommé calculé par l'agent, la bulle des repas sous le noyau, l'alarme qui passe le silencieux, les postes en liste fermée, les commandes de cuisine comprises par le modèle (D-122 à D-130).
- État : « décidée, maquettage à lancer (D-130), puis réalisation ».
- La ligne « Plat en Phase 2 » (D-056, le noyau qui frémit) est remplacée par l'entrée en cuisine (D-122).
- La ligne « Recettes » : `scalable` et les postes.

**Méthode** : une **session de maquettage** (D-130), avant les étapes 5 et 6 de la réalisation, pour la bulle des repas sous le noyau et le bocal pré-rempli. Un seul sous-agent Sonnet, sans boucle de captures. Les étapes 0 à 4 peuvent avancer en parallèle.

**`CLAUDE.md` §3 (grammaire), à ajouter :**
- en cuisine, les gestes se font sur tout l'écran : ←/→ étapes, toucher = lancer, maintenir 800 ms = arrêter, ↑ = +1 min ;
- ↓ sort et ne termine jamais ;
- pas de point de navigation en cuisine ;
- une bulle de réglage (repas, bocal) se tire ↑ / ↓ ; le geste part d'une bulle, pas du vide.

**`CLAUDE.md`, la phrase sur les minuteurs** (« aucun minuteur ne dépend du modèle ») :
- préciser que le modèle peut comprendre une commande de cuisine, mais que l'app l'exécute et calcule les temps (D-128) ;
- préciser qu'un minuteur fini est une alarme (D-127).

**Glossaire :**
- cuisine (`cook`) ;
- séance (`cookSession`) ;
- chef d'orchestre (`schedule`) ;
- poste (`station`, remplace `lane`) ;
- partition (`score`, nom à confirmer en réalisation) ;
- minuteur (`timer`) et alarme ;
- pastilles des minuteurs (`timerPills`) ;
- se multiplie (`scalable`) ;
- restes (`leftoverOf`, `portions`) ;
- commandes de cuisine (`cook`, `cookCommand`) ;
- baisser un niveau (`setLevel`).

## Après les maquettes : vérification et quatre réponses de Thomas (2026-11-24)

La session de maquettage (`docs/bilans/phase-4-maquettes.md`, D-130) a changé D-123, D-125 et D-126. Thomas a demandé à cette session de vérifier qu'il ne reste rien à trancher. Les décisions des maquettes sont consignées en D-132 à D-135 ; les quatre réponses ci-dessous le sont en **D-136**.

### Les quatre réponses (Thomas, 2026-11-24)

| Sujet                                              | Options                                                       | Décision                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Comment un reste-ingrédient entre dans une recette | c'est un produit · un champ sur l'item                        | **C'est un produit.** L'agent crée une fois un produit « Poulet curry-coco (reste) », « Patates sautées », au frigo, avec sa couleur ; la bulle des restes porte sa clé ; une recette le nomme comme tout ingrédient.                                                                                  |
| La recette composée autour d'un reste-ingrédient   | gardée et liée au reste · éphémère                            | **Éphémère** : elle disparaît quand le reste est fini ou jeté ; l'agent en recompose une à chaque fois.                                                                                                                                                                                                |
| Les restes « plat entier » dans le classement      | comme un produit à sauver · toujours au centre · un satellite | Ses mots : « au centre si ça urge vraiment ou qu'on en a pas mangé le repas juste avant (ça ira sûrement avec mémoire ce 2ème critère), sinon satellite, fin comme une recette classique avec ingrédient à finir quoi ». Le second critère attend la phase de la mémoire.                              |
| Quand dire « il reste du poulet mais plus de riz » | à l'écran de fin · plus tard seulement                        | **À l'écran de fin** : parler à l'agent termine la cuisine avec cette précision, dans le même appel que le stock et les restes. Plus tard, depuis n'importe où, l'agent peut encore changer un reste. Les portions sont celles de la bulle ; l'agent estime seulement la conservation (précise D-135). |

### Ce que la vérification a trouvé, point par point

- **D-122 (séance gardée, plat poussé)** face à l'écran de fin : rien ne change. L'écran de fin fait partie de la séance. ↓ depuis le vide ou le retour Android ramène au plat avec la séance gardée ; toucher le noyau revient en cuisine, sur la dernière étape. Pousser le plat sans minuteur en cours abandonne la séance : rien n'est retiré, et aucun reste n'est noté.
- **Un minuteur qui tourne encore à la confirmation** (le « repos » d'une quiche) : recommandation, confirmer la fin annule ses alarmes.
- **D-125 (stock consommé)** : le message rouge hors ligne disparaît (D-134) ; l'étape 6 du plan n'a plus de critère en mode avion.
- **D-127 (séance sur le téléphone)** : MMKV reste nécessaire, pour l'app tuée (pas pour le hors ligne). Les alarmes sont locales de toute façon. Rien d'autre ne change.
- **D-126 (restes)** est remplacé par D-133 et D-135 : plus de bocal, plus de J+2 fixe, nom « Restes de poulet curry-coco ».
- **Une seule séance à la fois** (D-122) vaut aussi pour « réchauffer » : toucher des restes pendant une séance avec minuteur en cours est refusé (frémissement, vibration).

### Recommandations techniques (à corriger si besoin)

- **Le schéma des restes**, avec la réponse « c'est un produit » :
  - chaque reste a un **produit**, plat entier compris : `leftoverOf` (la clé de la recette, facultative pour des patates sautées sans recette) passe **sur le produit**. Un champ `leftover: true` l'écarte des suggestions de la saisie et du magasin ;
  - l'**item** garde `portions` et gagne `leftoverKind` (`dish` ou `ingredient`), qui dépend de chaque fois (avec ou sans riz) ; l'agent peut le changer plus tard ;
  - le pas de réchauffage (texte, `timerSec`, `visual`, `heat`) est écrit par l'agent sur l'item, dans l'appel de fin. Toucher les restes ouvre donc une cuisine d'une étape tout de suite, sans attendre l'agent ;
  - cela modifie D-126 et D-135, qui mettaient `leftoverOf`, le nom et la couleur sur l'item.
- **La recette éphémère** porte la clé du produit du reste (`forLeftover`, par exemple). Elle est effacée côté Convex quand plus aucun item `have` de ce produit n'existe. Ce n'est pas une suppression demandée à l'agent : D-081 (confirmation) ne s'applique pas. Le classement ne la propose que si le reste est chez toi.
- **Le classement** (`deck.ts`) : un reste « plat entier » est une recette dont le seul ingrédient est le produit du reste, avec l'échéance de son item. Il passe donc au centre quand il est à finir vite, comme un plat qui sauve un produit orange (D-048), sinon il se classe comme les autres. Jest : un reste urgent passe au centre ; un reste qui ne l'est pas reste satellite derrière un plat qui sauve un produit orange.
- **Réchauffer puis manger** : ← sur l'unique étape revient au plat, les restes au centre ; tirer le noyau vers l'agent vaut « mangé » et retire les portions de la bulle, en local, sans appel.

### Encore ouvert, hors de la Phase 4

- **« Sans réseau = panne » au-delà de la cuisine** : ce que cela change à D-005 (file hors ligne), D-084 (saisie hors ligne) et D-092 (marque hors ligne). La session de maquettage a posé 5 scénarios à Thomas, sans réponse. Pour la Phase 4, il suffit de ne plus écrire de branche hors ligne pour la cuisine.
- **Le plat cuisiné écarté du centre**, et le critère « pas mangé au repas juste avant » : phase de la mémoire.
