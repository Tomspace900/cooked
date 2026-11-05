# Phase 0 : chauffe et fluidité sur le Pixel 11 Pro

Mesures du 2026-11-04 au soir, build release (arm64), Pixel 11 Pro débranché, écran à 120 Hz, téléphone posé.
Chaque mesure dure 10 min, après refroidissement jusqu'à la température de départ (± 0,5 °C).
Script : `pnpm bench:heat <minutes> "<paramètres>"`. Rapports bruts : `heat-*.md` dans ce dossier.

| Scène                                                                       | Batterie (10 min)         | Matière (couche Skia)            | Temps entre deux images p50 / p95 / p99 | Images perdues |
| --------------------------------------------------------------------------- | ------------------------- | -------------------------------- | --------------------------------------- | -------------- |
| Écran-banc, gestes en boucle, **boucles décoratives au repos** (`loops=on`) | 30,3 → **36,7 °C** (+6,4) | 124 img/s en moyenne             | 8 / 8 / 8 ms                            | 0              |
| Écran-banc, mêmes gestes, **pause au repos** (`loops=off`)                  | 30,4 → **30,6 °C** (+0,2) | 63 img/s en moyenne (0 au repos) | 8 / 8 / 24 ms                           | 0              |
| Plat de démonstration, **goo continu**, aucun geste                         | 30,6 → **29,3 °C** (−1,3) | 125 img/s                        | 8 / 8 / 8 ms                            | 0              |

État thermique Android : 0 (aucun palier) dans les trois cas.
Interface React Native (bandeau, textes) : 1,4 % et 0,8 % d'images en retard sur les deux écrans-bancs.

## Lecture

- **Fluidité** : 120 Hz tenus partout, aucune image perdue. Le p99 à 24 ms en mode pause vient probablement des reprises (première image après un réveil) : à surveiller, pas bloquant.
- **La chauffe ne vient pas du goo ni du 120 Hz en soi** : le plat en goo continu à 125 img/s n'a pas chauffé.
- **Elle vient du dessin du champ de bulles quand il tourne sans arrêt** : 40 bulles, chacune recréant à chaque image une dizaine d'objets Skia (pinceaux, dégradés) et des couleurs analysées depuis des chaînes, en JavaScript sur le thread UI. Au repos avec pause, plus rien n'est calculé et le téléphone reste froid.
- **Mouvement réduit** (vérifié sur émulateur) : aucune image calculée au repos.

## Critères de la Phase 0 (handoff/docs/08)

| Critère                                               | État                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| 60 fps tenus, 120 Hz si possible                      | ✅ 120 Hz, 0 image perdue                                     |
| Pixel tiède après 10 min d'utilisation continue       | ✅ +0,4 °C en mode mouvement après allègement (voir plus bas) |
| La physique se met en pause quand tout est immobile   | ✅ 0 image au repos                                           |
| Animations réduites d'Android respectées              | ✅ vérifié sur émulateur                                      |
| Tests de lumière, moments et intégrateur déterministe | ✅ 30 tests Jest                                              |
| Équivalents TalkBack                                  | ⚠️ couche en place, pas encore testée avec TalkBack           |

## Mode « mouvement » (D-023, D-024) — mesures du 2026-11-05

| Mesure                                                       | Batterie (10 min)         | Matière             | Remarque                                                                                                                  |
| ------------------------------------------------------------ | ------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `loops=motion`, départ chaud, téléphone manipulé juste avant | 33,6 → 35,7 °C (+2,1)     | 92 img/s en moyenne | non concluante                                                                                                            |
| `loops=motion`, échantillonneur d'accéléromètre en parallèle | 30,1 → 33,9 °C (+3,8)     | 76 img/s            | téléphone immobile (éveillé 1 % du temps), mais l'échantillonneur (`dumpsys` toutes les 3 s) fait travailler le téléphone |
| `loops=motion`, mesure propre                                | 30,4 → **37,1 °C** (+6,7) | 107 img/s           | 120 Hz tenus, aucune image perdue                                                                                         |

Ce que l'on sait :
- **Téléphone posé et champ posé**, le mode mouvement coûte autant que le mode figé : la boucle se met en pause environ 13 s après l'ouverture (12 s pour se poser sur l'appareil, plus 1 s de grâce), le capteur ne coûte rien de mesurable.
- **Le socle React Native** réveille le thread principal à chaque vsync (boucle d'événements Fabric, `BatchEventDispatchedListeners`) : environ 13 % d'un cœur au repos, écran allumé, dans tous les modes et sur tous les écrans. Ce coût existait déjà pendant la mesure à +0,2 °C.
- **Avec les gestes du script** (un toutes les 1 à 2 s), le champ ne se pose presque jamais : il lui faut 5 à 8 s après un cycle, et les vibrations de choc (D-024) allongent ce retour au calme d'environ 2 s (simulation).
- **Écart non expliqué** : +0,2 °C pour l'ancienne build en mode figé contre +6,7 °C pour la nouvelle en mode mouvement. Il faut mesurer les deux modes sur la **même build**, dans les mêmes conditions.

Pistes, à trancher avec Thomas :
1. mesurer `loops=off` et `loops=motion` sur la même build, à température de départ identique ;
2. alléger le dessin du champ (réutiliser pinceaux et couleurs au lieu de les recréer à chaque image) : cela réduit le coût de chaque image, quel que soit le mode ;
3. raccourcir le retour au calme (vibration de choc qui s'amortit plus vite, seuil de repos moins strict).

## Allègement du dessin (2026-11-05)

Couleurs, dégradés, pinceaux et largeurs de texte sont préparés une fois (`src/ui/matter/matterKit.ts`) ; chaque bulle est tracée dans un repère unité où le même dégradé sert à toutes les tailles.
Mesure relative sur l'émulateur (60 Hz, `scripts/bench/ui-cpu.sh`), matière animée en continu (`loops=on`) :

|       | Thread UI (part d'un cœur) |
| ----- | -------------------------- |
| Avant | 50 %                       |
| Après | 26 à 28 %                  |

Confirmé sur le Pixel 11 Pro, mode mouvement (`loops=motion`), même script de gestes, départ à 29,9 °C :

| Build                | Batterie (10 min)         | Matière   | p50 / p95 / p99 | Images perdues |
| -------------------- | ------------------------- | --------- | --------------- | -------------- |
| Avant allègement     | 30,4 → 37,1 °C (+6,7)     | 107 img/s | 8 / 8 / 8 ms    | 0              |
| **Après allègement** | **29,9 → 30,3 °C (+0,4)** | 105 img/s | 8 / 8 / 8 ms    | 0              |

Autant d'images, six fois moins de chauffe : c'était le coût de chaque image, pas leur nombre.
**Critère « Pixel tiède après 10 min » rempli en mode mouvement.**
