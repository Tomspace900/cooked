# 04 — Grammaire des gestes

Les distances sont en px dans le cadre de 390, les durées en ms. Les seuils sont dans `tokens.ts › GESTURES`.

## Règles universelles (valables sur tous les écrans)

| Geste | Sens | Détail |
|---|---|---|
| **Glisser vers le bas** dans le vide | revenir en arrière | Plus de 110–120 px, ou une vitesse de plus de 0,6 px/ms. L'écran suit le doigt comme une feuille, et le plat apparaît derrière, en haut. |
| **Gauche / droite** dans le vide | page ou étape suivante / précédente | Plus de 60–70 px, ou plus de 0,5 px/ms. Avec un effet élastique en bout de course (×0,3). |
| **Toucher** | action principale | Moins de 8–10 px de déplacement et moins de 400 ms. |
| **Maintenir** | action secondaire | Un anneau se remplit : 560 ms sur une bulle, 520 ms sur le plat, 800 ms pour arrêter un minuteur. Il ne démarre qu'après 120 ms, pour ne pas clignoter sur un simple toucher. |
| **Jeter** une bulle | enlever | Plus de 0,55 px/ms, **jamais vers le bas** (réservé au retour). L'ombre en pointillés reste 5,2 s : la toucher annule. |
| **Déposer** dans un autre tas | reclasser | Lâcher à moins de max(60, R + 14) px d'un autre rayon. |
| **Points en haut à droite** | aller ailleurs | Toucher, ou tirer vers le centre au-delà de 90 px : le portail s'ouvre. Relâché avant, le point revient en ressort. |
| **Souffle : toucher** | écrire | Le champ s'ouvre et les suggestions apparaissent en gouttes. Entrée ajoute et laisse le champ ouvert ; Échap ou un toucher dans le vide le ferme. |
| **Souffle : maintenir** | parler | 380 ms : le souffle gonfle et l'écran ondule. Relâcher envoie. |

Retour haptique : `HAPTICS` via expo-haptics. Le retour système Android (geste depuis le bord ou bouton) fait la même chose que glisser vers le bas. Équivalents accessibles : `accessibilityActions` nommées (« fini », « à racheter », « dans le panier », « retirer », « étape suivante », « arrêter le minuteur »…).

## Plat du moment (noyau)

| Cible | Geste | Effet |
|---|---|---|
| Noyau (le plat) | toucher | ouvre la cuisine (ou la reprend si des minuteurs tournent) |
| | maintenir 520 ms | **variante** : le plat mute (poulet miel-soja ↔ curry-coco), ou il frémit s'il n'a pas de variante |
| | pousser gauche/droite > 105 px | écarte le plat, la goutte suivante grossit et prend sa place (refusé si des minuteurs tournent) |
| | tirer vers le bas > 120 px | ouvre la cuisine |
| Satellite (autre plat) | toucher, ou ramener à moins de 140 px du noyau | il devient le noyau |
| Humeur (« Flemme totale », « Plus léger », « Patate douce ») | glisser dans le noyau (< 150 px), ou toucher | fusion : le plat change selon l'humeur |
| Gouttes du frigo accrochées au plat | toucher | d'où je sais que tu l'as ; une goutte pâle (ingrédient manquant) s'ajoute aux courses, ou s'en retire |
| Heure (prototype seulement) | glisser horizontalement | simule le moment de la journée |

## Cuisine (chef d'orchestre)

| Geste | Effet |
|---|---|
| glisser ← (> 60 px) | étape suivante ; à la dernière, terminer |
| glisser → | étape précédente |
| toucher (minuteur prêt) | lance le minuteur de l'étape ; toute la suite se recale |
| maintenir 800 ms (minuteur en cours) | arrête le minuteur, avec un anneau de confirmation. Un simple toucher ne l'arrête **pas** : c'était trop sensible. |
| glisser ↑ (> 70 px, minuteur en cours) | +1 minute ; la suite se recale |
| tirer ↓ (> 110 px) | sortir ; les minuteurs continuent en pastilles sur le noyau (« Revenir en cuisine »). Sur la dernière étape sans minuteur, terminer. |
| accessibilité | actions TalkBack : étape suivante / précédente, lancer, +1 min, arrêter (avec confirmation), sortir |

## Après le repas

| Étape | Geste |
|---|---|
| « Alors, poulet miel-soja ? » | glisser une goutte dans l'assiette, ou la toucher : **Encore !**, **Bof** (demande pourquoi), **Plus jamais** |
| « Qu'est-ce qui a coincé ? » | Trop sec / Trop long / Pas assez de sauce / Juste pas envie. Chaque réponse produit un apprentissage lisible (seed › afterMeal.reasons). |
| « Il en reste ? » | tirer le bocal vers le haut (0 à 2 portions), ou le toucher pour faire défiler. Validation automatique après 1,6 s. |

## Frigo / magasin

| Où | Geste | Effet |
|---|---|---|
| vide | ← / → | page frigo ↔ magasin. En revenant au frigo, ce qui est dans le panier **vole se ranger** (le non-alimentaire disparaît). |
| vide | ↓ | retour au plat |
| bulle au frigo | toucher | « Poulet · à finir demain — vu sur ton ticket Carrefour du 31/10 » |
| | maintenir 560 ms | **à racheter** : une bulle de verre vide se détache et part vers le magasin |
| | jeter | fini (annulable) |
| bulle au magasin | toucher | dans le panier : le liquide monte ; toucher encore pour la ressortir |
| | maintenir | pourquoi elle est sur la liste (dont « réserve pour ta semaine floue ») |
| | jeter | retirée de la liste (annulable) |
| toute bulle | déposer sur un autre tas | change de rayon |
| souffle | toucher puis taper « kle » | suggestion « Mouchoirs » ; Entrée l'ajoute dans **Maison & hygiène**. Un produit déjà sur la liste s'affiche avec « ✓ ». Un mot inconnu va en épicerie. |

## Mémoire

| Geste | Effet |
|---|---|
| toucher une bulle | elle vibre et murmure sa règle (« Tomates : cuites seulement. Jamais crues. ») |
| la jeter hors de l'écran | oubliée (annulable) |
| souffle maintenu | apprendre un goût (« j'aime pas le lapin » fait naître un noyau sombre) |

> ⚠️ Incohérence à corriger en production : la mémoire annule encore via un toucher sur le message du bandeau, alors que le frigo annule via **l'ombre en pointillés**. Il faut unifier sur l'ombre.

## Conflits résolus (à ne pas réintroduire)

- **Arrêter un minuteur** : le toucher était trop sensible, il faut maintenir 800 ms.
- **Jeter vers le bas** est interdit, parce que glisser vers le bas veut dire revenir.
- **Maintenir puis glisser** sur une bulle au frigo : le maintien gagne dès que l'anneau est plein, le glissement est alors ignoré.
- **Onglets, pétales, liens écrits** : refusés par Thomas. Tout passe par la matière et la position.
- **Régler le niveau d'une réserve au doigt** : reporté. C'est trop complexe pour l'instant (docs/09).
