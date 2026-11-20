# Bilan de la session de réalisation : Phase 3 (l'agent)

Sessions du 2026-11-18 au 2026-11-19 avec Thomas, sur le plan de `docs/bilans/phase-3-decision.md` (étapes 0 à 7, D-077 à D-097).
Ce bilan ne modifie ni `docs/decisions.md` ni `docs/roadmap.md` : l'orchestrateur les met à jour à partir d'ici, en numérotant les décisions prises en route à partir de D-105 (D-098 à D-104 sont prises par la chauffe et le plat, le 2026-11-19 et le 2026-11-20).

## Ce qui est livré

| #   | Étape                                    | Commits                                                          | Vérification                                                                                                                                                                                                                                                                      |
| --- | ---------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Chauffe et données                       | `87c6cf4`, `b34dc91`                                             | `place` obligatoire, échéance depuis la conservation du produit ; `demo:reset {itemsOnly:true}` sur `dev` ; chauffe de Chez toi avec le portail (voir plus bas).                                                                                                                  |
| 1-2 | Socle de l'agent dans Convex, ses outils | `d50308e`                                                        | Jest (schémas, coût, plan, retour arrière) ; sur `dev`, 14 phrases fr et en de la checklist : toutes les actions attendues ; exécution, confirmation, annulation et refus vérifiés sans modèle.                                                                                   |
| 3   | L'agent en texte, sur les trois écrans   | `091aefd`, `6b0906a`, `d4ed56f`, `85e0b54`, `f1cb283`, `d2251de` | Pixel (Thomas, puis adb) : saisie, réflexion sous voile, goutte de retour, goutte de confirmation, hors ligne, matière inactive sous le voile sur les trois écrans.                                                                                                               |
| 4   | Produit inconnu                          | `170697a`                                                        | Jest (dates « samedi » ou « vers le 10/12 », recalcul d'échéance) ; Pixel : « chorizo », mot seul envoyé à l'agent, rien ne part hors ligne.                                                                                                                                      |
| 5   | Recettes                                 | `dfbb342`, `eb46dbc`, `8903453`, `3071fad`                       | Sur `dev` et le Pixel (Thomas) : tiramisu écrit (13 s), quiche corrigée (« four à 200 °C »), ingrédients manquants listés, interview avant une recette large (tarte aux fraises), une demande n'écrit qu'une fois.                                                                |
| 6   | La voix                                  | `a51d25f`, `76729ed`, `b09d48e`, `c8cb66f`, `5a37236`, `92762bc` | Jest (machine d'états du geste, détection de voix dans le WAV) ; Pixel par adb avec une voix du Mac : maintien court envoyé et répondu, toucher bref = écrire, glissé dehors = rien, mains libres jusqu'au silence ; Thomas le 2026-11-19 au matin : « tout a l'air de marcher ». |
| 7   | Fin de phase                             | ce bilan, `measure-heat.sh` (`AGENT=1`)                          | Chauffe mesurée avec et sans l'agent (voir plus bas) ; checklist ci-dessous.                                                                                                                                                                                                      |

Qualité à chaque commit : Biome, `tsc` (app et Convex), Jest (248 tests au dernier commit), `check:design-system`.

### Sur le Pixel 11 Pro, en fin de phase

- **Cooked dev** (`fr.thomasgendron.cooked.dev`, `dev`) : release locale (D-090) de `92762bc`, installée le 2026-11-19 avant les mesures de chauffe.
- **Cooked** (`prod`) : inchangé pendant la phase (aucun `convex deploy` ni import sur `prod`).

## Mesures de chauffe

Pixel 11 Pro, release locale de Cooked dev, débranché, 10 min de gestes continus (`scripts/bench/measure-heat.sh`, `docs/bench/`).

| Mesure                                                             | Température batterie   | État thermique | Couche Skia                                         | Interface React Native |
| ------------------------------------------------------------------ | ---------------------- | -------------- | --------------------------------------------------- | ---------------------- |
| Référence D-040 (frigo, gluant)                                    | 27,2 → 32,2 °C (+5,0)  | 0 → 0          | 120 Hz, 0 perdue                                    |                        |
| Étape 0 : Chez toi + portail (`PORTAL=1`, 26 cycles)               | 24,0 → 32,4 °C (+8,4)  | 0 → 0          | 120 Hz, 22 perdues sur 72 152 (changements d'écran) | 0,76 % saccadées       |
| Témoin, Chez toi seul (2026-11-19 11:16, 36 cycles)                | 28,1 → 37,8 °C (+9,7)  | 0 → 1          | 125 img/s, 0 perdue sur 73 409                      | 1,31 % saccadées       |
| Étape 7 : Chez toi + portail + agent (2026-11-19 10:44, 19 cycles) | 27,9 → 37,3 °C (+9,4)  | 0 → 0          | 125 img/s, 11 perdues sur 73 455                    | 1,54 % saccadées       |
| Chez toi seul après D-098 (2026-11-20 11:38, 35 cycles)            | 23,9 → 36,3 °C (+12,4) | 0 → 0          | 122 img/s, 0 perdue sur 70 893                      | 2,40 % saccadées       |
| Chez toi seul après D-098 (2026-11-20 12:43, 36 cycles)            | 25,8 → 37,2 °C (+11,4) | 0 → 0          | 117 img/s, 0 perdue sur 69 239                      | 3,87 % saccadées       |

**Lecture.** L'agent n'ajoute pas de chauffe mesurable : le même matin, au même départ (28 °C), Chez toi avec le portail et une question à l'agent par cycle monte de 9,4 °C, Chez toi seul de 9,7 °C (avec plus de gestes par cycle, faute de temps passé à attendre l'agent). Mais Chez toi dépasse la référence de D-040 d'environ 4,5 °C, et le témoin atteint l'état thermique 1 (léger) : la régression est dans l'écran Chez toi lui-même, d'avant cette phase (la mesure du frigo était déjà en dette à la fin de la Phase 2), pas dans l'agent. L'étape 0 (+8,4 °C, départ à 24 °C) va dans le même sens. La fluidité tient : 125 img/s sur la couche Skia, presque aucune image perdue.

`AGENT=1` ajoute à chaque cycle une question écrite qui ne change rien (« il me reste du riz ? ») : l'agent réfléchit (animation de la maquette 03 sous le voile), puis répond au bandeau. Environ 0,011 € par cycle, soit 0,30 € la mesure.

**Après D-098 (gluant en demi-résolution, liquide à 50 %).** Chez toi seul, le 2026-11-20, part de 23,9 °C (le téléphone avait refroidi plus bas que le témoin) et finit à 36,3 °C : 1,5 °C de moins que le témoin à l'arrivée, sans état thermique 1, mais un écart de +12,4 °C. Un départ plus froid laisse plus de marge avant que le téléphone ne rende sa chaleur : les deux écarts ne se comparent pas directement, et rien ne montre encore que D-098 ramène Chez toi vers la référence. Une deuxième mesure, partie de 25,8 °C, finit à 37,2 °C (+11,4 °C), sans état thermique 1 : 0,6 °C de moins que le témoin à l'arrivée. **D-098 ne ramène pas Chez toi vers la référence** : le gain est au mieux d'un demi-degré, et Chez toi reste à environ +10 °C contre +5,0 pour D-040. La couche Skia tient 117 img/s sans image perdue, mais l'interface React Native saccade un peu plus (3,9 %). Le plat après le gluant unique (D-102) n'est pas encore mesuré.

Les mesures de l'étape 7 sont `docs/bench/heat-2026-11-19_1044.md` et `docs/bench/heat-2026-11-19_1116.md`, refroidissement écran éteint jusqu'à 28,2 °C entre les deux.

## Latence et coût (`agentCalls` sur `dev`, du 2026-11-18 10:30 au 2026-11-19 10:05)

122 appels, 1,60 € au total. Gemini 4 Hydrogen, réflexion `low`.

| Appel                        | Nombre (réussis)  | Latence du modèle p50 / p90 | Jetons d'entrée (moy.) | Sortie / réflexion (moy.) | Coût moyen |
| ---------------------------- | ----------------- | --------------------------- | ---------------------- | ------------------------- | ---------- |
| Phrase écrite (`reply`)      | 75                | 3,0 s / 4,4 s               | 6 887, cache 39        | 78 / 176                  | 0,012 €    |
| Phrase dite (`reply`, audio) | 25                | 3,2 s / 5,3 s               | 8 014 dont 238 audio   | 76 / 209                  | 0,014 €    |
| Recette (`recipe`)           | 13 (+ 3 refusées) | 8,8 s / 11,6 s              | 5 231                  | 1 426 / 404               | 0,022 €    |

- L'aller-retour vu sur le téléphone ajoute environ 1 s (3,8 à 5,1 s mesurés à l'étape 1).
- Le maximum, 170 s, date de la surcharge du 2026-11-18 matin (facturation pas encore activée, 503 « high demand »).
- **Coût mensuel** : à 15 phrases par jour, 5,5 à 6,5 € par mois, sous le plafond de 10 € (D-079), mais loin du « moins de 1 € » du comparatif. La cause : le contexte (produits, items, recettes) fait ~6 900 jetons à chaque appel, et le cache implicite de Gemini n'est presque jamais touché (39 jetons en moyenne).
- **Recettes refusées** : 3 sur 16, par la validation (`validateRecipe`), surtout des couleurs hors `#rrggbb` avant le renforcement de la consigne. La question ouverte « réflexion plus poussée pour les recettes » peut attendre : pas assez d'échecs pour trancher.

## Checklist manuelle de fin de phase

Légende : ✅ vérifié (où), ⬜ à cocher par Thomas sur le Pixel.

**Instructions par écrit**
- ✅ « j'ai fini la crème », « il faut racheter des lentilles », « pas besoin de lait finalement », « j'ai acheté du jambon », « j'ai fini mes courses », « j'ai fini la crème et rachète du lait », « le jambon est ouvert depuis hier », « les œufs tiennent 4 semaines », « il me reste du riz ? », phrase ambiguë (« crème » → question et 3 réponses) : les actions attendues sur `dev` (étape 1) ; bandeau, matière et goutte de retour vus par Thomas sur le Pixel (étape 3).
- ✅ Reprendre une question en rouvrant l'agent : le fil vit désormais 10 s (voir les écarts), vérifié sous 10 s et après (Thomas, Pixel, 2026-11-20).
- ✅ Goutte de retour : bleue, sur l'épaule droite, sur les trois écrans, annule depuis une autre page (Pixel, étape 3) ; ✅ « annule » dit ou écrit (Thomas, Pixel, 2026-11-20 ; il doute de l'utilité de « annule » à l'écrit, la goutte de retour étant « bien plus rapide »).
- ✅ Animation de réflexion sur les trois écrans ; le bandeau dit ce que fait l'agent pour une recette.

**Confirmation**
- ✅ « supprime le kiwi » : goutte de confirmation (sans fil, voir les écarts) ; toucher dehors ou fermer garde, toucher ou dire « oui » supprime (Pixel, étape 3).
- ✅ La jeter, la maintenir ; deux suppressions à la suite ; produit utilisé par une recette refusé (Thomas, Pixel, 2026-11-20).

**Produit inconnu**
- ✅ « chorizo » chez toi ; « j'ai acheté des haricots verts » en un temps (étape 1 et Pixel).
- ✅ Mode avion : un mot seul ne part plus du tout (décision de Thomas, voir les écarts) ; seules les gouttes de suggestion ajoutent.

**Recettes**
- ✅ Tiramisu depuis chez toi : portail vers le plat, recette au centre, durée et équipement au bandeau, en français ; « four à 200 °C » corrige la quiche.
- ✅ Toucher le plat ou l'amener vers l'agent : il frémit (Thomas, Pixel, 2026-11-20).

**Voix**
- ✅ Maintenir : mots partiels, relâcher envoie ; mains libres, arrêt au silence ; glisser dehors annule (adb et Thomas, étape 6).
- ✅ En mains libres, toucher dehors annule ; mode avion : maintenir dit qu'il faut du réseau ; la même phrase avec l'app en anglais (Thomas, Pixel, 2026-11-20 ; la marque hors ligne arrive avec un peu de retard après le mode avion, « on s'en fout, c'est parfait »).

**Hors ligne et coût**
- ✅ Marque hors ligne sur les trois écrans, phrase refusée en rouge et gardée (Pixel, étape 3).
- ✅ Coupe-circuit : `AGENT_BUDGET_EUR` abaissé à 0,01 € sur `dev`, l'agent dit que le budget du mois est atteint, puis la variable est retirée (Thomas, Pixel, 2026-11-20).
- ✅ `agentCalls` montre coût et latence de chaque appel (tableau ci-dessus).

**Accessibilité (D-059)**
- ✅ Jest : chaque geste de l'agent (écrire, parler) et de ses gouttes (réponse, confirmation, retour) a son action nommée, en fr et en.

**Sobriété et non-régression**
- ✅ Chauffe sur 10 min mesurée : pas de régression due à l'agent, mais Chez toi au-dessus de la référence (dette 1) ; 120 Hz tenus. ❌ Animation de réflexion après l'arrière-plan : pendant « J'écris le tiramisu au spéculoos », quitter l'app puis revenir laisse le bandeau mais plus l'animation de l'agent (Thomas, Pixel, 2026-11-20 ; dette 10). ✅ Arrêtée en mouvement réduit (Thomas, Pixel, 2026-11-20 : « les mouvements réduits, on s'en fout un peu. Mais c'est validé »).
- ✅ Gestes du plat, de chez toi et du magasin utilisés tout au long des essais, sans régression signalée par Thomas.
- ⬜ Après le 1er décembre : le build `preview` déploie `prod`, Cooked a l'agent.

## Écarts aux décisions

- **API de Gemini** : l'API Interactions (`/v1beta/interactions`, `Api-Revision: 2026-05-20`), que la documentation de Google met en avant, plutôt que `generateContent`. Audio à 32 jetons par seconde (le comparatif disait 25).
- **Goutte de confirmation sans fil** : elle flotte au-dessus de l'agent, dans son gluant ; mêmes gestes (D-081 parlait d'un fil qui casse).
- **Voile** : le fond se brunit dès que l'agent est ouvert (saisie, réflexion, question, confirmation), la matière derrière est inactive, portail compris, sur les trois écrans ; la phrase en réflexion est posée sur un halo.
- **Gouttes de suggestion** : seulement quand un mot tapé correspond à un produit, jamais à l'ouverture.
- **Plus de variante B (D-086, D-097)** : un mot inconnu tapé en ligne part à l'agent comme une phrase ; plus de complétion à la synchronisation (`completeProduct` non construit).
- **Recettes** : la longue attente se dit « puis 4 h d'attente » (le `timerTag` est dans la langue de la recette) ; équipement limité à four, cuiseur à riz, batteur (une cocotte ne se distingue pas d'une casserole dans `visual`) ; champ `notADish` pour refuser ce qui n'est pas un plat.
- **Fil de l'agent** : la transcription d'une phrase dite y entre, pour que la suite soit comprise ; le modèle reçoit quand même l'audio, jamais la transcription seule (D-087).
- **Voix (D-087, D-095)** :
  - l'écoute commence dès l'appui ; un toucher bref où rien n'est dit ouvre l'écriture ;
  - mains libres à 2 s tenues (1 s dans D-095) ;
  - « rien d'entendu, rien ne part » est décidé par le fichier audio lui-même (niveau RMS par morceaux de 100 ms), pas par la reconnaissance du téléphone, qui arrive 1 à 3 s en retard et répond « no-speech » sur une phrase courte ;
  - la reconnaissance sur l'appareil du Pixel (Android System Intelligence) a été essayée puis retirée : sans pack de langue elle échoue, avec lui elle refuse l'audio que le module lui fait passer pour l'enregistrer, et ses erreurs tardives laissaient un micro fantôme ; la reconnaissance passe par le service de Google habituel ;
  - le bord de l'agent ondule avec la voix (maquette 03) ; la lumière qui suit le doigt n'est pas faite (Thomas ne la réclame pas).
