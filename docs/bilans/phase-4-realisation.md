# Bilan de la session de réalisation — Phase 4 (la cuisine, le chef d'orchestre, les restes, et la 4B)

Session du 2026-11-24 au 2026-11-25. Elle a ouvert la réalisation par une mini-interview de Thomas (D-144 à D-146), consigné D-147 à la demande de la session de décision de la 4B, posé la question de l'alarme au point d'arrêt de l'étape 3 (D-148), puis réalisé les étapes 0 à 7 du plan, 2b et 6b comprises. Chaque étape est commitée et poussée sur `main`, avec Biome, `tsc` et Jest verts (363 tests à la fin).

La session a continué du 2026-11-26 au 2026-11-30 avec Thomas sur le Pixel : quatre essais, D-149 à D-159, les défauts ouverts, la relecture du coût, la mesure de chauffe et la checklist passée par adb. La dernière release de Cooked dev est installée sur le Pixel (commit 231b2d9) ; 379 tests à la fin.

**Fait :**
- la relecture du coût des appels (plus bas) : 0,36 € sur la phase, 2,90 € en novembre sur 10 € ;
- la chauffe en cuisine : +5,9 °C pour une référence de +5,0 °C, aucune image perdue ;
- 32 cases de la checklist sur 41, vues sur le Pixel par adb, dont l'alarme écran verrouillé et app tuée, entendue par Thomas.

