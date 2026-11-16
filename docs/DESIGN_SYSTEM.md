# Design system de Cooked

La référence visuelle et comportementale reste `handoff/` (docs 03 et 04, maquettes, captures). Ce document dit **où vit chaque chose dans le code** et quelles règles l'audit vérifie (D-016).

## Une seule source : `src/design/`

| Fichier     | Contenu                                                                                                                                                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tokens.ts` | Couleurs (thèmes `night` / `milk`, destinations, matière), rayons, polices, échelle typographique, mouvement, physique, seuils de gestes, haptique, disposition des tas. Valeurs de `handoff/tokens/tokens.ts`, noms en anglais (D-010). |
| `light.ts`  | Lumière de la journée : `lightAt(heure)`, `themeAt`, `momentAt`. Testé contre le `palAt()` des maquettes.                                                                                                                                |

Les couleurs de **produits** et de **plats** sont des données : elles vivent dans des dossiers `data/` (aujourd'hui `src/features/*/data/`, demain Convex).

## Où se dessine la matière

| Couche                        | Rôle                                                                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/physics/field.ts` | Intégrateur du champ de bulles : pur, déterministe, worklet, sans React.                                                                                                   |
| `src/engine/useField.ts`      | Boucle d'images sur le thread UI, pause quand tout est immobile, geste unique avec test de touche.                                                                         |
| `src/ui/matter/`              | **Seul endroit qui importe Skia.** `drawField` (bulles, verre, liquide, lueur, ombre, anneau, bandeau, points, agent), `GooCanvas` (gouttes qui fusionnent).               |
| `src/ui/matter/matterKit.ts`  | Couleurs, dégradés (en repère unité), pinceaux et largeurs de texte préparés une fois par thème, lumière ou langue : la boucle d'images ne fait plus que placer et tracer. |
| `src/ui/`                     | Composants React Native de l'interface : bandeau, couche TalkBack, horloge de la matière.                                                                                  |
| `src/features/`               | Écrans : composent `ui` et `engine`, sans Reanimated ni Skia.                                                                                                              |

## Traduction web → natif

| Maquette (CSS/SVG)                                      | Natif                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Filtre SVG goo (flou 8, matrice alpha `22 -10`, `atop`) | Calque Skia flou + `ColorMatrix`, puis gouttes nettes en `SrcATop` (`GooCanvas`) |
| `border-radius` qui morphe                              | Ellipse légèrement aplatie qui tourne (`morph`, 7 à 10 s)                        |
| Liquide `slosh`                                         | Rectangle à dôme, découpé dans la bulle, qui penche de ±3°                       |
| Halo `ember` flouté 22 px                               | Dégradé radial orange pulsé (pas de flou plein écran)                            |
| `backdrop-filter: blur(22px)` du bandeau                | Dégradé seul par défaut ; flou Skia en option (`?blur=1`) le temps de mesurer    |
| `prefers-reduced-motion`                                | `useReducedMotion()` : morph, slosh, dérive et respiration coupés                |

## Règles vérifiées par `pnpm check:design-system`

Hors de `src/design/` et des dossiers `data/` :
- pas de couleur écrite en dur (`#hex`, `rgb(…)`, `rgba(…)`) ;
- pas de taille de police numérique écrite en dur ;
- pas de durée d'animation numérique écrite en dur.

Et partout : Skia n'est importé que dans `src/ui/matter/`.

## Polices (D-019)

Instances statiques générées par `scripts/fonts/instance_fonts.py` depuis les polices variables (licence OFL, dans `assets/fonts/`) :
- Fraunces Text (opsz 24, SOFT 100) : Regular, Medium, Italic, pour la voix du copilote ;
- Fraunces Display (opsz 72, SOFT 100) : SemiBold, Bold, pour les titres de plats, l'étape et le minuteur ;
- Outfit : Medium (500), SemiBold (650), Bold (700), pour les étiquettes et les chiffres.

Sous Android, le nom de famille est le nom du fichier (`FONTS` dans `tokens.ts`).
