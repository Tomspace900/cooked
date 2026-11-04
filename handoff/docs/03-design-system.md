# 03 — Design system

Toutes les valeurs ci-dessous existent dans `tokens/tokens.ts`, la source de vérité côté React Native. `tokens/tokens.css` est la référence web des maquettes. Le cadre de référence mesure **390 × 844 px** (en dp). Sur le Pixel, calculer un facteur d'échelle `largeur / 390` et positionner en proportions.

**Traduction web → natif** :
- filtre SVG goo → calque Skia `Blur(8)` + `ColorMatrix` alpha `20, -9` ;
- `backdrop-filter` → Skia `BackdropBlur` ;
- dégradés CSS → Skia `RadialGradient` / `LinearGradient` ;
- `@keyframes` → `withRepeat(withTiming(…))` Reanimated ;
- `prefers-reduced-motion` → `useReducedMotion()`.

## 1. La lumière de la journée

Le fond n'est jamais fixe : il suit l'heure. Sept images-clés (`DAYLIGHT`) sont interpolées en smoothstep par `palAt(heure)`. On en tire :
- `--bg-top` et `--bg-bottom`, le dégradé vertical du fond ;
- `--ambient`, la grande aura floue en bas de l'écran ;
- `light` : au-dessus de 0,5 le thème est **lait** (clair), en dessous **nuit** (sombre).

| Moment | Plage | Ambiance | Exemple |
|---|---|---|---|
| nuit | 23h – 6h30 | bleu nuit, bioluminescence | ![](../screens/04-plat-23h-nuit.png) |
| matin | 6h30 – 10h | lait d'avoine rosé | ![](../screens/03-plat-8h-matin.png) |
| midi | 10h – 17h | lait d'avoine doré | ![](../screens/02-plat-12h30-lait.png) |
| fin de journée | 17h – 18h36 | bascule vers l'ambre | — |
| soir | 18h36 – 23h | brun profond, aura orange | ![](../screens/01-plat-19h45-nuit.png) |

Le moment pilote aussi le contenu : quels plats sont proposés et ce que chuchote le bandeau (voir `seed.json › deckByMoment`, `whisperByMoment`). Mettre à jour la lumière chaque minute, avec une transition CSS de 1100 ms.

## 2. Typographie

- **Fraunces** (variable, `SOFT` 100, `opsz` automatique) porte la voix du copilote : chuchotements en italique, titres de plats en gras, étape en cours à 34 px, minuteur à 64 px.
- **Outfit** sert aux étiquettes dans les bulles (11 px, réduites à 10,5 / 9,5 / 9 px pour les mots longs), aux consignes (12 px) et aux chiffres.
- **Surtitres** en majuscules, 11,5 px, interlettrage 0,16 em, couleur `--sub` : « TON FRIGO », « CRÈMERIE ».
- Ombre de texte `--text-shadow` sur tout texte posé sur de la matière animée.

## 3. Les matières (le vocabulaire visuel)

| Matière | Sens | Où |
|---|---|---|
| **Goutte gooey** | un plat, une humeur, une idée | Plat du moment : noyau, satellites, humeurs. Filtre SVG : flou 8, puis matrice alpha `20 -9`, puis `atop`. |
| **Bulle pleine** | je l'ai (frais) | Frigo. Dégradé radial blanc vers la couleur du produit. Taille = quantité. |
| **Bulle de verre** | à acheter | Magasin. Corps teinté à 14 % (nuit) ou 22 % (lait), liseré de 1,5 px, reflet en haut à gauche. |
| **Liquide qui monte** | je viens de le prendre | Magasin, au toucher : niveau 0 → 100 %, surface qui clapote (`slosh`). |
| **Niveau de liquide** | ce qu'il reste d'une réserve | Frigo, placard et lait uniquement. Toutes les réserves ont la même taille. |
| **Lueur orange pulsée** | à finir dans 2 jours ou moins | Frais uniquement. Halo `ember`, date écrite sous le nom. |
| **Ombre en pointillés tournante** | annulable | À l'endroit d'où une bulle a été jetée, pendant 5,2 s. |
| **Point de lumière** | une destination | En haut à droite : à toucher, ou à tirer vers le centre. |
| **Portail** | changement d'écran | Disque de la couleur de destination qui grandit jusqu'à remplir l'écran (560 ms). |
| **Le souffle** | parler, écrire | Demi-ellipse lumineuse en bas de chaque écran. Elle gonfle quand on parle. |
| **Bandeau voilé** | la voix du copilote | Haut d'écran, flou d'arrière-plan de 22 et légère saturation (Skia `BackdropBlur`), masque en fondu. En cuisine, il monte du bas. |
| **Ondulation** | confirmation | Anneau qui s'étend depuis le point d'action (1100 ms). |