**Ce qui attend Thomas** (9 cases de la checklist, celles qu'adb ne fait pas) :
- l'alarme en silencieux et en Ne pas déranger, deux minuteurs qui sonnent ensemble ;
- la voix elle-même (les commandes écrites marchent), et « c'est plutôt 25 min » ;
- le mouvement réduit, et les vibrations franches (le retour tactile du Pixel est au plus bas) ;
- les essais qui dépendent des données : un poisson pané à finir, des courgettes à finir sans base, Léger sur le tiramisu.

## Commits

| Étape | Commit    | Contenu                                                                                                                                                                           |
| ----- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | `6c4936c` | `station` en liste fermée, `scalable`, rôles, préparations et accords des produits ; `dev` migré (22 recettes, 18 produits, poisson pané, steak-haricots retirée) ; D-144 à D-147 |
| 1     | `07df417` | `schedule()` et la séance (`cookSession`), gardée dans MMKV, oubliée après 12 h                                                                                                   |
| 2     | `8b8cfc8` | la vue cuisine `/cook`, ses gestes, le liquide du minuteur, l'écran allumé, les pastilles autour du noyau, le plat verrouillé pendant un minuteur                                 |
| 2b    | `381a9f7` | les assemblages : `assembly.ts`, `family.ts`, le deck, jeter et son ombre, maintenir qui ajoute, `showAssembly`                                                                   |
| 3     | `48303d7` | les minuteurs en alarme (`expo-notifications`, D-148)                                                                                                                             |
| 4     | `c483910` | les neuf visuels en Skia et la partition                                                                                                                                          |
| 5     | `1385e7a` | la bulle des repas                                                                                                                                                                |
| 6     | `b266593` | l'écran de fin, `agent:finishCooking`, les restes au plat                                                                                                                         |
| 6b    | `a242035` | les idées de l'agent et la variante inventée                                                                                                                                      |
| 7     | `b431195` | l'agent en cuisine : `cook`, `cookCommand`, `prepTimer`, le recalage                                                                                                              |

## Ce qui est livré

**Données (étape 0).** `recipes.steps[].station` (`you`, `pot`, `pan`, `oven`, `riceCooker`, `fridge`) remplace `lane` ; `recipes.scalable` est obligatoire. Les produits gagnent `role` (`base`, `starch`, `vegetable`, `topping`), `preps` (plusieurs préparations, chacune avec ses étapes bilingues, sa quantité pour un repas, ses ingrédients en plus et ses humeurs) et `pairsWith`. `validateProduct` et `validateRecipe` les vérifient. Sur `dev` : les quantités de D-131, le poisson pané (`fishFingers`), les préparations de la table du bilan 4B, plus les patates (purée, sautées), les haricots (à l'eau, sautés ail et beurre) et les champignons à la crème. Une pièce entière s'arrondit à l'entier quand le nombre de repas change (D-131). Les données importées sont gardées dans les notes partagées (`phase-4-etape-0/`) pour la future session « populate ».

**Le chef d'orchestre et la séance (étape 1).** `src/features/cook/logic/schedule.ts` (`schedule`, `timerEnd`) et `cookSession.ts` (lancer, changer d'étape, écran de fin, lancer, +1 min, arrêter, relancer, acquitter, recaler). La séance vit dans MMKV (`cookSessionStore`).

**La vue cuisine (étape 2).** Route `/cook` (`CookScreen`, `CookPage`, `CookCanvas`, `CookBand` ; l'anneau `TimerRing` est remplacé par la bulle de l'étape, D-151) :
- les gestes de D-123 sur tout l'écran, hors bords système et zone de l'agent (`cookGestureOf`, `startsOnSystemEdge`) ;
- aucune consigne écrite ; un refus fait frémir le minuteur, avec une vibration ;
- le liquide du minuteur qui mène descend avec le temps restant, orange la dernière minute ;
- `expo-keep-awake` pendant la cuisine ;
- l'agent est là, avec son voile ;
- sur le plat : toucher ou tirer le noyau ouvre ou reprend la cuisine ; des pastilles décomptent autour du noyau (`TimerPills`) ; pendant un minuteur, le plat est verrouillé (pousser, humeur, satellite, maintien) et une recette de l'agent attend la fin de la séance (D-131).

**Les assemblages (étape 2b).** `src/features/dish/logic/assembly.ts` :
- `composeAssembly` : clé `assembly:steak.panFried+potatoes.mashed`, titre fr et en, couleurs, ingrédients pour un repas, Flemme et les humeurs des préparations ;
- `assemblySteps` : étapes entrelacées pour finir ensemble (D-140), chacune avec `fromProduct` ;
- `defaultAssembly`, `replacePart` (jeter, D-147), `addPart` (maintenir, D-147), `moodAssembly` (D-138, D-145), `proposedAssemblies` (D-139), `resolveAssemblyKey`.

Au plat : jeter une goutte d'assemblage la remplace, son ombre la ramène pendant 5 s, et lâchée sur l'agent elle revient. Maintenir le noyau ajoute un élément ; une humeur cherche d'abord dans la famille (`family.ts`). Pousser un assemblage pousse sa base (`pushKeyOf`). Taper une base propose son assemblage, et l'agent gagne `showAssembly`.

**L'alarme (étape 3, D-148).** `src/engine/timerAlarms.ts` : le canal `cook-timers-v1` (son par défaut en usage « alarme », `bypassDnd`, vibration) et une notification par minuteur à l'heure exacte (`delivery: 'alarmClock'`). `useTimerAlarms`, monté à la racine, fait suivre la séance au système (`alarmPlan`, pur). Au premier plan, une alarme qui sonne vibre jusqu'au toucher, n'importe où dans l'app, et ce toucher ne lance rien d'autre. Toucher la notification rouvre la cuisine sur l'étape de son minuteur. La goutte de retour relance un minuteur arrêté. Permissions Android : `USE_EXACT_ALARM`, `ACCESS_NOTIFICATION_POLICY`, `POST_NOTIFICATIONS`, `VIBRATE`.

**Les visuels et la partition (étape 4).** `stepVisuals.ts` et `StepVisual.tsx` : les huit visuels de la maquette traduits du SVG, plus le batteur. Ils s'animent en boucle à l'écran (D-151). La partition (`score.ts`, `CookScore.tsx`) a une ligne par poste, « toi » d'abord, et deux lignes pour deux éléments d'un assemblage au même poste.

**La bulle des repas (étape 5).** `MealsBubble`, `MealsBall` et `DISH.meals`, tels que la maquette 01 : tirer ↑ / ↓ par pas de 34 px, de 1 à 6, « parts » pour un dessert. Elle est figée pendant une séance, et TalkBack la lit comme un élément réglable.

**La fin (étape 6).**
- **L'écran de fin** (`EndScreen`, `EndStage`, `EndMatter`) : le noyau en verre au niveau restes ÷ repas, les ingrédients en arc par leur nom, la bulle des restes de 0 au nombre de repas, réglée à repas − 1. Tirer le noyau vers l'agent confirme ; le toucher revient en cuisine.
- **Un seul appel**, `agent:finishCooking` (`convex/agent/finish.ts`, `tools.finishWrite`) : l'agent juge le stock (fini, ou un niveau plus bas) et les restes (plat entier ou ingrédient, rôle, nom, couleur, conservation, réchauffage). Tout entre dans une seule entrée du journal, et `lastCookedAt` est écrit pour une recette.
- **L'animation de rangement** : les finis plongent dans l'agent, ceux qui baissent rapetissent, les restes filent vers chez toi.
- **Les restes au plat** : un reste plat entier est un assemblage de sa seule base (`leftoverDishOf`), avec « Au frigo depuis 2 jours ». Le toucher le réchauffe ; ← sur l'unique étape revient au plat ; le tirer vers l'agent veut dire « mangé » (`corePull`, portions retirées en local). Un reste féculent ou légume chez toi va avec toute base.

**Les idées (étape 6b).** `itemsNeedingIdea` (pur), `useIdeas`, `items.claimIdea` (`ideaAskedAt`), et le chemin `agent:recipe` avec `idea` (`purpose: "idea"`, `ideaFor`, `forLeftover`). Une idée autour d'un reste s'efface quand il n'est plus chez toi (`convex/ephemeral.ts`). Le bandeau du plat dit « Une idée pour finir : courgettes. » tant qu'elle n'a pas été cuisinée. Maintenir sans variante, ou au bout du cycle, fait inventer une variante (`agent.invent`) ; TalkBack nomme cette action « nouvelle idée ».

**L'agent en cuisine (étape 7).** Le contexte de la cuisine part avec chaque phrase (`cookingContext`, écran `cook`). Les actions `cook`, `cookCommand` et `prepTimer` passent par `agentSession.cook`, et la commande s'exécute comme un geste (`runCookCommand`, pur). La séance se recale quand la recette ou une préparation change (`correctedSteps`). « C'est fini » ouvre l'écran de fin ; dit sur l'écran de fin, il termine avec la précision sur les restes.

## Écarts

- **L'alarme** sonne une fois, sans écran plein verrouillé (D-148) ; au premier plan, elle vibre jusqu'au toucher.
- **« Au frigo depuis x jours »** s'écrit à la place de l'accroche, droit, et non sur le cercle autour du noyau. Il n'est pas orange quand c'est à finir vite.
- **L'écran de fin** dessine ses gouttes en verre simple, sans le gluant du plat. L'agent ne gonfle pas au passage du seuil de confirmation.
- **Les pastilles du plat** sont posées à leur place fixe sur le haut du noyau ; elles ne suivent pas le noyau tiré.
- **La partition** se recalcule une fois par seconde, sans la transition de 700 ms des barres de la maquette.
- **Le batteur** (`mixer`) n'existe pas dans la maquette : il est dessiné dans le même esprit.
- **Une idée qui arrive pendant qu'on regarde le plat** peut prendre le centre tout de suite ; la recommandation du bilan 4B (attendre la donne suivante) n'est pas faite.
- **`claimIdea` pose `ideaAskedAt` avant l'appel** : si l'écriture échoue, l'idée n'est pas redemandée pour cet item.
- **L'agent écrit les accords** (`updateProduct.pairsWith`) et le temps d'une préparation (`prepTimer`), mais il ne crée ni ne corrige à la voix le rôle ou les étapes d'une préparation, ni ceux d'un produit qu'il complète (D-086).
- **« Arrête » dit à l'agent** arrête le minuteur sans la goutte de retour du geste.
- **La précision dite sur l'écran de fin** passe par la phrase comprise par l'agent (`cookCommand.note`), et non par l'audio envoyé tel quel à `finishCooking`.
- **Le produit d'un reste** est rangé au rayon épicerie, au frigo.
- **Une commande dite pendant que le plat est à l'écran** (la cuisine fermée) s'efface ; la cuisine seule exécute les commandes (`cookScreen.open`).
- **Les types de routes d'expo-router** (`.expo/types/router.d.ts`, ignoré par git) ont été complétés à la main pour `/cook` ; ils se régénèrent au prochain `expo start`.

## Décisions consignées

- **D-144** : plusieurs préparations par produit ; maintenir les parcourt ; les accords nomment le produit ; les préparations sont de l'édito. Le maintien est ensuite remplacé par D-147.
- **D-145** : les garnitures, un œuf sur un assemblage, à finir, à la voix ou avec Gourmand.
- **D-146** : une release sur le Pixel à chaque étape qui a des critères sur le Pixel.
- **D-147** : jeter une goutte la remplace, maintenir le noyau en ajoute une (tranché avec la session de décision 4B).
- **D-148** : `expo-notifications` pour l'instant, le module natif plus tard.
- **D-149** et **D-150** : après le premier essai sur le Pixel (maintenir sans variante, bulle des repas, titre en clair, accroche masquée).
- **D-152** : en cuisine, toucher ou maintenir la bulle pour le minuteur, toucher à droite ou à gauche pour changer d'étape ; une bulle vide sans halo.
- **D-153** : arrêter un minuteur l'annule ; le plan l'oublie et « prêt vers » ne recule plus.
- **D-157** : une idée par quart d'heure au plus ; une alarme vibre dix minutes au plus ; le rectangle gris venait d'adb.
- **D-156** : pas de règle pour un produit ; Gourmand n'ajoute une garniture que si sa préparation est marquée gourmande ; la garniture à finir rejoint toujours le plat par défaut, comme le légume (Thomas y est revenu le même jour).
- **D-155** : la couleur d'un plat est celle de son corps (le liquide, la bulle des repas, l'écran de fin, l'encre du titre) ; la partition ne bouge qu'à un geste.
- **D-154** : « dans 12 min » au lieu de « maintenant », la barre en cours à la couleur du plat, les repas se corrigent sur le plat, la bulle n'arrive plus en frémissant.
- **D-151** : en cuisine, le minuteur de l'étape est une bulle, le liquide est celui de l'étape à l'écran, les visuels s'animent en boucle, le plat s'ouvre par un portail, la page se resserre.

## Dette

1. **Le module natif de l'alarme** (D-148) : son répété jusqu'au toucher, écran plein verrouillé.
2. **L'agent et les préparations** : créer ou corriger à la voix le rôle et les étapes d'une préparation, et compléter un nouveau produit avec son rôle et ses préparations (D-086).
3. **L'idée qui attend la donne suivante** quand le plat est à l'écran ; et redemander une idée après un échec.
4. **« Au frigo depuis »** sur le cercle, en orange quand c'est à finir vite ; et le gluant de l'écran de fin.
5. **La goutte de retour d'un « arrête » dit.**
6. **`lastCookedAt` d'un assemblage**, et le plat cuisiné qui revient au centre : phase de la mémoire (D-133, D-140).
7. **Le coût de maintenir** : chaque bout de cycle invente une variante gardée (bilan 4B, questions ouvertes), à relire au bout de quelques semaines.

## Chauffe

Mesurée le 2026-11-30 sur la release installée, téléphone débranché et à température ambiante : 10 min en cuisine (`scene=cook`), un minuteur en cours tout du long, 42 cycles de gestes (toucher à droite et à gauche, ← et →, toucher la bulle du minuteur), puis un maintien qui l'arrête. Rapport : `docs/bench/heat-2026-11-30_2009.md`.

- **Température** : 27,3 °C → 33,2 °C, soit **+5,9 °C**, pour une référence de +5,0 °C (D-040). L'état thermique reste à 0.
- **Matière** : 73 220 images, aucune perdue, 125 images par seconde (8 ms au 99e centile).
- **Interface React Native** : 2,4 % d'images en retard, dans la fourchette des mesures du frigo (0,5 % à 3,9 %).

C'est 0,9 °C au-dessus de la référence, mais nettement sous les dernières mesures du frigo avec les boucles (+8 °C à +12 °C, `heat-2026-11-19` et `heat-2026-11-20`). La cuisine anime en continu le liquide de la page, le visuel de l'étape et la bulle du minuteur, et redessine la page chaque seconde pour le décompte. Rien à corriger dans cette phase (D-118, non bloquant). Si la chauffe gêne un soir de cuisine longue, la première piste est de ralentir le visuel en boucle de l'étape.

## Coût des appels

Relu dans `agentCalls` sur `dev` le 2026-11-29, depuis le début de la réalisation (24/11) : 17 appels, 0,36 €, tous réussis.

| Usage                        | Appels | Total   | Par appel | Latence moyenne | Entrée moyenne |
| ---------------------------- | ------ | ------- | --------- | --------------- | -------------- |
| fin de cuisine (`cooking`)   | 4      | 0,058 € | 0,015 €   | 5,3 s           | 4 500 jetons   |
| idée (`idea`)                | 8      | 0,212 € | 0,027 €   | 9,5 s           | 5 700 jetons   |
| réponse de l'agent (`reply`) | 5      | 0,088 € | 0,018 €   | 2,6 s           | 10 400 jetons  |

- **Les idées** : 0,21 € sur la phase, sous l'objectif du bilan 4B (moins de 1 €). Six des huit sont parties en 44 s le 25/11 (la rafale, corrigée par D-157).
- **La variante inventée** n'a plus d'appel à elle : maintenir n'appelle plus l'agent (D-149), elle ne vient que de la voix.
- **Le mois de novembre** est à 2,90 € pour 210 appels (dont 177 réponses), soit 29 % du budget de 10 € (D-008). 201 réussis sur 210.
- **Projection, usage normal** : un dîner cuisiné avec la fin et trois commandes dites coûte environ 0,07 € ; vingt dîners par mois, environ 1,40 € ; quelques idées par semaine, environ 0,50 € ; avec les réponses du quotidien, on reste nettement sous les 10 €.
- **À surveiller, pas urgent** : une réponse envoie environ 10 000 jetons, presque jamais servis par le cache (82 000 jetons en cache sur 1,5 million en tout). Si les réponses se multiplient, mettre le début fixe de la consigne en cache est la première économie.

## Checklist manuelle (à cocher par Thomas sur le Pixel)

**Avant :** accorder à Cooked dev l'accès « Ne pas déranger » (Paramètres → Applications → Accès spéciaux des applis → Accès « Ne pas déranger »), puis **forcer l'arrêt de l'app et la relancer** : Android n'applique le passage de Ne pas déranger qu'à un canal créé ou mis à jour après l'accès. Accepter les notifications au premier minuteur. Pour vérifier : `adb shell dumpsys notification | grep -A5 cook-timers-v1`.

**Entrer et sortir**
- [x] Toucher le noyau ouvre la cuisine par un portail à la couleur du plat ; le tirer vers le bas aussi ; au retour, le plat reprend ses gestes.
- [x] ↓ depuis le vide et le retour Android ramènent au plat ; il n'y a pas de point en cuisine.
- [x] Sorti avec un minuteur en cours : des bulles décomptent sur le noyau, et toucher le noyau reprend à la bonne étape.
- [x] Pousser le plat, ou appeler un autre plat, avec un minuteur en cours : refusé (frémissement, vibration).
- [x] Sorti sans minuteur, puis un autre plat appelé : la séance est abandonnée, et le stock n'a pas bougé.

**Gestes**
- [x] ← et → changent d'étape ; ← sur la dernière étape ouvre l'écran de fin.
- [x] La bulle de l'étape, en haut à droite, est vide à sa durée, sans halo ; la toucher la remplit et elle descend ; la maintenir 800 ms ferme l'anneau autour d'elle et la vide ; la goutte de retour la relance là où elle en était.
- [x] Toucher à droite passe à l'étape suivante, à gauche à la précédente ; les glissés marchent toujours ; toucher la bulle d'une autre étape y mène sans rien lancer.
- [x] Une séance reprise longtemps après : « prêt vers » et le retard se recalent sur maintenant ; l'en-tête tient sur une ligne.
- [x] Le liquide de la page est celui de l'étape à l'écran : d'une étape à l'autre, il se verse ou se vide en douceur.
- [x] Le nom du plat tient sur deux lignes, il n'y a plus d'« ensuite », et « 250 g » ne se coupe pas.
- [x] ↑ ajoute 1 min, et « prêt vers » se recale.
- [x] Un glissé parti du bord fait le retour Android ; un ↑ parti du bas fait l'accueil.
- [ ] Aucune consigne écrite, et chaque geste vibre franchement.

**Minuteurs**
- [x] Un minuteur de 20 min, écran verrouillé, sonne à l'heure.
- [ ] Il sonne en silencieux, puis en Ne pas déranger ; au premier plan, l'app vibre jusqu'au toucher.
- [ ] Toucher la notification ouvre la cuisine sur l'étape du minuteur ; deux minuteurs sonnent chacun.
- [x] L'app tuée pendant un minuteur : l'alarme sonne, et la séance revient au relancement.
- [x] L'écran ne s'éteint pas en cuisine ; il s'éteint normalement sur le plat.

**Repas, fin, restes**
- [x] Le curry-coco montre « 2 repas » sous le noyau ; ↑ / ↓ le règlent ; les quantités de la cuisine suivent ; une séance lancée se corrige sur le plat, les temps ne bougent pas (D-154).
- [x] La quiche n'a pas de bulle.
- [x] L'écran de fin : le noyau à moitié pour un curry pour 2 ; la bulle règle les restes ; toucher le noyau revient en cuisine.
- [x] Tirer le noyau vers l'agent : le stock retiré est dit au bandeau, les ingrédients se rangent, les restes filent vers chez toi ; la goutte de retour annule tout.
- [x] « Restes de poulet curry-coco » est chez toi ; au plat, « Au frigo depuis… », toucher le réchauffe, le tirer vers l'agent le mange.

**Assemblages (4B)**
- [ ] Un poisson pané à finir : « Poisson pané, riz » au centre.
- [x] Des œufs à finir rejoignent l'assemblage par défaut, pas des œufs qui tiennent encore ; maintenir le noyau ajoute un élément (des courgettes, un œuf) (D-156).
- [x] Jeter la goutte du riz la remplace (pâtes, purée), et son ombre l'annule pendant 5 s.
- [x] Jeter la goutte de la base la remplace par une autre base ; lâcher une goutte sur l'agent la fait revenir, sans rien finir au frigo.
- [ ] Glisser Léger ajoute des courgettes ; Léger sur le tiramisu amène le tiramisu aux fraises.
- [ ] Des courgettes à finir sans base : un assemblage avec une base en goutte pâle.
- [x] Taper « steak » : son assemblage vient au centre ; dire « plutôt avec des pâtes » change le féculent.
- [ ] Cuisiner « Poisson pané, courgettes et riz » pour 2 : le riz part d'abord, et tout est prêt ensemble ; « c'est plutôt 10 min » sur le poisson corrige sa préparation.

**Idées et agent**
- [x] Des courgettes à finir, aucune recette ne les finit : une idée arrive sans rien demander, et le bandeau dit « Une idée pour finir : courgettes. ».
- [x] Maintenir un plat sans variante : le noyau frémit, l'agent n'est pas appelé (D-149).
- [x] Dits en maintenant l'agent : « suivant », « lance le riz », « +1 min », « arrête », « sortir », « c'est fini ».
- [x] Sur le plat, « on fait le curry pour 2 repas » ouvre la cuisine pour 2.
- [ ] « C'est plutôt 25 min » pendant le riz recale sa fin et corrige la recette ; une question du moment reçoit une réponse au bandeau.

**Visuels et sobriété**
- [ ] Les neuf visuels se dessinent et s'animent en boucle à l'écran ; mouvement réduit : tout est figé.
- [x] La partition montre une ligne par poste, la tête de lecture avance, et « prêt vers » est juste.
- [x] Comparaison à la main avec les captures 05 et 06.
- [x] Chauffe en cuisine mesurée (+5,9 °C, aucune image perdue).

## Passage de la checklist par adb (2026-11-30)

**Vu sur le Pixel** (release installée), sur les lentilles-saucisses :
- le portail à la couleur du plat, au toucher comme en tirant le noyau vers le bas ;
- ↓ depuis le vide, le retour Android et le glissé depuis le bord ramènent au plat ; ↑ depuis le bas mène à l'accueil ;
- sorti avec deux minuteurs : leurs bulles décomptent sur le noyau, et toucher le noyau reprend à l'étape 3 ;
- pousser le plat et appeler le banana bread sont refusés tant qu'un minuteur tourne ;
- les minuteurs arrêtés, puis le banana bread appelé : sa séance part de zéro (étape 1/7) ;
- ←, → et l'écran de fin ; la bulle qui se remplit, se vide au maintien, puis repart là où elle en était avec la goutte de retour (« Annulé. ») ;
- ↑ ajoute une minute ; « prêt vers » ne bouge que si ce minuteur finit le plus tard (20:47 → 20:48 sur les saucisses) ;
- l'écran reste allumé en cuisine (`KEEP_SCREEN_ON`) et plus sur le plat.

**Remarqué :**
- le feu « frémissement » de la première étape se coupait au milieu du mot (« frémisseme / nt ») : un feu d'un seul mot tient maintenant sur une ligne, réduit s'il le faut ;
- sur le plat, la bulle « mijotage » chevauchait le nom des restes de butter chicken : les bulles se serrent sur le sommet du noyau (22° au lieu de 40°), un peu plus petites (26 de rayon au lieu de 30) ;
- « prêt vers » change avec l'étape à l'écran : 20:55 sur l'étape 3, 20:38 sur l'étape 4, car une étape passée compte comme faite à son heure prévue ;
- relancée par son lien (`cookeddev://`) pendant une cuisine, l'app empile le plat sur la cuisine : le retour Android y ramène, et l'écran reste allumé sur le plat. Rien de tel en la relançant depuis son icône.

**Vu après les corrections** (release installée) : « frémissement » sur une ligne ; trois bulles sur le plat entre les deux satellites, sans toucher leurs noms, « saucisses » lisible. Le mijotage fini, l'app au premier plan vibre en boucle 5 s après sa fin, et un toucher dans le vide la fait taire et retire sa bulle.

**À savoir** : les gestes vibrent en usage « toucher », qu'Android règle avec l'intensité du retour tactile du téléphone ; sur ce Pixel, elle est au plus bas (échelle 0,51). « Chaque geste vibre franchement » dépend donc de ce réglage, pas de l'app.

**Puis, sur d'autres plats** (`dev` n'a pas de curry-coco) :
- les lentilles-saucisses pendant leur séance : 1 → 3 repas sur le plat, « Lentilles vertes · 300 g » en cuisine, « prêt vers » inchangé ; l'écran de fin, le noyau aux deux tiers et « 2 portions » pour 3 repas, la bulle qui les règle, toucher le noyau revient en cuisine ;
- les tirer vers l'agent termine : retour au plat, les saucisses passent à « manque », les minuteurs s'effacent, « Restes de lentilles-saucisses » est au frigo ;
- la quiche lorraine n'a pas de bulle ; la maintenir dit « Pas d'autre version pour celle-ci. » sans appeler l'agent ;
- « steak » tapé amène « Steak, pâtes, courgettes et œufs » ; jeter les pâtes donne le riz, avec son ombre ; jeter le steak est refusé tant que les œufs restent (aucune base ne va avec riz, courgettes et œufs), puis donne « Poulet, riz et courgettes », le poulet en goutte pâle ; une goutte lâchée sur l'agent revient à sa place ; « Léger » change le plat ; « plutôt avec du riz » écrit à l'agent change le féculent ;
- une idée est arrivée sans rien demander : « Une idée pour finir : Bananes. » ;
- la cuisine à côté des captures 05 et 06 : même composition ; les écarts sont décidés (bulle du minuteur, plus d'« ensuite », aucune consigne écrite).

**Remarqué aussi :**
- sous un assemblage de quatre gouttes, les « à finir aujourd'hui » des courgettes et des œufs se chevauchaient : deux gouttes voisines à la même hauteur se partagent maintenant la largeur, et leur texte passe à la ligne (`dropLabelWidths`) ;
- taper « steak » proposait deux gouttes « Steak » identiques, l'assemblage et l'ajout à la liste : sur le plat, une base ne garde que son assemblage ;
- chez toi, le bandeau « À finir vite… » tenait sur quatre lignes et chevauchait « FRIGO » : le bandeau tient en trois lignes, son texte réduit s'il le faut, sur les trois écrans ;
- en cuisine, le nom « lentilles » se lisait mal sur une bulle pleine de liquide clair : les textes des bulles prennent l'ombre du thème ;

**Vu après ces corrections** (release installée) : une seule goutte « Steak » ; sous « Steak, pâtes, courgettes et œufs », « à finir aujourd'hui » passe sur deux lignes sans chevauchement, au-dessus de la bulle des repas (la note prend l'interligne du nom) ; chez toi, le bandeau tient en trois lignes au-dessus de « FRIGO » ; « eau 7:57 » se lit sur le liquide clair.

