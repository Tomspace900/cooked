# Phase 5 — Bilan de la session de décision

Session de décision du 2026-12-01. Cadrage de l'orchestrateur : pas de photo de ticket ; la phase porte la remise à plat du schéma et les retours d'usage de prod ; une ligne par produit, un « pourquoi » structuré, l'historique gardé ; le stock de prod est ressaisi par Thomas, sans script de migration.

Bilan validé par Thomas le 2026-12-01. Consigné par l'orchestrateur : P5-1 à P5-9 sont D-164 à D-172, l'ordre avec la Phase 4 (« Passage sur prod », étape 0) est D-173, P5-10 à P5-13, ajoutées et validées le 2026-12-02, sont D-174 à D-177, P5-14 (2026-12-10) est D-179 (D-178 vient de la session de la Phase 4), et P5-15 est D-180.

## Ce que montre `dev` (2026-12-01)

- 120 items, dont 67 enlevés : **aucune purge n'existe**, `removedAt` reste pour toujours (le commentaire « annulable 5 s, puis purgé » du schéma est faux).
- `items.list`, `itemsOf` (outils de l'agent) et `dropEphemeral` lisent `.take(MAX_ROWS)` (500) **puis** filtrent les enlevés : passé 500 lignes, des items vivants disparaîtraient sans bruit.
- Des doublons vivants de deux sortes :
  - **chez toi et sur la liste à la fois** : ail `buy + have`, pâtes `buy + have + have`, lait `taken + have + have`. C'est le geste « racheter » (maintenir une bulle chez toi) : la bulle reste chez toi, une autre part au magasin ;
  - **deux paquets chez toi** : pommes, beurre, farine, bananes, patate douce (`have + have`), nés de D-071 (retaper un produit déjà là).
- Le « pourquoi » est une phrase figée dans la langue du moment : « Coché au magasin le 22/11 », « Pour butter chicken », « Cuisiné le 30/11 »… Le modèle n'en écrit aucun : toutes viennent de `translate()` (app ou outils de l'agent). Côté Convex, `shortDate` formate à l'heure de Paris ; côté téléphone, à l'heure locale.

## Décisions

### P5-1 — Une ligne par produit, en deux parties : chez toi et sur la liste (modifie D-071, handoff/docs/06)