Couleurs des plats : chaque recette a une aura (`colors.bg`, dégradé radial à quatre arrêts), deux couleurs d'ambiance (`aura`, `aura2`) et une encre lisible dessus (`ink`). Voir `seed.json › recipes`.

Couleurs des produits : `seed.json › catalog[].color`. Un produit garde sa couleur partout : bulle pleine, verre, liquide.

## 4. Mouvement

- **Rien n'est figé.** Les gouttes et les bulles respirent en continu :
  - `morph` de 7 à 11 s, déphasé par élément ;
  - `breathe` de 5,5 s pour le souffle ;
  - l'aura dérive (`drift1`, 19 s).
- **Élastique** pour ce qui répond au doigt : `cubic-bezier(.2,1.35,.3,1)`.
- **Le texte arrive flou et monte** (`rise`, 420 ms) : chaque nouveau message du bandeau entre ainsi.
- **Les états changent par la physique, pas par des fondus** :
  - une bulle prise se remplit ;
  - une bulle rachetée part en volant vers le magasin ;
  - les courses rangées volent vers le frigo.
- **Mouvement réduit** (réglage Android « supprimer les animations », `useReducedMotion()`) : couper `morph`, `slosh`, `drift` et `breathe` ; garder les changements d'état en transitions courtes. *Les maquettes ne le gèrent pas : c'est à faire.*
- **Sobriété** : le Pixel chauffe vite. Aucune boucle décorative quand l'écran est en arrière-plan, et la physique s'arrête quand l'énergie cinétique totale passe sous un seuil.

## 5. Physique du champ de bulles

Intégrateur d'Euler, une étape par image (constantes dans `PHYSICS`) :
1. **Rayons** : chaque rayon a un centre fixe (frigo ou magasin). Le rayon du tas cible vaut `√(Σ(r+4)²)·1,15 + 18`, borné entre 48 et 92, et est atteint par lissage.
2. **Places** : les bulles d'un tas, triées (urgentes au centre, prises en périphérie), visent une place en phyllotaxie, d'angle `k·2,39996` et de rayon `min(R−r−6, 19·√k)`, avec un léger flottement sinusoïdal.
3. **Attraction** vers sa place : `0,006` près, `0,012` au-delà de 150 px, pour les traversées entre pages.
4. **Collisions** : écart de 3 px entre bulles du même rayon, **22 px entre rayons différents**. C'est ce qui sépare les tas sans dessiner de cercle.
5. **Amortissement** `0,88`. Une bulle tenue au doigt n'est pas simulée.
6. **Étiquette de rayon** : elle suit le barycentre du tas, au-dessus de sa bulle la plus haute (lissage 0,08).

Les deux pages (frigo, magasin) sont côte à côte sur une bande de 780 px. Une bulle qui change d'état change de page cible : elle **traverse** l'écran toute seule.

## 6. Points de navigation

En haut à droite de chaque écran, deux points montrent les deux autres destinations. Chacun mesure 13 px, avec un halo et une respiration `seed` de 3,8 s, et une légende de 10,5 px en dessous.
- Toucher, ou tirer à plus de 90 px : le portail s'ouvre.
- En suivant le doigt, le point grossit jusqu'à ×3,4 et sa légende s'efface.

## 7. Contraste et lisibilité

- Le texte d'une bulle est foncé (`#2A1A0C`) dès que le liquide dépasse 55 %, ou en thème lait. Sinon il prend `--ink`.
- La date urgente est en `#A3340C` sur une bulle pleine, en `--urgent` sinon.
- Vérifier le contraste AA des étiquettes sur les couleurs claires : crème, lait, sopalin sur fond lait.