**Puis décidé par Thomas** :
- la partition d'un assemblage montrait trois lignes « poêle », une par élément ; elle garde une ligne par poste (D-158). Vu sur le Pixel : « casserole » et « poêle » ;
- le noyau d'un assemblage mêlait trois couleurs (steak, pâtes, courgettes) ; il n'en garde que deux, la base et son premier accompagnement (D-159). Vu sur le Pixel : le jaune des pâtes au cœur, le rouge du steak au bord.
- après la fin de cuisine, je n'ai pas vu au bandeau le stock retiré ; la goutte de retour avait disparu avant mon toucher, la fin est donc restée sur `dev`.

**Puis, avant de clore (2026-11-30, 22 h)** :
- le minuteur « eau » lancé, l'app mise en arrière-plan, son processus tué (`am kill`), l'écran éteint : l'alarme sonne à 22:07:54, moins d'une seconde après la fin (canal `cook-timers-v1`, 3 s de vibration en usage alarme) ; Thomas l'a entendue. Toucher la notification rouvre l'app sur l'étape 1, la séance intacte, l'alarme marquée vue ;
- écrites à l'agent en cuisine (la voix en moins) : « lance le minuteur », « ajoute une minute », « arrête », « suivant », « sortir » ; sur le plat, « on fait les lentilles saucisses pour 2 repas » ouvre la cuisine pour 2 (200 g de lentilles) ; « fini » ouvre l'écran de fin ;
- tirer le noyau vers l'agent : le bandeau dit « Un peu moins d'oignons. » ; la goutte de retour annule tout (« Annulé. », les oignons reviennent).

