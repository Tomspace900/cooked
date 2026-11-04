# 09 — Décisions prises, décisions ouvertes, reports

## Décidé par Thomas (nov. 2026)

| Sujet | Décision |
|---|---|
| Plateforme | **Expo / React Native, Android d'abord** (Pixel 9 Pro), installé via un build EAS, sans Play Store. |
| Back | **Convex**. |
| IA | **Claude et Gemini branchés et comparés en Phase 4** ; Thomas choisit sur les chiffres. |
| Tickets Gmail | **Abandonné** : aucun ticket de supermarché n'arrive dans sa boîte Gmail (vérifié). Le frigo se remplit par les courses cochées, la voix ou le clavier, et plus tard éventuellement par une photo de ticket. |
| Esthétique | Zéro bouton, matière et gestes. Validée sur les maquettes V3. |
| Nom | **Cooked**, identifiant `fr.thomasgendron.cooked`. |

## Encore ouvert

Les questions de cadrage technique (builds, navigation, rendu, hors ligne, auth, environnements, workflow Git, CI…) sont listées dans **docs/00**, avec le moment où les poser. Ci-dessous, les questions produit.

| # | Question | Options | Recommandation | Phase |
|---|---|---|---|---|
| 2 | **Rangement des courses** | automatique en revenant au frigo (maquette) · geste explicite « fin des courses » | Automatique ; à observer à l'usage, car revenir au frigo en plein magasin range trop tôt. | 1 |
| 3 | **Photo de ticket** | oui · non | Optionnel : les courses cochées couvrent déjà l'essentiel. | 5 |
| 4 | **Ordre des rayons du magasin** | ordre fixe du seed · ordre appris des achats | Fixe d'abord, puis appris de l'ordre réel des « pris ». | après 1 |
| 5 | **Polices** | Fraunces variable · instances statiques | Selon le résultat de la Phase 0. | 0 |

## Reporté volontairement (ne pas construire sans accord)

- **Régler le niveau d'une réserve au doigt** : jugé trop complexe pour l'instant.
- **Péremption visualisée par le niveau de liquide** : essayée puis abandonnée, elle nuisait à la lisibilité. **L'orange est le seul signal d'urgence.**
- **iOS** : pas avant que l'app soit stable sur Android. Il faudra alors un compte développeur Apple.
- **Multi-utilisateurs ou foyer partagé** : le schéma le permet (`userId`), mais l'interface ne le prévoit pas.
- **Distinction visuelle de la réserve « semaine floue » au magasin** : abandonnée. L'information reste disponible en maintenant la bulle.
- **Onglets, pétales, liens écrits, anneaux de couleur codés** : refusés par Thomas.

## Écarts connus entre maquettes et cible

- Les maquettes sont web (HTML, CSS, SVG) et refont tout le rendu à chaque image. La cible est native (Reanimated et Skia) : on traduit le rendu, on ne recopie pas le code.
- La mémoire n'utilise pas encore la lumière horaire, l'annulation par l'ombre ni le souffle au clavier.
- Les maquettes ne gèrent pas le mouvement réduit.
- Le scrub de l'heure en haut à gauche du plat est un outil de prototype : à garder derrière un mode développeur.
- Les textes de source des maquettes (« vu sur ton ticket Carrefour du 31/10 ») datent de la piste Gmail abandonnée. En production : « coché au magasin le 31/10 », « tu me l'as dit », « estimé ».
- Dans les maquettes, les recettes, le frigo de l'écran plat et la liste de l'écran frigo sont des données séparées. En production, tout vient de `items` et `recipes`.
