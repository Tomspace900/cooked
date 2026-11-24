# Bilan de la session de maquettage — Phase 4 (D-130)

Session du 2026-11-21 au 2026-11-24 avec Thomas. Deux maquettes HTML jouables au navigateur, avant les étapes 5 et 6 de la réalisation :
- [`docs/maquettes/phase-4/01-bulle-repas.html`](../maquettes/phase-4/01-bulle-repas.html) : la bulle des repas sous le noyau (D-124, D-131) ;
- [`docs/maquettes/phase-4/02-bocal-restes.html`](../maquettes/phase-4/02-bocal-restes.html) : la fin de la recette, avec les restes et le stock (D-125, D-126). Le fichier garde son nom, mais il n'y a plus de bocal (voir plus bas).

Une troisième maquette, [`03-restes-au-plat.html`](../maquettes/phase-4/03-restes-au-plat.html), est venue ensuite à la demande de Thomas : les restes proposés au plat (section 4).

Elles s'ouvrent en `file://`, sans serveur. Le panneau de droite donne les scénarios, les réglages, l'équivalent TalkBack et un journal de la règle déclenchée par chaque geste.

**Les trois maquettes sont validées par Thomas.** La 02 a été refaite quatre fois : ses réponses changent plusieurs décisions (D-123, D-125, D-126), notées plus bas avec ses mots. Cette session n'a touché ni `decisions.md`, ni la roadmap, ni le code, et n'a rien commité.

## 1. La bulle des repas (maquette 01), validée telle quelle

| Sujet               | Retenu                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Place               | **A : sur l'axe, sous l'arc des gouttes**, centre (195, 542) dans le cadre 390 × 844. L'accroche descend de 56 px (522 → 578). La place B (dans l'arc) est écartée : avec un nombre impair de gouttes, elle tombait à côté de l'axe. |
| Taille              | rayon 24, donc 48 dp de diamètre (la cible minimale).                                                                                                                                                                                |
| Matière             | une petite bulle de la matière du plat (son dégradé), avec le nombre (Outfit 700, 19 px) et « repas » dessous (Outfit 650, 9,5 px), à l'encre du plat. Un halo de l'`aura` derrière. Elle n'est pas fusionnée (goo) au noyau.        |
| Geste               | tirer ↑ = +1 repas, tirer ↓ = −1 repas, **un repas tous les 34 px**, le nombre change en direct pendant le geste. La bulle suit le doigt, freinée, **22 px au plus** (`22 × (1 − e^(−                                                | dy  | /30))`), et s'étire un peu (jusqu'à 1,1). |
| Bornes              | **1 à 6**. Au-delà, la bulle frémit avec une vibration, sans texte (comme les refus de D-122).                                                                                                                                       |
| Haptique            | un tic (≈ 12 ms) à chaque pas ; le refus en double impulsion.                                                                                                                                                                        |
| Toucher bref        | **rien, elle frémit** (Thomas). Le seul geste est tirer.                                                                                                                                                                             |
| Priorité des cibles | bulle, puis goutte, puis noyau, puis vide. Toucher ou tirer le noyau vers le bas ouvre toujours la cuisine (D-122) ; une goutte tirée revient à sa place (D-104).                                                                    |
| En cuisine          | rien ne règle le nombre ; les quantités suivent (curry pour 3 : riz 300 g, poulet 3, lait de coco 60 cl, oignon 2, curry 3 c. à café ; pour 1 : oignon 1, jamais ½ ni 1,5, D-131).                                                   |
| Séance gardée       | **la bulle reste visible, figée** (Thomas) : elle ne flotte plus ; la tirer la fait frémir. La pastille du minuteur se pose sur le haut du noyau (angle −128°, à 124 px du centre), loin des gouttes et de la bulle.                 |
| Pas de bulle        | une recette `scalable: false` (la quiche) n'a pas de bulle, et l'accroche reste à 522.                                                                                                                                               |
| Dessert             | « parts » au lieu de « repas » (`notADish`). La maquette utilise une **mousse au chocolat fictive** : sur `dev`, tous les desserts vont dans un moule et n'ont donc pas de bulle.                                                    |
| TalkBack            | `accessibilityRole="adjustable"`, `accessibilityLabel="Nombre de repas"` (ou « de parts »), `accessibilityValue={{ min: 1, max: 6, now, text: "2 repas" }}`, actions `increment` et `decrement`. Figée : un texte, sans action.      |