**Reste à Thomas** : le silencieux et Ne pas déranger, deux minuteurs qui sonnent ensemble, la voix elle-même, les vibrations franches, le mouvement réduit, « c'est plutôt 25 min » (il corrige la recette pour de bon), et les essais qui dépendent des données (poisson pané, courgettes sans base, tiramisu).

## Ce que l'orchestrateur doit mettre à jour

**Roadmap :**
- **Phase 4 et 4B** : réalisées (étapes 0 à 7), corrigées après les essais sur le Pixel (D-149 à D-159) ; coût relu, chauffe mesurée (+5,9 °C), checklist à 32 cases sur 41, les 9 autres à faire par Thomas ; build de prod demandé par Thomas pour le 1er décembre à 00:05, `prod` vide qu'il remplira ; release de Cooked dev installée.
- **À trancher plus tard** : « prêt vers » change avec l'étape à l'écran (une étape passée compte comme faite à son heure prévue) ; les données de `dev` n'ont pas de curry-coco, cité par la checklist.
- **Dette** : le module natif de l'alarme (D-148), à placer, peut-être avec la phase des sons (D-117).

**`CLAUDE.md` :**
- la phrase sur les minuteurs : un minuteur fini sonne une fois, à l'heure exacte, en usage « alarme », et passe Ne pas déranger ; au premier plan, l'app vibre jusqu'au toucher ; le son répété et l'écran plein attendent un module natif (D-148) ;
- la grammaire : tirer des restes vers l'agent = « mangé » (D-135) ; toucher n'importe où fait taire une alarme qui sonne, et ce toucher ne lance rien d'autre ; maintenir le noyau d'une recette sans variante ne fait que frémir (D-149) ;
- la cuisine : le minuteur de l'étape est une bulle en haut à droite ; la toucher le lance, la maintenir 800 ms l'arrête, et l'arrêter l'annule ; toucher à droite ou à gauche change d'étape, comme ←/→ ; toucher le noyau ouvre la cuisine par un portail (D-151 à D-153) ;
- la grammaire de la cuisine (règle 3) : « toucher = lancer le minuteur, maintenir 800 ms = l'arrêter » devient « toucher la bulle du minuteur = le lancer, la maintenir 800 ms = l'arrêter ; toucher à droite ou à gauche = étape suivante ou précédente » (D-152) ;
- la bulle des repas : réglable sur le plat pendant une séance, les quantités suivent, jamais les temps (D-154, modifie D-124) ;
- une alarme vibre au premier plan dix minutes au plus ; une idée de l'agent par quart d'heure au plus (D-157) ;
- les assemblages : la garniture à finir rejoint le plat par défaut, comme le légume ; Gourmand suit les données (D-156) ; une ligne par poste dans la partition (D-158) ; deux couleurs au plus (D-159).