- Contexte : le cadrage demande « une ligne par produit, qui passe de à prendre à panier puis chez toi, sans doublons ». Mais `dev` montre qu'un produit est souvent chez toi **et** sur la liste : c'est le geste « racheter » (maintenir une bulle chez toi), qui garde la bulle et en envoie une au magasin.
- Options : une ligne en deux parties indépendantes (`home`, `list`) · un seul état `buy → taken → have` (racheter ce qu'il te reste deviendrait impossible).
- Décision (Thomas) : **deux parties**. Une ligne par produit et par compte, repérée par sa `catalogKey`. Elle vit tant que l'une des deux parties existe :
  - à prendre puis dans le panier : `list.state` passe de `buy` à `taken` ;
  - rangé : `list` disparaît, `home` se remplit (ou se fusionne, P5-2) ;
  - racheter : `list` apparaît, `home` reste ;
  - fini ou jeté : `home` disparaît et devient une trace (P5-5, P5-6). Une réserve finie repart vide vers la liste (D-028) : `home` devient une trace, `list` apparaît.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `clientId` n'identifie plus la ligne, seulement une écriture de la file hors ligne (rejeu sans doublon, D-036). Une écriture vise un produit, pas un item ;
  - la dernière modification gagne **partie par partie** (`home.updatedAt`, `list.updatedAt`) : une coche au magasin rejouée tard ne perd pas contre un changement chez toi plus récent ;
  - une création devient un « upsert » par produit : un mot tapé hors ligne, reconnu à la synchronisation comme un produit déjà là, rejoint sa ligne au lieu d'en créer une ;
  - une bulle a pour clé `<catalogKey>:home` ou `<catalogKey>:list` ; l'alias de rachat `-reN` du champ disparaît ;
  - retaper un produit déjà chez toi ne crée plus de deuxième bulle (D-071) : c'est un deuxième paquet (P5-2) ;
  - les restes gardent leur ligne : un produit par reste (D-136), `portions` et `leftoverKind` dans `home`.

### P5-2 — Un deuxième paquet se fond dans la bulle et garde la date la plus proche (modifie D-071)

- Contexte : sur `dev`, pommes, beurre, farine et bananes ont deux bulles chez toi. Avec une ligne par produit, il faut une règle quand on en rachète ou qu'on le redit à l'agent.
- Options : fusion, date la plus proche gardée · le paquet neuf remplace l'ancien · une liste de paquets dans la ligne, « fini » enlève le plus ancien.
- Décision (Thomas) : **fusion, date la plus proche**. La bulle redevient pleine (`quantity: 1`), garde l'échéance la plus proche : l'orange ne se cache jamais. Quand les vieux sont finis, Thomas le dit à l'agent, qui corrige la date (`setExpiry`).
- Conséquences (recommandations de la session, à corriger si besoin) : un reste du même produit (le même plat recuisiné) suit la même règle, ses portions s'additionnent ; `home.since` garde la date d'entrée du premier paquet ; une date dite (`expiryTold`) garde la priorité sur une date calculée tant qu'elle est la plus proche.

### P5-3 — Rayon, couleur et réserve se lisent sur le produit (précise D-063 ; étend D-162 au magasin)

- Contexte : chaque item recopie `aisle`, `color` et `isReserve` de son produit ; au magasin, changer de rayon ne touche que l'item.
- Options : lus sur le produit seul · gardés sur l'item.
- Décision (Thomas) : **lus sur le produit**. La ligne ne garde que `catalogKey`.
- Conséquences :
  - au magasin, déposer une bulle sur un autre rayon change le rayon du **produit** (`products.setAisle`, comme `products.setPlace` chez toi, D-162) ;
  - `text` disparaît des lignes de Convex : `items.create` reconnaît ou crée le produit (`productForText`) avant d'écrire. Sur le téléphone, une écriture en attente garde le texte tapé, et la bulle a la couleur et le rayon d'un mot inconnu jusqu'à la synchronisation ;
  - le rayon d'un mot inconnu, complété par l'agent, change aussi sa bulle sans réouverture, comme l'endroit (D-162).

### P5-4 — Le « pourquoi » est une source, une date et une recette ; la phrase s'écrit à l'affichage (modifie D-033)

- Contexte : D-033 écrivait une phrase une fois, dans la langue du moment. Aucune n'est écrite par le modèle : toutes viennent de `translate()`, dans l'app ou dans les outils de l'agent. Les dates sont formatées à l'heure de Paris côté Convex, à l'heure locale côté téléphone.
- Options (texte libre) : rien en texte libre · garder en plus la phrase dite à l'agent (`said`).
- Décision (Thomas) : **rien en texte libre**. Le pourquoi est `{ source, at, recipe? }` ; le téléphone en fait la phrase dans sa langue, à son heure.
- Sources :
  - `shopping` : « Coché au magasin le 22/11 » ;
  - `told` : « Tu me l'as dit le 01/12 », dit ou écrit à l'agent ;
  - `added` : « Ajouté à la main le 01/12 », une goutte de suggestion ajoutée en local (D-111) ;
  - `rebuy` : « Tu as voulu le racheter » ;
  - `recipe` : « Pour butter chicken ». Le titre est lu dans la recette, dans sa langue (D-053). Une recette disparue (idée éphémère d'un reste, D-136) donne « Pour une recette ». Un assemblage prend son nom composé (D-163) ;
  - `cooked` : « Cuisiné le 30/11 », un reste ;
  - `finished` : « Fini le 18/11 », une réserve repartie vers la liste.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `estimated`, `habit` et `photo` disparaissent : seule la démo s'en servait, et la photo de ticket est abandonnée ;
  - chaque partie de la ligne a son propre pourquoi : `home.why` dit comment il est arrivé, `list.why` pourquoi il est sur la liste. Une réserve finie ne perd plus son « coché au magasin » ;
  - la démo (`demoItems.ts`, `demoSeed.ts`, `playDemo`) écrit des pourquoi structurés, sans texte traduit ;
  - D-041 tient : aucune mention « estimé » ;
  - les phrases restent dans `locales/fr.ts` et `en.ts` (`why.*`), lues par une seule fonction pure `whyText(why, locale, recipes)`, testée en Jest.

### P5-5 — L'historique : une table à part, une trace par séjour chez toi

- Contexte : les lignes enlevées ne sont jamais purgées (67 sur 120 sur `dev`), et `items.list`, `itemsOf` et `dropEphemeral` lisent 500 lignes au plus, **puis** filtrent : l'historique dans la même table finirait par cacher du stock vivant.
- Options : table à part · ligne archivée dans `items`.
- Décision (Thomas) : **table à part**, `itemHistory`. Quand `home` disparaît, une trace naît : produit, entrée chez toi (`since`), sortie (`endedAt`), comment il est sorti (P5-6), son pourquoi d'arrivée, ce qu'il en restait (`quantity`, `portions`). `items` ne garde que le vivant.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `removedAt` disparaît ;
  - **l'ombre de 5 s** (jeter) : le geste écrit la sortie (ligne modifiée, trace créée) ; toucher l'ombre remet la partie `home` telle qu'elle était et retire la trace de cette sortie, repérée par produit et `endedAt`. Une seule mutation, rejouable ;
  - **la goutte de retour de 10 s** (D-082) : `agentActions.changes.table` gagne `itemHistory` ; défaire retire les traces créées par la phrase et remet les lignes ;
  - on construit seulement ce qui servira à la mémoire des goûts, pas la mémoire elle-même (reportée, avec son interview) ;
  - rien ne lit `itemHistory` dans l'app pour l'instant ; l'agent ne le reçoit pas dans son contexte.

### P5-6 — Comment un produit sort : fini, cuisiné, jeté ; la liste ne laisse pas de trace

- Décision (Thomas, recommandations) :
  - `finished` : fini, par le geste vers l'agent ou dit à l'agent, et un reste mangé ;
  - `cooked` : consommé par une cuisine (D-125), fini ou baissé jusqu'à zéro ;
  - `thrown` : jeté chez toi, une fois l'ombre passée. Une erreur se rattrape avec l'ombre ou la goutte de retour, qui retirent la trace ;
  - **seule la vie chez toi laisse une trace.** Un produit enlevé de la liste sans être acheté (jeté au magasin, « retire le lait de la liste ») n'en laisse pas. Un achat se lit déjà dans la trace (source `shopping`, date d'entrée).
- Conséquences (recommandations de la session, à corriger si besoin) : une réserve baissée par une cuisine sans être finie ne laisse pas de trace : seule la sortie en laisse une. Deux paquets fusionnés (P5-2) font une seule trace, du premier à la sortie.

### P5-7 — Une trace par cuisine terminée : la table `cooks`

- Contexte : une cuisine terminée ne note que `recipes.lastCookedAt` ; un assemblage, qui n'a pas de document (D-140), ne garde rien.
- Options : une table `cooks` · s'en tenir à l'historique des produits.
- Décision (Thomas) : **une table `cooks`**. Une ligne par cuisine terminée (écran de fin, D-133) : le plat (clé de recette ou `assembly:<base>+…`), la date, les repas cuisinés, les portions gardées en restes. Écrite dans la même mutation que le stock (`finishWrite`), défaite par la goutte de retour.
- Conséquences (recommandations de la session, à corriger si besoin) : `lastCookedAt` reste tel quel (le deck le lit) ; rien ne lit `cooks` pour l'instant ; réchauffer un reste n'est pas une cuisine : manger un reste laisse une trace de produit (`finished`), pas de `cooks`.

### P5-8 — Les produits des restes restent au catalogue

- Options : gardés · supprimés quand le reste sort.
- Décision (Thomas) : **gardés**. Ils sont déjà écartés des suggestions (`leftover`), l'historique y renvoie par sa clé (nom, couleur), et le même plat recuisiné retrouve son produit (`storeLeftover`). Seules les idées éphémères autour d'un reste s'effacent (D-136), inchangé.
- Conséquence : `products` ne change pas de forme, `recipes` non plus. Le seul changement côté `products` est `setAisle` (P5-3).

### P5-9 — Pas de maquette pour le schéma

- Décision (Thomas) : **pas de maquette**. Ce qui se voit : une seule bulle par produit chez toi (deux paquets fusionnés), une bulle rachetée qui reste chez toi en plus de celle du magasin (comme aujourd'hui), le pourquoi qui suit la langue du téléphone. Les gestes, les bulles et les phrases ne changent pas ; vérification sur le Pixel avec la checklist de la phase.

### Retours d'usage de prod

- Thomas n'en a pas encore le 2026-12-01. Ils arrivent au fil de l'eau, ici ou dans la session de la Phase 4.

#### Retours du 2026-12-02 : à corriger tout de suite, par la session de la Phase 4 (Thomas)

Usage relaté par Thomas : des courgettes achetées, cuisinées la veille, dites à l'agent (« environ 3 parts ») ; ce midi le plat proposé est « steak (à finir vendredi) et pâtes ». « Le steak, je vais le manger avec mes courgettes puisque j'ai des courgettes préparées au frais. C'est juste logique. » Et : « il va toujours le considérer plus court que ce que ça l'est vraiment […] très prudent […] ça donne lieu à des plats qui sont pas logiques ».

Diagnostic (code et `dev` ; prod non lu) :
- `defaultAssembly` ([assembly.ts](../../src/features/dish/logic/assembly.ts)) prend toujours le féculent le plus faisable et n'ajoute un légume **que s'il est à finir** (`availability === 0`, 2 jours ou moins). Un reste légume pas encore urgent n'entre pas, même s'il est prêt. Autre cause possible : un reste classé `dish` ou sans `role` (`leftoverSchema`) n'entre dans aucun assemblage ;
- sur `dev`, la plupart des produits n'ont pas de `shelfLifeDays` (le catalogue de départ n'en a aucun) : ils prennent la durée de leur rayon (`SHELF_LIFE_DAYS` : fruits et légumes 6 j, crèmerie 7 j, boucherie 3 j). Pommes de terre, oignons, ail, citrons à 6 j ; œufs, beurre, parmesan à 7 j ; jambon, lardons à 3 j. Les cinq restes de `dev` ont 3 j.

##### P5-10 — Un reste prêt passe avant le cru dans un assemblage, et prend la place de son rôle (modifie D-137, D-141, D-156)

- Options : steak, pâtes et courgettes (le reste s'ajoute au féculent par défaut) · steak et courgettes (le reste remplace le féculent par défaut).
- Décision (Thomas) : **« Steak et courgettes »**. Un reste chez toi qui a un rôle entre **toujours** dans l'assemblage par défaut d'une base, avant tout produit cru, même s'il n'est pas à finir ; il remplace le féculent par défaut (s'il est féculent, il est le féculent ; s'il est légume, il n'y a pas de féculent par défaut). Maintenir le noyau ajoute un féculent si Thomas en veut un (D-147).
- Conséquences (recommandations de la session, à corriger si besoin) :
  - `defaultAssembly` : un reste chez toi au rôle `starch` ou `vegetable` passe en premier ; s'il y en a un, pas de féculent par défaut ;
  - consigne de l'action `leftover` (D-161) et de la fin de cuisine : un produit cuisiné seul (« des courgettes poêlées ») est un `ingredient` avec son rôle (`vegetable`, `starch`), jamais un `dish` sans rôle ;
  - test Jest : steak à finir et reste de courgettes non urgent : l'assemblage par défaut est steak et courgettes.

##### P5-11 — Des durées de conservation réalistes pour tout le catalogue (précise D-031, D-089)

- Options : l'agent donne une durée à chaque produit alimentaire du catalogue, Thomas relit, appliqué sur `dev` et prod · seulement la consigne du modèle et les durées par rayon.
- Décision (Thomas) : **le catalogue complet**. Chaque produit alimentaire reçoit une durée réaliste, fermé, à son endroit (frigo, placard, corbeille) ; Thomas relit la liste avant qu'elle soit écrite ; les durées par rayon (`SHELF_LIFE_DAYS`), qui ne servent plus qu'aux mots nouveaux, remontent ; la consigne du modèle dit « réaliste, pas prudent », restes compris.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - la liste proposée (clé, nom, durée, endroit) est un fichier que Thomas relit ; l'écrire sur `dev` puis sur prod se fait sans déploiement (D-060), sur prod avec son oui, par une commande qu'il lance (D-160) ;
  - les items déjà chez toi ne changent pas de date d'eux-mêmes, sauf par `reexpire` (D-097) si la réalisation l'applique au changement de durée ; à trancher en réalisation, avec Thomas ;
  - consigne de `shelfLifeDays` (complétion d'un produit, `leftoverSchema`) : la durée typique d'un produit fermé, bien conservé, comme sur son emballage, pas la plus prudente ; un reste cuisiné, 3 à 5 jours selon le plat.

##### Étaler les parts : un calendrier implicite (Phase 5)

- Contexte : un reste de 3 parts qui tient 4 jours est jugé comme un seul produit à 4 jours ; personne ne compte qu'il faut en manger une part dès maintenant.
- Réponse de Thomas : « c'est un truc qui pourrait s'inviter dans la phase 5 : l'agent devrait [avoir] maintenant une sorte de calendrier implicite, 2 repas par jour, pour pouvoir s'organiser, planifier, voir venir ». Pas de règle provisoire d'ici là. Cadrage ci-dessous (P5-12 et suivantes).

### P5-12 — Un calendrier implicite de deux repas par jour, recalculé, visible (ajoute à la Phase 5)

- Contexte : retour d'usage du 2026-12-02 (ci-dessus). Esquisse proposée : deux créneaux par jour, midi et soir ; une fonction pure `planMeals` répartit sur les créneaux à venir ce qui doit être mangé avant sa date (les parts des restes, puis les produits à finir) ; le plat proposé est celui du prochain créneau ; l'orange veut dire « il faut commencer maintenant », plus seulement « la date approche » ; l'agent reçoit le plan dans son contexte.
- Options et décisions (Thomas) :
  - visible ou non : invisible, l'agent le dit · visible aussi → **« Visible aussi »** (forme ci-dessous, P5-13) ;
  - les repas pris dehors : dits à l'agent · jamais → **« Je le dis à l'agent ou bien il déduit si un créneau passe et que j'ai rien dit »** ;
  - plan recalculé ou écrit par l'agent → **recalculé**, à chaque ouverture, depuis le stock et les absences, hors ligne ;
  - un même reste midi et soir le même jour : seulement s'il le faut · librement → **« On remplit librement pour l'instant, mais le dev plus tard de redondance s'occupera de dispatcher pour pas avoir 2 repas de suite identiques »**.
- Conséquences (recommandations de la session, à corriger si besoin) :
  - une table des créneaux sautés, la seule donnée écrite ; tout le reste est implicite :

    ```ts
    /** Un repas qui n'a pas lieu à la maison (P5-12) : le reste du calendrier est implicite, 2 repas par jour. */
    mealSkips: defineTable({
      userId: v.id("users"),
      /** « 2026-12-05 », à l'heure de Paris. */
      day: v.string(),
      meal: v.union(v.literal("lunch"), v.literal("dinner")),
    }).index("by_userId_and_day", ["userId", "day"]),
    ```

  - nouvelle action de l'agent `skipMeal` (« ce soir je mange dehors », « je pars ce week-end » : plusieurs créneaux), annulable par la goutte de retour ; l'inverse (« finalement je mange à la maison ») retire le créneau sauté ;
  - **un créneau passé sans rien dit** (aucune cuisine dans `cooks`, aucun reste mangé, aucun produit fini pendant ce créneau) est compté comme pris dehors : le plan, recalculé depuis maintenant, ne retire rien du stock. Rien n'est écrit pour ce créneau : la déduction se relit dans `cooks` et `itemHistory` (P5-5, P5-7), ce qui sert aussi la mémoire plus tard ;
  - `planMeals` est une fonction pure (Jest), lue par le plat, par l'urgence des bulles et par le contexte de l'agent ; les parts remplissent les créneaux dans l'ordre, midi et soir compris (la variété viendra avec la phase de la redondance, « variété avec `lastCookedAt` », reportée) ;
  - l'urgence d'un reste devient : le dernier créneau où sa dernière part peut se manger avant sa date, comparé au nombre de parts ; « à finir » dès qu'il n'y a plus de marge ;
  - la Phase 5 garde son ordre : le schéma d'abord (P5-1 à P5-9), puis le calendrier, qui s'appuie sur `cooks` et `itemHistory`.

### P5-13 — Le calendrier se voit au scrub de l'heure, jusqu'à 7 jours tant que ça presse (étend D-058)

- Options (forme, plusieurs possibles) : le scrub de l'heure au-delà de minuit · des satellites datés autour du noyau · une phrase au bandeau ; (horizon) : tant que ça presse, 7 j au plus · toujours 3 j · toujours 7 j ; (créneau sans rien à finir) : le plat du moment · rien de prévu ; (maquette) : session de maquettes · pas de maquette.
- Décision (Thomas) :
  - **le scrub de l'heure** : il va au-delà de minuit ; glisser jusqu'à demain soir montre le plat prévu à ce créneau, avec la lumière de l'heure. Aucun nouveau geste ;
  - **horizon : tant que ça presse, 7 jours au plus** : jusqu'à la date du dernier produit à finir ou du dernier reste ;
  - **un créneau libre montre le plat du moment** : le classement habituel (D-048) choisit ; le calendrier ne fixe que ce qui doit être mangé à temps ;
  - **une session de maquettes**, avec un seul agent de maquette, après la réalisation du schéma et avant celle du calendrier ; Thomas choisit sur la maquette.
- Conséquences (recommandations de la session, à corriger si besoin) : le scrub garde son retour à l'heure réelle (30 s, D-058) et son équivalent accessible (± 30 min, « revenir à maintenant ») ; il gagne peut-être un pas plus grand pour passer d'un créneau à l'autre (à voir sur la maquette) ; la dette « jour du scrub qui ne change pas après minuit » est soldée par cette étape ; P5-9 (pas de maquette) ne vaut que pour le schéma.

### P5-14 — Ouvert ou fermé : une durée une fois ouvert sur le produit, une date d'ouverture sur la ligne (précise D-097, D-175 ; ajoute au schéma de la Phase 5)

- Contexte : sujet transmis le 2026-12-10 par la session de la Phase 4, à la demande de Thomas, en validant la liste des durées (D-175) : « il manque peut-être la notion d'ouvert/fermé ; du lait au placard, fermé, se conserve des mois ; du lait ouvert au frigo, 10 jours ». Les durées de D-175 valent fermé, à l'endroit du produit. Aujourd'hui, l'ouverture passe seulement par la voix : « le jambon est ouvert depuis hier » donne `setExpiry`, une date estimée par le modèle (`expiryTold`), rien dans le catalogue.
- Options et décisions (Thomas, recommandations) :
  - modèle : une durée ouvert sur le produit et une date d'ouverture sur la ligne, échéance calculée par l'app · l'agent estime comme aujourd'hui → **comme proposé** ;
  - le dire : à la voix seulement · voix et un geste → **à la voix seulement** (maintenir sert déjà à racheter ; pas de nouveau geste) ;
  - une cuisine qui baisse un produit sans le finir : l'ouvre d'elle-même · seulement si dit → **d'elle-même** ;
  - l'endroit à l'ouverture (lait UHT : placard vers frigo) : la bulle suit le produit · elle reste → **la bulle suit, d'après le produit**.
- Schéma :

  ```ts
  // products (D-063, D-175)
  /** Jours une fois ouvert (lait 10, crème 4, jambon 3) ; absent : ouvrir ne change rien (pâtes, œufs, pommes). */
  openedShelfLifeDays: v.optional(v.number()),
  /** Où il va une fois ouvert (lait UHT : placard → frigo) ; absent : il reste à `place`. */
  openedPlace: v.optional(place),

  // items.home (D-164)
  /** Ouvert : l'échéance devient min(échéance, openedAt + openedShelfLifeDays), calculée par l'app. */
  openedAt: v.optional(v.number()),
  ```

- Conséquences (recommandations de la session, à corriger si besoin) :
  - **une action `opened` de l'agent** (`product`, `openedOn` facultatif : « depuis hier ») : elle pose `openedAt` et l'app recalcule l'échéance ; annulable par la goutte de retour (D-082). `setExpiry` reste pour une date dite telle quelle (« à finir samedi »), qui garde la priorité (`expiryTold`, D-097) ;
  - **une ouverture implicite** : un niveau ou une taille baissés sans finir (`setLevel` de la fin de cuisine, D-125, ou de l'agent) posent `openedAt` si le produit a une `openedShelfLifeDays` et que la ligne n'est pas déjà ouverte ;
  - **l'endroit** : une ligne ouverte vit à `openedPlace ?? place` ; le produit garde son endroit de produit fermé (D-069, D-162). La bulle change de tas sans réouverture et le bandeau le dit (« Lait → frigo. »). Déposer la bulle sur un autre tas change `place` ou `openedPlace` selon que la ligne est ouverte (D-162) ;
  - **un deuxième paquet** (D-165) : la fusion garde la date la plus proche et l'ouverture du paquet ouvert ; un paquet neuf ne ferme pas la ligne ;
  - **le pourquoi** (D-167) ne change pas : l'ouverture n'est pas une source d'arrivée. Toucher une bulle ouverte peut dire « Ouvert le 09/12 », dans la phrase de la date (à voir en réalisation, sans maquette, D-172) ;
  - **les durées ouvert** : l'agent ajoute une colonne « ouvert » et une colonne « endroit ouvert » à `docs/bilans/durees-catalogue.md`, seulement là où l'ouverture change quelque chose ; Thomas relit ; écrites comme D-175 et D-178, sur `dev`, puis sur prod par une commande qu'il lance ;
  - **le reste** (`portions`) n'a pas d'ouverture : un reste est déjà cuisiné ;
  - la trace d'historique (D-168) garde `openedAt` s'il y en a un, utile plus tard à la mémoire.
- Réalisation : dans l'étape « schéma » de la Phase 5 (D-164 à D-171), avec l'agent (action `opened`, `setLevel`) et le champ (tas d'une ligne ouverte) ; tests Jest de l'échéance d'une ligne ouverte (min des deux, date dite prioritaire, fusion) et de l'ouverture implicite.

### Retours d'usage du 2026-12-10

#### P5-15 — Un geste du système ne réveille plus l'agent (précise D-087, D-095, D-115) : correctif tout de suite, par la session de la Phase 4

- Retour de Thomas : « l'agent vocal s'active tout le temps quand on utilise les gestes de navigation de smartphone […] retour à l'accueil, multitâche […] ça active l'agent car le doigt évidemment touche le bas de l'écran, mais c'est très chiant. » Ce qui s'active le plus souvent : **l'écoute**.
- Diagnostic (code, non reproduit ici) :
  - la zone de l'agent ([AgentLayer.tsx](../../src/ui/AgentLayer.tsx), `bottom: 0`) descend jusqu'au bord de l'écran, dans la barre des gestes d'Android : un glissement « accueil » ou « multitâche » commence par un appui dans la zone, et l'écoute part dès l'appui (D-115) ;
  - quand le système reprend le geste, `onTouchesCancelled` est traité comme un doigt levé (`up`) : un appui de moins de 380 ms devient un toucher bref (l'écriture s'ouvre), un appui plus long laisse partir l'écoute.
- Décision (Thomas) : **les deux corrections, tout de suite**, par la session de la Phase 4, comme D-174 et D-175 :
  1. **un toucher qui commence dans la barre des gestes du système n'est pas à l'agent** : la zone de l'agent s'arrête au-dessus de l'encart des gestes système que donne Android (bas de l'écran), en gardant ses 48 dp ;
  2. **un toucher repris par le système s'efface sans bruit** : un nouvel événement `cancel` de la machine de la voix (`voiceStep`), sans écriture, sans envoi, sans vibration ; l'écoute déjà partie est jetée.
- Conséquences (recommandations de la session, à corriger si besoin) : l'app qui passe en arrière-plan pendant une écoute la jette aussi, sans envoyer ; tests Jest de `voiceStep` (appui puis `cancel` : rien ne s'ouvre ni ne part ; mains libres puis `cancel` : idem) ; essai sur le Pixel : vingt retours à l'accueil et dix multitâches depuis le plat, chez toi et au magasin, sans que l'agent s'active ; maintenir et toucher l'agent marchent comme avant.
- Fait (session de la Phase 4, 2026-12-10, commits 79983ef et 623ebf5) : une deuxième cause s'est ajoutée au diagnostic. Les toiles du plat et de chez toi / du magasin avaient leur propre « toucher sur l'agent » et lisaient un retour à l'accueil qui commence dans la barre comme un toucher bref : une touche qui commence dans la barre est maintenant ignorée par la matière (la cuisine l'excluait déjà). Vérifié sur le Pixel (Cooked dev) : 20 retours à l'accueil, 10 multitâches et 4 touchers dans la barre, sans que l'agent s'ouvre ; 388 tests passent. Pas encore en prod : part avec le prochain build EAS `preview`, qui attend l'accord de Thomas. **Rien à refaire en Phase 5.**

#### Deux besoins à l'ouverture : cuisiner ou faire les courses (noté, pas tranché)

- Retour de Thomas : « Les 2 besoins rapides quand on ouvre l'app : "cuisiner" ou "faire les courses". Au final le fait que le frigo et les courses soient ensemble sur un même écran n'a pas trop de sens. On a rarement voire jamais besoin d'aller sur la vue placard/frigo etc, mais par contre pour les courses ça serait pratique de tomber direct dessus quand on est au supermarché. Ou alors on veut le plat du soir […]. Pour moi ça va avec la remarque future de faire un seul écran avec glissements plutôt que séparer nettement plat de chez toi/magasin. **Faut le noter mais pas le fixer de suite.** »
- À rattacher à l'idée déjà notée dans la roadmap (« le plat en page 0 du champ […], les bulles qui passent d'une page à l'autre », notes `idee-plat-onglet-0.md`) : l'app s'ouvre sur l'un des deux besoins (le plat, ou le magasin quand on y est), « chez toi » devient une vue de second plan.
- Rien n'est décidé ni construit : sujet à reprendre avec Thomas, avec son interview et sans doute une maquette, quand il le voudra.

## Schéma retenu

Les choix de Thomas sont dans P5-1 à P5-9. Le détail technique est une recommandation de la session, à corriger si besoin : `ideaAskedAt` dans `home`, la dernière écriture gagnante par partie, les écritures par intention, les clés de bulle, la priorité d'une date dite dans une fusion.

```ts
/** Le pourquoi (P5-4, modifie D-033) : le téléphone en fait la phrase, dans sa langue et à son heure. */
export const why = v.object({
  source: v.union(
    v.literal("shopping"),
    v.literal("told"),
    v.literal("added"),
    v.literal("rebuy"),
    v.literal("recipe"),
    v.literal("cooked"),
    v.literal("finished"),
  ),
  at: v.number(),
  /** Source `recipe` : la clé de la recette, ou d'un assemblage (`assembly:<base>+…`). */
  recipe: v.optional(v.string()),
});

/** Chez toi (P5-1) : la bulle de l'écran Chez toi. */
const home = v.object({
  /** 0..1 : taille (frais) ou niveau (réserve, `products.isReserve`). */
  quantity: v.number(),
  /** ms epoch : la plus proche des paquets fusionnés (P5-2). */
  expiresAt: v.optional(v.number()),
  /** La date a été dite (D-097). */
  expiryTold: v.optional(v.boolean()),
  /** Entré chez toi : le début de sa trace (P5-5). */
  since: v.number(),
  why,
  /** Un reste (D-135, D-136) : ses portions, et s'il fait un plat entier ou un ingrédient. */
  portions: v.optional(v.number()),
  leftoverKind: v.optional(v.union(v.literal("dish"), v.literal("ingredient"))),
  /** Une idée a été demandée pour le finir (D-142) : une fois par séjour chez toi. */
  ideaAskedAt: v.optional(v.number()),
  /** La dernière écriture gagne, partie par partie (D-036). */
  updatedAt: v.number(),
});

/** Sur la liste (P5-1) : la bulle du magasin. */
const list = v.object({
  state: v.union(v.literal("buy"), v.literal("taken")),
  why,
  updatedAt: v.number(),
});

export default defineSchema({
  // …authTables, products, recipes, agentCalls inchangés

  /** Une ligne par produit et par compte (P5-1) : elle vit tant que `home` ou `list` existe. */
  items: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    home: v.optional(home),
    list: v.optional(list),
  }).index("by_userId_and_catalogKey", ["userId", "catalogKey"]),

  /** Un séjour chez toi, de l'entrée à la sortie (P5-5, P5-6) : pour la mémoire des goûts, plus tard. */
  itemHistory: defineTable({
    userId: v.id("users"),
    catalogKey: v.string(),
    since: v.number(),
    endedAt: v.number(),
    ending: v.union(
      v.literal("finished"),
      v.literal("cooked"),
      v.literal("thrown"),
    ),
    /** Comment il était arrivé. */
    why,
    /** Ce qu'il en restait en partant (0..1). */
    quantity: v.number(),
    portions: v.optional(v.number()),
  }).index("by_userId_and_endedAt", ["userId", "endedAt"]),

  /** Une cuisine terminée (P5-7), assemblages compris. */
  cooks: defineTable({
    userId: v.id("users"),
    /** Clé de la recette, ou `assembly:<base>+…` (D-137). */
    dish: v.string(),
    at: v.number(),
    meals: v.number(),
    /** Portions gardées en restes (0 : aucune). */
    leftovers: v.number(),
  }).index("by_userId_and_at", ["userId", "at"]),

  agentActions: defineTable({
    // … inchangé, sauf :
    changes: v.array(
      v.object({
        table: v.union(
          v.literal("items"),
          v.literal("itemHistory"),
          v.literal("cooks"),
          v.literal("products"),
          v.literal("recipes"),
        ),
        /** `items` : la `catalogKey` ; `itemHistory` : `<catalogKey>@<endedAt>` ; `cooks` : `<dish>@<at>`. */
        key: v.string(),
        before: v.union(v.any(), v.null()),
      }),
    ),
  }),
});
```

Disparaissent de `items` : `clientId`, `text`, `aisle`, `color`, `isReserve`, `state`, `source`, `why` (texte), `removedAt`, `updatedAt` (au niveau de la ligne), l'index `by_userId_and_clientId`. La source (`source`) n'existe plus que dans `why`.

Les écritures du téléphone (file hors ligne, D-036) visent un produit et disent une intention, chacune avec son identifiant (`id`, rejeu sans doublon) et l'heure du geste :

| Écriture                  | Ce qu'elle fait                                                                                                                                                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list`                    | `list = buy` (ajout à la liste, racheter) ; crée la ligne si besoin                                                                                                                                                                                                                     |
| `take` / `untake`         | `list.state` passe à `taken` ou revient à `buy`                                                                                                                                                                                                                                         |
| `unlist`                  | `list` disparaît, sans trace (P5-6)                                                                                                                                                                                                                                                     |
| `stow`                    | rangé : `list` disparaît, `home` naît ou fusionne (P5-2)                                                                                                                                                                                                                                |
| `have`                    | dit ou ajouté chez toi : `home` naît ou fusionne, la liste aussi est quittée (D-069)                                                                                                                                                                                                    |
| `end`                     | `home` disparaît, trace `finished` ou `thrown` ; une réserve finie repart vers la liste (D-028)                                                                                                                                                                                         |
| `restore`                 | l'ombre : remet la ligne exactement comme avant le geste (`home` **et** `list`) et retire la trace de cette sortie, s'il y en a une. Une réserve vidée perd la `list` que le geste avait créée ; un achat défait remet la `list` et le `home` d'avant la fusion (date, taille, `since`) |
| `setLevel`, `setPortions` | taille, niveau, portions d'un reste mangé (une portion à zéro : `end` `finished`)                                                                                                                                                                                                       |

Un mot tapé hors ligne voyage avec son texte (`text`) à la place de la clé ; `items` le reconnaît ou crée le produit (`productForText`, D-063) avant d'écrire. La règle de fraîcheur vaut partie par partie : une écriture sur `home` plus ancienne que `home.updatedAt` ou que la dernière sortie du produit (`itemHistory.endedAt`) est ignorée ; une écriture sur `list` ne se compare qu'à `list.updatedAt` (une coche faite hors ligne avant une sortie chez toi reste valable).

## Fichiers touchés

Convex :
- `convex/schema.ts` : P5-1 à P5-7 ;
- `convex/items.ts` : `list` (ne lit que le vivant, plus de filtre), les écritures par intention, `playDemo`, `claimIdea` (sur `home`) ;
- `convex/products.ts` : `setAisle` (P5-3) ; `productForText` ; `renameKey` : si la clé d'arrivée a déjà une ligne, les deux se fusionnent par la règle de P5-2 (Convex n'impose pas l'unicité, et `.unique()` lèverait une erreur sur deux lignes) ; les traces et les `cooks` changent de clé aussi ;
- `convex/ephemeral.ts` : « plus chez toi » = pas de `home` ;
- `convex/agent/plan.ts` : `itemWritesFor`, `applyWrites`, `reexpire`, `undoStep` sur la nouvelle forme, traces comprises ;
- `convex/agent/tools.ts` : `writeItems`, `journal`, `touchedItems`, `undoAction`, `confirmDeletion` (un produit supprimé : sa ligne sort sans trace), `listIngredients` (pourquoi `recipe`), `storeLeftover` (fusion, P5-2), `finishWrite` (`setLevel`, traces `cooked`, ligne `cooks`), `finishContext` ;
- `convex/agent/calls.ts` (contexte du modèle : chez toi et sur la liste), `convex/agent/prompt.ts` si les mots changent, `convex/agent/recipe.ts` ;
- `convex/demo.ts` : `reset` vide aussi `itemHistory` et `cooks` ;
- `convex/agent/__tests__/plan.test.ts`.

Téléphone :
- `src/data/items.ts`, `itemsStore.ts`, `outbox.ts`, `localStore.ts` : type `Item`, écritures par intention, dernière écriture gagnante par partie, **clés MMKV versionnées** (le cache et la file de l'ancienne forme sont abandonnés au premier lancement) ;
- `src/data/agent.ts` (items touchés par l'agent) ;
- `src/engine/useField.ts`, `src/engine/physics/field.ts` : clé de bulle `<catalogKey>:home|list`, fin de l'alias `-reN` ;
- `src/features/fridge/` : `FridgeScreen.tsx` (ombre), `logic/fieldItems.ts` (`toFieldItem`, `writesFor`, `toldAtHome`), `logic/matcher.ts` (`listedItemOf` devient une lecture de `list`), `logic/places.ts`, `logic/agentEntry.ts`, `fieldA11y.ts`, `fieldMessages.ts`, `data/demoItems.ts`, `logic/demoSeed.ts` ;
- `src/features/dish/` : `DishScreen.tsx` (reste mangé), `useIdeas.ts`, `logic/ideas.ts`, `logic/assembly.ts`, `logic/deck.ts`, `dishMessages.ts`, `dishA11y.ts`, `dishScene.ts` ;
- `src/features/cook/CookScreen.tsx` ;
- une fonction pure `whyText` (P5-4) ; `src/i18n/locales/fr.ts`, `en.ts` (`why.added`, `why.recipeGone`, retrait des phrases de la démo devenues inutiles) ;
- `src/ui/BenchPanel.tsx` ;
- les tests Jest de ces dossiers (`outbox`, `fieldItems`, `matcher`, `places`, `fieldMessages`, `dishMessages`, `deck`, `assemblyDeck`, `field`, fixtures).

Documentation (orchestrateur) : `docs/decisions.md`, `docs/glossary.md` (`home`, `list`, `itemHistory`, `cooks`, `why` structuré, `ending` ; les lignes « états » et « sources » changent), et **`CLAUDE.md`** : la phrase « Exception : une recette garde la langue où elle est écrite (D-053), comme le « pourquoi » d'une bulle (D-033) » devient fausse avec P5-4 (seul le titre d'une recette, cité dans un pourquoi, garde sa langue).

## Passage sur prod

Le schéma neuf refuse les items de l'ancienne forme : Convex valide les documents existants au déploiement. Les `items` de prod doivent donc être vidés **avant** le déploiement, sans script de migration (cadrage). `agentActions` aussi : ses `before` sont des items de l'ancienne forme, qu'une goutte de retour réinsérerait. Chaque écriture sur prod se fait avec le oui explicite de Thomas au moment où elle a lieu ; une correction de données reste une commande qu'il lance lui-même, sauf accord (D-160).

0. **Ordre avec la Phase 4** : la session de la Phase 4 partage ce dossier, `dev` et `main`. Dès que le schéma neuf est sur `main`, tout build `preview`, même un correctif de la Phase 4, le déploierait sur prod, qui le refuserait tant que ses items ont l'ancienne forme. Décision (Thomas, 2026-12-01) : **la réalisation de la Phase 5 commence après la clôture de la Phase 4.**
1. **La réalisation est finie et vérifiée sur `dev`** et sur le Pixel (release locale de Cooked dev), étapes 1 à 4 ci-dessous.
2. **Thomas note son stock s'il le veut** (une capture de Chez toi et du magasin) et vérifie que rien n'attend sur le téléphone (réseau présent, dernier geste passé).
3. **Sauvegarde** : `convex export --prod` hors du dépôt, comme le 30/11 (lecture seule).
4. **Thomas arrête d'utiliser Cooked** jusqu'à l'étape 7 : l'ancienne app écrirait des items de l'ancienne forme.
5. **Oui de Thomas, puis vider `items` et `agentActions` de prod**, par la méthode déjà employée (bilan de la Phase 2) : une commande que Thomas lance lui-même, `pnpm exec convex import --prod --table items --replace <fichier vide>.jsonl`, puis la même pour `agentActions`. Le compte, `products`, `recipes` et `agentCalls` restent. Une idée éphémère autour d'un reste (D-136) s'efface à la première écriture d'item suivante.
6. **Oui de Thomas pour le build EAS `preview`** (quota, D-160) : il déploie Convex prod d'abord (D-060). Si le déploiement refuse le schéma (un item réécrit entre-temps), on revient à l'étape 5.
7. **Installer le build** : au premier lancement, l'app abandonne le cache et la file de l'ancienne forme (clés versionnées).
8. **Thomas ressaisit son stock** ; un reste fait maison se redit à l'agent (D-161).

## Étapes de réalisation

1. **Schéma et Convex.** `schema.ts`, `items.ts` (écritures par intention), `products.setAisle`, `ephemeral.ts`, `demo.ts` ; la démo rejouée sur `dev` avec des pourquoi structurés. Fonctions pures de la ligne (`stow`, `have`, `end`, `restore`, fusion P5-2) testées en Jest.
   - Critères : `tsc`, Biome et Jest passent ; `convex dev` accepte le schéma après `demo:reset` ; une ligne par produit au plus, vérifié par un test ; fusion de deux paquets : date la plus proche, `since` du premier, portions additionnées ; `restore` remet la ligne entière (une réserve vidée puis restaurée n'est plus sur la liste ; un achat fusionné puis restauré retrouve sa `list` et son ancien `home`).
2. **Agent.** `plan.ts`, `tools.ts`, `calls.ts`, `finish.ts` si besoin : actions sur la nouvelle forme, traces, `cooks`, journal et goutte de retour.
   - Critères : `plan.test.ts` couvre fini (trace `finished`), réserve finie (trace et liste), cuisine (traces `cooked`, ligne `cooks`), reste fait maison fusionné ; défaire une phrase retire ses traces et sa ligne `cooks`, et remet les lignes ; « retire le lait de la liste » ne laisse pas de trace.
3. **Téléphone.** Couche `src/data/` (file par intention, clés MMKV versionnées), champ (clés de bulle), écrans frigo, magasin, chez toi, plat, cuisine ; `whyText` ; TalkBack.
   - Critères : tests Jest de `outbox` (rejeu sans doublon, dernière écriture par partie, écriture plus ancienne qu'une sortie ignorée), `whyText` (fr et en, recette disparue, assemblage), `fieldA11y` (chaque geste a son action, chaque libellé existe en fr et en, D-059).
4. **Vérification sur le Pixel** (Cooked dev, release locale), checklist :
   - racheter garde la bulle chez toi et en met une au magasin ; ranger fusionne : une bulle, date la plus proche ;
   - retaper un produit déjà chez toi ne crée plus de deuxième bulle ;
   - jeter puis toucher l'ombre : la bulle revient, pas de trace (lu sur `dev`) ; fini, jeté, cuisiné : une trace avec la bonne sortie ;
   - la goutte de retour défait une phrase de l'agent, traces comprises ;
   - au magasin en mode avion : cocher, ranger, un mot inconnu ; puis synchronisation sans doublon ;
   - changer la langue du téléphone change le pourquoi ;
   - déposer une bulle sur un autre rayon au magasin change le rayon du produit ;
   - fin de cuisine : stock, restes, une ligne `cooks` ;
   - chauffe du frigo (D-040), comme à chaque phase.
5. **Passage sur prod**, dans l'ordre ci-dessus, chaque écriture avec le oui de Thomas.
6. **Maquette du calendrier** (P5-13), par une session de maquettes : le scrub au-delà de minuit, le plat prévu par créneau, l'orange « à commencer », la phrase du bandeau s'il y en a une. Thomas choisit.
7. **Calendrier implicite** (P5-12, P5-13) : `mealSkips`, action `skipMeal` de l'agent, `planMeals` (fonction pure), l'urgence des restes par parts et créneaux, le plat du créneau au scrub, le plan dans le contexte de l'agent.
   - Critères : tests Jest de `planMeals` (3 parts qui tiennent jusqu'à samedi, un soir sauté, horizon de 7 jours, créneau libre = plat du moment, créneau passé sans rien dit) ; l'action `skipMeal` défaite par la goutte de retour ; sur le Pixel, scrubber jusqu'à demain soir montre le plat prévu ; « qu'est-ce que je mange demain soir ? » répond d'après le plan ; chauffe du plat inchangée.

Correctifs immédiats, hors Phase 5 (P5-10, P5-11), par la session de la Phase 4 avant sa clôture (Thomas, 2026-12-02) :
- **P5-10** : `defaultAssembly` (un reste au rôle simple passe en premier et remplace le féculent par défaut), consignes `leftover` et fin de cuisine (`prompt.ts`, `finish.ts`, `leftoverSchema`), test Jest « steak et courgettes » ;
- **P5-11** : `SHELF_LIFE_DAYS` relevés pour les mots nouveaux ; consigne de `shelfLifeDays` « réaliste, pas prudent » (`schemas.ts`, `prompt.ts`) ; une liste des durées de tout le catalogue alimentaire, proposée par l'agent, relue par Thomas, puis écrite sur `dev` et, avec son oui, sur prod par une commande qu'il lance ;
- vérification sur le Pixel : avec un steak à finir et des courgettes cuisinées, le plat de midi est « steak et courgettes » ; un produit nouveau (pommes de terre, œufs) reçoit une date plausible.

## Reste ouvert

- Les autres retours d'usage de prod, à venir.
- La variété (« pas deux repas identiques de suite », P5-12) : avec la phase de la redondance, reportée.
- Les items déjà chez toi quand les durées du catalogue changent (P5-11) : redatés ou non, à trancher en réalisation avec Thomas.
- Une mise à jour de l'agent pour qu'il **lise** `itemHistory` ou `cooks` : non, pas avant la phase de la mémoire des goûts (avec son interview).
- Dette « Le champ est construit une fois : un item ajouté ailleurs n'apparaît qu'à la réouverture » : non touchée, sauf si la clé de bulle par produit la règle d'elle-même.
- `setAisle` au magasin touche la dette « Ordre des rayons appris » sans la trancher : le rayon d'un produit change, l'ordre des rayons non.
