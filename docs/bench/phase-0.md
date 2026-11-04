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

| Critère                                               | État                                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| 60 fps tenus, 120 Hz si possible                      | ✅ 120 Hz, 0 image perdue                                                         |
| Pixel tiède après 10 min d'utilisation continue       | ✅ avec pause au repos (+0,2 °C) ; ❌ avec boucles décoratives au repos (+6,4 °C) |
| La physique se met en pause quand tout est immobile   | ✅ 0 image au repos                                                               |
| Animations réduites d'Android respectées              | ✅ vérifié sur émulateur                                                          |
| Tests de lumière, moments et intégrateur déterministe | ✅ 30 tests Jest                                                                  |
| Équivalents TalkBack                                  | ⚠️ couche en place, pas encore testée avec TalkBack                               |