**Glossaire, avec les noms du code :**
- poste : `station` (remplace `lane`), `STATIONS` ;
- se multiplie : `scalable` ;
- séance : `CookSession`, `cookSessionStore` (MMKV) ; chef d'orchestre : `schedule`, `sessionSchedule` ;
- partition : `scoreOf`, `CookScore` ;
- visuels : `STEP_VISUALS`, `StepVisual` ;
- alarme : `timerAlarms.ts`, `useTimerAlarms`, `alarmPlan`, canal `cook-timers-v1` ;
- bulles des minuteurs : `TimerBubbles`, `TimerBubbleMatter`, `TIMER_BUBBLES` (la bulle de l'étape : `stepTimer`) ; portail de la cuisine : `openCookPortal`, `openCooking` ;
- bulle des repas : `MealsBubble`, `DISH.meals` ;
- écran de fin : `EndScreen`, `EndStage`, `EndMatter`, `DISH.end` ; appel de fin : `agent:finishCooking`, `finishSchema`, `finishWrite`, `purpose: "cooking"` ;
- restes : produit `leftover`, `leftoverOf`, rôle et préparation `reheat` ; item `portions`, `leftoverKind` (`dish`, `ingredient`) ; reste plat entier : `leftoverDishOf` ;
- préparation : `preps` ; rôle : `role` (`base`, `starch`, `vegetable`, `topping`) ; accords : `pairsWith` ; garniture : `topping` ;
- assemblage : `assembly.ts`, clé `assembly:<base>.<prep>+…`, `composeAssembly`, `proposedAssemblies`, `replacePart`, `addPart`, `moodAssembly`, `pushKeyOf` ; famille : `familyMoods` ;
- idée : `ideaFor`, `forLeftover`, `ideaAskedAt`, `items.claimIdea`, `itemsNeedingIdea`, `useIdeas`, `purpose: "idea"` ; variante inventée : `agent.invent` ;
- commandes de cuisine : `cook`, `cookCommand`, `prepTimer`, `runCookCommand`, `cookingContext` ;
- montrer un assemblage : `showAssembly` ;
- la couleur d'un plat : son corps, `bodyStops` (D-155) ;
- correction des repas : `setMeals` ; plan recalé à l'ouverture : `touch` ; « dans 12 min » : `startsIn` ;
- alarme qui vibre : `vibratingTimers`, `TIMER_ALARM.ringMs` ; écart entre deux idées : `FRESHNESS.ideaGapMs`, `ideaWait`.

## Après le premier essai sur le Pixel (2026-11-26)

Joué sur le Pixel par adb, avec Thomas : le plat, la cuisine (minuteur, +1 min, arrêt, goutte de retour), l'écran de fin jusqu'à l'appel `finishCooking` (0,015 €, 5,4 s), les restes (réchauffer, « mangé »), chez toi.

**Décidé par Thomas (D-149)** : maintenir sans variante n'appelle plus l'agent ; la bulle des repas compte un pas par geste ; le titre du noyau en clair. Les minuteurs en cours sont des bulles de verre, sur le plat et en cuisine.

**Corrigé :**
- les gestes de la bulle des repas et du noyau de l'écran de fin ne répondaient pas (worklets non marqués) ;
- la surface de la cuisine prenait le toucher de la goutte de retour : elle laisse maintenant la zone de l'agent, et le noyau et la bulle de l'écran de fin ;
- le texte de la cuisine prend l'encre du thème (brun illisible sur le fond de nuit pour des restes) ;
- l'avance ne s'affiche plus au bandeau, seulement le retard ;
- les pastilles se coupaient lettre par lettre, puis chevauchaient le nom d'un satellite ; elles sont devenues des bulles sur le sommet du noyau ;
- le halo de la bulle des repas coupé en rectangle, l'anneau du minuteur rogné, un feu long coupé au milieu du mot ;
- les listes du bandeau (« À finir vite ») tiennent en trois éléments, puis « et 12 autres » ;
- des restes plat entier : plus de goutte d'ingrédient, leur bulle compte des portions, ils quittent le centre une fois mangés ; leur bulle chez toi porte le nom court du plat ; taper leur nom propose leur plat.

**Encore ouvert, à trancher par Thomas :**
- **l'accroche du plat sous la bulle des repas** : sur le Pixel 11 Pro, l'écran visible est plus court que le cadre de la maquette (environ 806 px au lieu de 844) ; descendue de 56 px, l'accroche n'a plus qu'une ligne avant les humeurs, et touche « Léger » ;
- **un rectangle gris derrière la date**, en haut à gauche, pendant que l'agent est ouvert (vu pendant une question) ;
- **les idées partent en rafale** : six idées en 30 s pour six produits à finir (environ 0,15 €) ; les données de `dev`, où presque tout est « à finir aujourd'hui », l'accentuent ;
- **une alarme finie depuis longtemps vibre sans fin** à l'ouverture de l'app, jusqu'au toucher (D-127 tel quel).

## Après le deuxième essai sur le Pixel (2026-11-27)

**Décidé par Thomas (D-150, D-151)** : l'accroche se masque sous la bulle des repas ; en cuisine, le minuteur de l'étape devient une bulle en tête de la colonne (toucher la remplit, maintenir la vide), le liquide de la page suit l'étape à l'écran, les visuels s'animent en boucle, toucher le plat ouvre la cuisine par un portail, la page se resserre (nom du plat sur deux lignes, plus d'« ensuite »), et un nombre ne quitte plus son unité.