## 2. La fin de la recette (maquette 02), validée après quatre versions

### Ce qui a changé en route, avec les mots de Thomas

1. **← sur la dernière étape ne termine plus la cuisine** (modifie D-123 et D-126). « Il faudra un bouton explicite (ou double geste etc) pour dire qu'on a fini la recette (sinon un slide en pensant voir l'étape d'après termine la recette ce qui est frustrant) ».
2. **Les ingrédients viennent à l'écran et se rangent à la réponse de l'agent.** « Il faudrait faire venir les bulles des ingrédients pour du visuel », puis « j'adore l'animation avec les ingrédients qui se rangent ».
3. **Plus de bocal, plus de validation seule après 1,6 s** (modifie D-126). « L'appel direct pour la portion restante c'est pas une bonne idée […] Comme ça un seul appel, pas besoin de se précipiter, et un seul écran. »
4. **L'écran de fin reprend la mise en page du plat** : « on pourrait mettre le même système que pour choisir le nombre de portion à la base, sur la vue plat initiale avec la bulle dessous […] juste on rajoute l'animation de la bulle qui se remplit en fonction du nombre de parts restantes, mais on conserve tout, les ingrédients en arc dessous, le fait de la tirer vers l'agent pour confirmer ». Puis : « c'est la bulle principale du plat qui se remplit en fonction des portions, pas le pti bouton dessous ».
5. **Les ingrédients suivent le noyau** quand on le tire, comme sur le plat, et **leur note disparaît** sur cet écran : « sous chaque ingrédient on pourrait virer la quantité elle sert à rien sur cet écran ».
6. **Pas de satellites ni d'humeurs en fin de cuisine** : « ils ont pas à être cachés, puisque c'est pas le même écran, ils y sont juste pas non ? La notion c'est plutôt ils sont rajoutés sur la home ».
7. **Le plat cuisiné quitte le centre** au retour sur le plat : « faudrait pas retomber sur la même recette, elle a été faite et mangée, on va pas la refaire de suite, donc considérer qu'on l'a dégagé (avec la mémoire la notion de plat mangé y'a pas longtemps etc arrivera) ».
8. **Pas de cas « sans réseau »** (modifie D-125 pour la fin de la cuisine, et vaut comme principe général) : « continue de considérer que "sans réseau" c'est un bug hein, l'app peut être cassée ou quoi, on a pas besoin de prévoir "sans réseau". Quand on cuisine via cette app on est chez soi, et on a le wifi ou la 5G, toujours. Donc pas de code inutile pour prévoir des trucs qui n'arrivent pas. Donc pour moi on compte sur l'agent toujours, mais note ce que j'ai dit pour arrêter de dupliquer le code "au cas où passe générale d'électricité et brouillage militaire de toutes les antennes 4g de la ville" ».
9. **Pas de règle à part pour TalkBack** (Thomas, à propos de la validation seule du bocal, devenue sans objet).
10. **Le nom des restes** : la règle « Restes de {nom court} » telle quelle, donc « Restes de poulet curry-coco » (D-126 écrivait « Restes de curry-coco »).

### Le déroulé validé

1. **Dernière étape, ←** : l'écran de fin de la cuisine s'ouvre. C'est un écran à part qui reprend la mise en page du plat : le noyau au centre (195, 330, rayon 120), les ingrédients en arc dessous (`dropPlaces`, D-104, avec leur nom seul) et la bulle de la maquette 01 dessous (195, 542). Rien n'est terminé ; →, ↓ depuis le vide et le retour Android gardent leur sens (D-122, D-123).
2. **Le noyau se vide de ce qu'on a mangé** : il est en verre, rempli du liquide du plat jusqu'à `restes ÷ repas` (un curry pour 2 : à moitié). Il arrive plein et descend à son niveau en 380 ms. La bulle dessous, pleine, dit « 1 portion ».
3. **Tirer la bulle ↑ / ↓ règle les restes**, de 0 au nombre de repas, avec les réglages de la maquette 01 (34 px par portion, 22 px de course, un tic, un frémissement aux bornes). Le noyau se remplit ou se vide d'autant (transition de 600 ms).
4. **Tirer le noyau vers le bas, vers l'agent, confirme** : c'est le geste qui ouvre la cuisine depuis le plat (D-122), avec le même seuil (60 px de déplacement du noyau, à 0,55 du doigt). Les gouttes suivent le noyau. Lâché avant le seuil, tout revient. **Toucher le noyau revient en cuisine**, sur la dernière étape.
5. **Un seul appel à l'agent** : la recette, le nombre de repas, les restes et le stock chez toi. **L'agent écrit le stock et les restes.** L'agent réfléchit (D-088).
6. **À la réponse** :
   - le bandeau dit ce qui a changé ;
   - les ingrédients finis plongent dans l'agent, l'un après l'autre ;
   - ceux qui baissent rapetissent (×0,72) ;
   - la bulle des restes sort du noyau, qui se vide, et file vers le point de chez toi, qui l'avale ;
   - la goutte de retour annule tout pendant 10 s (D-082) : le stock **et** les restes, puisque c'est un seul appel.
7. **Retour au plat** : le curry s'écarte comme un plat poussé, et un autre plat prend le centre ; les satellites et les humeurs reviennent avec le plat.

### Dimensions et durées de la maquette 02

| Valeur                                | Retenu                                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Noyau de fin                          | `DISH.core` ; verre `--jar` (nuit `rgba(255,255,255,.10)`, lait `rgba(51,35,26,.10)`), liseré de l'`aura` à 0,6 |
| Liquide                               | dégradé vertical du plat (`#F7CF52 → #E39A16 → #A86A08` pour le curry), une vague qui tourne en 7 s             |
| Titre dans le noyau                   | encre du plat si le niveau ≥ 0,6, sinon encre du thème avec son ombre                                           |
| Le noyau descend au niveau des restes | 380 ms après l'arrivée, puis transitions de 600 ms                                                              |
| Seuil de confirmation                 | 60 px de déplacement du noyau (`coreDragY` 0,55), l'agent gonfle au passage du seuil                            |
| Ingrédients finis                     | 620 ms vers l'agent, 160 ms d'écart entre eux                                                                   |
| Restes vers le point                  | 700 ms d'attente, puis 760 ms de vol, rayon 24                                                                  |
| Plat cuisiné écarté                   | 520 ms vers (445, 290), ×0,3, puis le plat suivant arrive en 620 ms                                             |
| Message du bandeau                    | reste 8 s                                                                                                       |
| Goutte de retour                      | 10 s (`AGENT_DROPS.undo`)                                                                                       |

### TalkBack

- **La bulle** : `adjustable`, libellé « Restes de poulet curry-coco », valeur « 1 portion à garder », de 0 au nombre de repas.
- **Le noyau** : deux actions, « terminer » (le même effet que le tirer vers l'agent) et « revenir en cuisine ».
- **Sur la dernière étape** : l'action « étape suivante » ouvre l'écran de fin.

### Écarts avec `CopiloteSoir` (`?vue=après`)

- Pas de réactions (Encore, Bof, Plus jamais), comme le dit D-121.
- Pas de bocal : son réglage passe à la bulle sous le noyau, et son niveau au noyau.
- Pas de consigne « Il en reste ? Tire le bocal vers le haut. » (D-073), pas de « demain midi ».
- Pas de validation au lâcher, ni de toucher qui fait tourner 0, 1, 2.
- La plage va de 0 au nombre de repas, et non de 0 à 2.
- La réponse de la maquette est adaptée au curry : « Poulet et lait de coco finis, un peu moins de riz. » Le curry n'a pas de crème, alors que le brief proposait « Poulet et crème finis ».

## 3. Ce que la réalisation doit savoir

- **L'étape 6 du plan change** :
  - l'écran de fin reprend la matière du plat. Le noyau en verre qui se remplit est à faire en Skia : le liquide est la forme du noyau, coupée à son niveau ;
  - un seul appel `agent:finishCooking` écrit le stock (`finished`, `setLevel`) **et** l'item des restes (`leftoverOf`, `portions`, J+2, couleur du plat) ;
  - il n'y a pas de bocal, ni de validation seule, ni de branche hors ligne.
- **La grammaire gagne une règle** : en fin de cuisine, tirer le noyau vers l'agent confirme, et toucher le noyau revient en cuisine. ← sur la dernière étape ouvre l'écran de fin au lieu de terminer.
- **Le plat cuisiné qui quitte le centre n'est pas pour la Phase 4.** La maquette montre le but, mais Thomas renvoie ce point à la phase de la mémoire : « là on n'a pas de quoi stocker cette information et la prendre en compte. Pour l'instant, c'est pas grave si ça revient, au même plat, mais faut le noter ». En Phase 4, le même plat peut donc revenir au centre après la fin. Il ne faut pas toucher au classement des plats (`deck.ts`) pour ça.
- **La bulle des repas** (étape 5) suit la section 1 telle quelle. Les valeurs vont dans `src/design/` (un bloc `DISH.meals`, par exemple).
- **Le principe « sans réseau = panne »** : la réalisation ne doit plus écrire de branche hors ligne pour la cuisine. Il reste à l'orchestrateur de dire ce que cela change aux décisions existantes (D-005, D-084, D-092) : c'est le sujet de la question 2 plus bas.

## 4. Les restes au plat (maquette 03), à ajouter à la Phase 4 (à consigner par l'orchestrateur)

Maquette : [`docs/maquettes/phase-4/03-restes-au-plat.html`](../maquettes/phase-4/03-restes-au-plat.html), faite à la demande de Thomas : « quand il y a des restes, l'agent il doit estimer combien de temps ça peut se garder, se conserver au frigo et combien il y a de plats, et ça peut m'être proposé comme n'importe quelle autre recette […] Le plat entier a un liseré disant ça fait tant de jours que tu as ça au frigo, il faudrait le manger ».

### Deux sortes de restes (Thomas)

« Il faudrait différencier les restes "ingrédients" des restes "recette", dans le sens, s'il me reste du poulet curry coco et riz, bah c'est un plat, mais s'il me reste des patates sautées, bah c'est un ingrédient pour accompagner d'un steak par exemple. Et s'il me reste du poulet en sauce mais pas de riz, pareil c'est un ingrédient et la recette c'est faire du riz puis faire réchauffer le poulet et manger ensemble ».

| Sorte                | Au plat                                                                                                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Plat entier**      | Proposé comme une recette, au centre ou en satellite. Pas d'ingrédients ni d'accroche : seulement, sur le bas du noyau, « Au frigo depuis 2 jours ». La bulle dessous dit combien de portions on mange ce soir (de 1 au nombre restant). Tirer le noyau vers l'agent = « mangé » ; toucher = **réchauffer**. |
| **Reste-ingrédient** | Pas proposé seul : c'est une **goutte** sous une recette que l'agent compose (« Steak et patates sautées », « Riz et poulet curry-coco réchauffé »). La goutte a le dégradé du plat d'où elle vient, et sa note dit depuis quand elle est au frigo.                                                          |

### Décisions de Thomas sur la maquette 03

- **Une seule phrase, « Au frigo depuis x jours »**, sur le bas du noyau : « retire le "à manger ce soir", on garde juste "au frigo depuis x jours" en bas (car le fait qu'il soit mis en avant veut déjà dire qu'il faut le manger) ».
- **« À finir vite » : exactement le code d'un ingrédient**, au noyau, en satellite ou en goutte : « l'indicateur qui dit qu'il faut manger vite ou que ça se périme, ce soit le même que pour un ingrédient […] on reprendra juste exactement le même code que pour un ingrédient ». Le code d'un ingrédient (`src/ui/matter/glass.ts`) se compose de trois marques :
  - le liseré orange plein sur le bord de la bulle (`drawRim`, `MATTER.rimWidth`) ;
  - la braise orange qui pulse derrière elle (`drawEmber`) ;
  - la note en orange.

  Le seuil est celui des ingrédients (`FRESHNESS.urgentDays`). Le cercle pointillé de la première version est abandonné.
- **Toucher des restes qui font un plat entier les réchauffe** : une étape écrite par l'agent (« micro-ondes 2 min 30, remue à mi-chemin »), avec son minuteur, comme une petite cuisine.
- **C'est l'agent qui juge**, à la fin d'une cuisine, si ce qui reste est un plat entier ou un ingrédient. Par défaut, un plat entier ; on peut lui dire « il reste du poulet mais plus de riz ».
- **L'agent estime la conservation et le nombre de portions** : J+2 n'est plus fixe (modifie D-126).

### Dimensions retenues

| Valeur               | Retenu                                                                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Au frigo depuis… » | Outfit 650, 12 px, capitales espacées (0,07 em), sur un cercle 16 px au-delà du bord du noyau, centrée en bas, à l'endroit ; couleur secondaire du thème, orange quand c'est à finir vite |
| À finir vite         | le code des ingrédients : liseré orange plein de 1,5 px sur le bord, braise `MATTER.ember` qui pulse (1,9 × le rayon, 2,4 s), note orange                                                 |
| Seuil de l'orange    | dans la maquette, 1 jour de conservation ou moins ; la réalisation reprend `FRESHNESS.urgentDays` (2 jours)                                                                               |

### Ce que la réalisation doit savoir

- `items` porte déjà `leftoverOf` et `portions` (D-126). Il faut en plus :
  - savoir si c'est un plat entier ou un ingrédient ;
  - des restes sans recette dans l'app (les patates sautées) : `leftoverOf` devient facultatif, avec un nom structuré et une couleur choisie par l'agent.
- **Le classement des plats** (`deck.ts`) propose les restes « plat entier » comme une recette. **L'agent** compose les recettes qui utilisent un reste-ingrédient (outil `writeRecipe`).
- **« Mangé »** retire des portions à l'item des restes, en local, comme « fini » au frigo. **« Réchauffer »** est une séance de cuisine d'une étape, écrite par l'agent.
- Un mot du glossaire à ajouter : restes « plat entier » et « ingrédient ».

## 5. Questions encore ouvertes

1. **La goutte de retour après la fin** remet-elle le plat cuisiné au centre ? Thomas : « même réponse », c'est pour la phase de la mémoire, comme le plat écarté. Rien à faire en Phase 4.
2. **Le principe « sans réseau = panne », au-delà de la cuisine.** Thomas a demandé des scénarios concrets avant de répondre (posés à part, voir le compte rendu de la session). Jusque-là, il ne vaut que pour la fin de la cuisine.
3. ~~Dire « il reste du poulet mais plus de riz »~~ : tranché ensuite par D-136. On le dit à l'agent sur l'écran de fin, dans le même appel. Les portions sont celles de la bulle, et l'agent n'estime que la conservation. D-136 tranche aussi trois autres points : un reste est un produit, la recette autour d'un reste-ingrédient est éphémère, et un plat entier ne passe au centre que s'il est à finir vite.