- **Idempotence** : chaque demande porte un `requestId` (index `agentActions.by_requestId`) ; une correction de recette s'était faite deux fois, la seconde défaisant la première.
- **Mesure de chauffe** : `AGENT=1` dans `measure-heat.sh`, une question écrite par cycle.

## Décisions prises en route (pour D-105 et suivantes)

| Date et heure     | Décision                                                                                                                                                                                                                                                                        | Mots de Thomas                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-18        | D-092 confirmé : erreurs en rouge (#FF6B6B la nuit, #C2362F le jour), marque hors ligne dans le bandeau à côté du surtitre, sur les trois écrans.                                                                                                                               | « Oui, comme la 01 »                                                                                                                                            |
| 2026-11-18        | D-081, plusieurs suppressions : toucher en dehors garde celle-ci et passe à la suivante, comme toucher l'agent ; fermer l'agent garde toutes celles qui restent.                                                                                                                | « Dehors = suivante aussi »                                                                                                                                     |
| 2026-11-18        | Sur le plat, un produit connu tapé seul va sur la liste (D-084 disait « là où tu es »).                                                                                                                                                                                         | « Sur la liste »                                                                                                                                                |
| 2026-11-18 11:10  | Gemini 4 Hydrogen seul ; l'essai de 3.8 Flash pendant les 503 est abandonné (la facturation n'était pas activée).                                                                                                                                                               | « on peut oublier Flash 3.8 et repartir sur uniquement Hydrogen »                                                                                               |
| 2026-11-18 ~12:00 | Entrée envoie toujours à l'agent, même un mot seul ; les gouttes de suggestion ajoutent en local (modifie D-084).                                                                                                                                                               | « au lieu d'envoyer lait, bah tu tapes lait. Si jamais j'envoie, ça part à l'agent, mais sinon, ça a les propositions et juste je clique et ça l'ajoute »       |
| 2026-11-18 12:20  | Goutte de confirmation sans fil, qui flotte comme une bulle, mêmes gestes (modifie D-081).                                                                                                                                                                                      | « retirer cette espèce de fil … pas forcément très cohérent avec le reste de l'application »                                                                    |
| 2026-11-18 12:20  | Voile : pendant la réflexion, le fond se brunit, seuls la phrase et l'agent restent ; étendu à la saisie, la question et la confirmation.                                                                                                                                       | « brunir le fond et laisser que mon texte et l'agent avec l'animation de réflexion »                                                                            |
| 2026-11-18 12:45  | Pas de gouttes de suggestion à l'ouverture, seulement quand un mot tapé correspond.                                                                                                                                                                                             | « si j'ouvre juste, il n'y a pas de raison qu'il y ait les bulles »                                                                                             |
| 2026-11-18 12:45  | Agent ouvert = tout derrière grisé et inactif, portail compris, pareil sur les trois écrans.                                                                                                                                                                                    | « j'aime pas le fait qu'il y ait des comportements différents pour une même action »                                                                            |
| 2026-11-18 13:35  | Un mot inconnu tapé en ligne part à l'agent comme une phrase : plus de variante B (modifie D-086, D-097).                                                                                                                                                                       | « comme si j'avais dit ajoute le chorizo »                                                                                                                      |
| 2026-11-18 13:35  | Hors ligne, Entrée ne fait rien partir, même un mot seul ; seules les gouttes de suggestion ajoutent (modifie D-084).                                                                                                                                                           | « si je dis n'importe quoi en 1 mot hors ligne, genre cassoulet, ça ajoutera une bulle cassoulet ce qui n'a pas de sens »                                       |
| 2026-11-18 15:00  | Le fil vit 10 s après la réponse, instruction exécutée comprise (D-080 : 5 s, fil fermé par une instruction) ; à la réouverture, la dernière réponse de l'agent revient au bandeau.                                                                                             | « 10s je pense que c'est suffisant », « réafficher la réponse précédente de l'agent en haut à gauche lorsque l'on ouvre l'agent si jamais ça continue le feed » |
| 2026-11-18 15:10  | Pour une recette large, l'agent interroge avant d'écrire (pâte maison ou du commerce…), et écrit une recette complète.                                                                                                                                                          | « je préfère un système d'interview »                                                                                                                           |
| 2026-11-18 16:10  | L'écoute commence dès l'appui ; un toucher bref = écrire ; la voix est le mode principal (modifie D-087, D-095).                                                                                                                                                                | « les 380 ms d'attente se ressentent énormément… il faudrait que ce soit instantané », la voix « pour 99,9 % des tâches », le texte secondaire                  |
| 2026-11-18 ~23:50 | Mains libres après 2 s tenues (D-095 : 1 s).                                                                                                                                                                                                                                    | « on pourrait passer le 1 seconde à 2 secondes pour le main libre »                                                                                             |
| 2026-11-18 16:30  | Vibrations de l'agent et de la dictée franches (impacts du vibreur), surtout le passage en mains libres.                                                                                                                                                                        | vibrations « trop discrètes », surtout en mains libres                                                                                                          |
| 2026-11-18        | **Phase à prévoir tout à la fin** : sons de l'app et voix de l'agent (synthèse vocale) ; intégration à ce qu'offre Android (Gemini sur l'appareil, Assistant, Android System Intelligence), par exemple envoyer la transcription plutôt que l'audio pour économiser des jetons. | « une étape à la toute fin, une fois que le produit est quasi terminé »                                                                                         |
| 2026-11-20        | La chauffe de Chez toi (+10 °C en 10 min de gestes continus, état thermique 0) ne bloque pas la clôture ; dette, à creuser si elle se ressent à l'usage.                                                                                                                        | « C'est vraiment un probleme ? j'en ai pas l'impression… Ok, note-la en dette non bloquante »                                                                   |