**Vu sur le Pixel** (release installée) : le portail à la couleur du plat, la bulle vide puis pleine au toucher, l'anneau du maintien et la bulle qui se vide, l'étape suivante avec sa propre bulle et le liquide vidé, le retour au plat.

**Remarqué en passant, puis corrigé** : une séance reprise longtemps après montrait « prêt vers 16:24 » à 16:46 ; une étape pas encore démarrée, l'étape à l'écran ou une suivante, ne peut plus commencer dans le passé (`schedule`). Avec un retard, l'en-tête passait sur deux lignes ; il se réduit sur une seule.

**Puis décidé par Thomas (D-152)** : toucher et maintenir la bulle du minuteur plutôt que l'écran ; toucher à droite ou à gauche change d'étape ; une bulle vide sans halo.

**Essayé sur le Pixel, puis décidé par Thomas (D-153)** : toucher et maintenir la bulle, toucher à gauche et à droite, la bulle d'une autre étape, la bulle vide sans halo marchent. Arrêter les saucisses faisait dire « prêt vers 17:10 » avec 15 min de saucisses et le mijotage devant : un minuteur arrêté est maintenant annulé, et le plan dit « prêt vers 17:40 (+14 min) ». Le titre de l'écran de fin se coupait au milieu du mot (« Lentilles-sau cisses ») ; il se coupe après le trait d'union, comme sur le plat.

**Laissé tel quel, puis tranché (D-154)** : une étape ouverte en avance montrait son heure prévue (« maintenant · 17:20 » à 17:08) ; elle dit maintenant « dans 12 min », et rien quand c'est le moment.

## Troisième essai sur le Pixel (2026-11-28)

**Décidé par Thomas (D-154)** : la bulle du minuteur n'arrive plus en frémissant sur une étape ; « maintenant · 22:40 » devient « dans 12 min », sinon rien ; la barre de l'étape à l'écran prend la couleur du plat et se remplit ; le nombre de repas se corrige sur le plat pendant une séance.

**Vu sur le Pixel** (release installée) : la bulle arrive sans frémir ; plus de ligne d'heure sur une étape à faire tout de suite, « DANS 12 MIN » sur une étape prévue plus tard ; les barres en cours rouges, à la couleur des pâtes au bœuf, celle des pâtes qui se remplit ; 2 → 3 repas sur le plat pendant la séance, et « Pâtes · 450 g », « Sel · 1,5 c. à café » en cuisine, « prêt vers » inchangé.

## Quatrième essai sur le Pixel (2026-11-28)

**Vu par Thomas** sur les pâtes aux tomates rôties : le minuteur et l'écran de fin tout blancs, le titre illisible, la bulle des portions minuscule ; les barres de la partition qui se décalent ; les humeurs qui changent de couleur.