## Dette

1. **Chauffe de Chez toi (non bloquante, Thomas, 2026-11-20)** : environ +10 °C en 10 min de gestes continus contre +5,0 pour la référence (D-040), sans l'agent ; D-098 ne gagne qu'un demi-degré. L'état thermique reste à 0 depuis D-098 et la matière tient 120 img/s. Thomas ne le ressent pas à l'usage : « C'est vraiment un probleme ? j'en ai pas l'impression ». À creuser si le téléphone chauffe en main, saccade ou passe à l'état thermique 1 en usage normal, ou si la batterie fond l'app ouverte au repos ; alors avec une trace du Pixel (GPU, physique ou bandeau React Native), de préférence avant d'ajouter de la matière en Phase 4. Le plat après D-102 n'est pas mesuré.
2. **Coût** : ~6 900 jetons de contexte par appel, cache implicite presque jamais touché. Piste : ordonner la consigne fixe puis le contexte stable avant la phrase, ou le cache explicite de Gemini ; à mesurer avant de changer.
3. **Animation de réflexion peu visible en thème clair** (Thomas : « on verra plus tard »).
4. **Double appel d'une même demande** : la cause côté app n'a pas été trouvée ; le `requestId` empêche seulement la double écriture.
5. **Petites erreurs du modèle** : un « riz basmati » inventé pour l'item `rice` ; à surveiller dans l'usage réel.
6. **Clés françaises sur `prod`** : aucune sur `dev` ; `prod` n'est pas lisible depuis cette session, à vérifier avant le build du 1er décembre.
7. **Voix** : seuil de voix réglé sur une voix à un mètre (RMS 300, silence d'une pièce sous 50) ; une voix très basse ou lointaine pourrait ne pas partir. Une conversation dans la pièce pendant un maintien part avec la phrase (le modèle l'a ignorée dans l'essai).
8. **Retaper un produit déjà chez toi** crée une deuxième bulle (D-071) : toujours non tranché.
9. **Ingrédients manquants (D-049)** : un plat entre dans la sélection s'il lui manque au plus 2 ingrédients, quels qu'ils soient. Thomas, le 2026-11-20 : « tout les ingredients ne se valent pas, genre s'il manque le poulet c'est pas pareil que s'il manque le miel (qui peut etre remplacé par du sucre) ». À reprendre plus tard : peser les ingrédients (essentiel, remplaçable) plutôt que les compter.
10. **Animation de réflexion après l'arrière-plan** : quitter l'app pendant que l'agent écrit une recette, puis revenir, laisse « J'écris… » au bandeau mais l'agent ne tournoie plus. Cause non trouvée à la lecture (les boucles du champ et du plat reprennent au retour au premier plan) : à reproduire sur le Pixel. Thomas : « pas dramatique… si ça peut se faire facilement, autant le faire ».
11. **Variante écrite par l'agent** : « écris un tiramisu au spéculoos, en alternative au tiramisu » crée une recette à part ; l'agent ne sait pas poser `variantKey` (convex/agent/recipe.ts : « la variante n'existe pas »). Thomas, le 2026-11-20 : « c'est clairement une alternative au tiramisu… limite il n'y aurait pas besoin de le préciser ». Fonctionnalité qui manque : à décider (une seule variante par plat, D-051 ; l'agent la détecte seul ou sur demande).

## Ce qui reste pour clore la phase (le 1er décembre ou après)

1. ~~Décider si la chauffe de Chez toi bloque la clôture~~ : non bloquante (dette 1, Thomas, 2026-11-20).
2. ~~Les cases ⬜ de la checklist~~ : toutes vérifiées par Thomas sur le Pixel le 2026-11-20, sauf l'animation après l'arrière-plan (dette 10, non bloquante) et le build `preview`.
3. Thomas pose `GEMINI_API_KEY` sur `prod` (et `AGENT_MODEL=gemini-4-hydrogen`).
4. Le build EAS `preview` déploie `prod` (schéma de l'agent, `agentCalls`, `agentActions`), puis installe Cooked. La phase est close à ce build.

## Savoir-faire pour la suite

- **Gemini** : facturation à activer sur le projet de la clé, sinon des 503 « high demand » trompeurs.
- **Worklets** : une fonction appelée par un worklet doit être déclarée avant lui (deux plantages de Chez toi pendant la phase).
- **RNGH** : une vue React Native transparente n'arrête pas les gestes des toiles ; il faut un `GestureDetector` ou un fond. Vérifier le routage des touches plutôt qu'empiler des exceptions par écran.
- **Voix** : `expo-speech-recognition` donne les mots et les niveaux avec 1 à 3 s de retard, une erreur « no-speech » après l'arrêt sur une phrase courte, puis l'`audioend` avec le fichier ; c'est le fichier qui fait foi.
- **Tester la voix par adb** : `adb shell input swipe x y x y <durée>` pour maintenir, une phrase préparée avec `say -o` et jouée par `afplay` (`say` met ~1 s à démarrer). Éviter le bas de l'écran (la poignée lance « Entourer pour chercher »). Prévenir Thomas avant : la voix s'entend dans la pièce.
- **Journaux de l'app en release** : `console.log` sort dans `adb logcat` sous `ReactNativeJS`.