**Corrigé (D-155)** : ce plat commence par deux reflets blancs qui s'effacent en transparent, et tout prenait ce premier calque ; la couleur d'un plat est maintenant celle de son corps (`bodyStops`). La partition calculait le plan à chaque seconde ; ses barres le calculent au dernier geste, et ouvrir la cuisine en est un ; « prêt vers » suit l'heure, sinon il restait dans le passé tant qu'on ne touchait à rien.

**Expliqué, pas changé** : une humeur a la couleur du plat qu'elle amènerait, cherché d'abord dans la famille du plat au centre (D-138) ; ses couleurs changent donc avec le plat au centre.

**Vu sur le Pixel** (release installée) : le titre des pâtes aux tomates rôties en clair sur le rouge, la bulle « 5 repas » rouge ; en cuisine, la bulle des tomates lisible, la barre en cours rouge, les barres immobiles 20 s durant pendant que la tête de lecture avance, « prêt vers » qui suit l'heure ; l'écran de fin au liquide rouge, la bulle « 4 portions » à sa taille.

## Revue des règles ciblées (2026-11-29, D-156)

Thomas : « je veux plus qu'il y ait de règles particulières [...] imagine quelqu'un qui n'aime pas les œufs ». Aucune logique ne nomme un produit ; deux règles visaient la garniture (l'œuf à finir ajouté d'office, Gourmand qui ajoutait toute garniture chez toi) : retirées ou rendues aux données. Vu sur le Pixel : « Jambon, pâtes » et « Saucisses, pâtes » au plat, sans œuf ; maintenir le noyau donne « Jambon, pâtes et œufs ».

Puis Thomas revient sur le plat par défaut : la garniture à finir y revient, la même règle que le légume ; Gourmand reste sur les données.

## Les défauts ouverts (2026-11-29, D-157)

- **Le rectangle gris derrière la date** : reproduit pendant une question de l'agent, juste après la touche Entrée envoyée par adb ; parti tout seul ensuite. C'est la surbrillance d'Android hors du mode tactile, sur la zone de l'heure ; le clavier de l'écran ne la provoque pas. Rien à changer.
- **Les idées en rafale** : une idée par quart d'heure au plus, depuis la dernière demandée.
- **La vieille alarme qui vibre sans fin** : la vibration s'arrête dix minutes après la fin du minuteur ; le bandeau dit toujours qu'il est prêt.

Il ne reste plus de défaut ouvert. Restent la checklist, la mesure de chauffe et la relecture du coût des appels.
