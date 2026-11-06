# Bilan : gluant entre les bulles du champ, matière toujours vivante

Session du 2026-11-06 avec Thomas, après la Phase 1 (demande de design nouvelle, prototypée puis mesurée sur le Pixel 11 Pro).
Ce bilan ne modifie ni `docs/decisions.md` ni `docs/roadmap.md` : l'orchestrateur les met à jour à partir d'ici.

## Décisions de Thomas à consigner

1. **Gluant entre les bulles du frigo et du magasin : gardé**, actif par défaut. Le handoff réservait le goo au plat ; D-001/D-003 prévoyaient même de le limiter au plat en cas de chauffe. Thomas a vu le prototype sur le Pixel, l'a réglé en quatre essais, puis : « j'aime vraiment, on reviendra pas à l'autre ».
2. **La matière ne gèle plus au repos (D-023 levée, D-024 gardée)**. Thomas n'aime pas que tout s'arrête quand le téléphone est posé : le léger mouvement (morph, clapotis, dérive, respiration, goo du plat) tourne en continu, dans toute l'app. Gardé : pause en arrière-plan ou écran quitté, arrêt complet en mouvement réduit d'Android, réaction physique aux secousses (D-024). Thomas se dit confiant sur la chauffe ; mesurée à +5,0 °C en 10 min de gestes continus (avec le gluant), il la garde telle quelle.

## Ce qui est livré

- **Gluant** (`src/ui/matter/drawField.ts`, `drawGoo`) : dessiné par-dessus le verre et sous les étiquettes, en quatre calques limités au rectangle des bulles visibles :
  1. couleur : chaque bulle pèse sur les ponts voisins par un halo qui décroît avec la distance, additionnés (Plus) ; la couleur dé-prémultipliée est leur moyenne pondérée, rendue opaque ;
  2. densité : même moyenne sur la densité de chaque bulle (verre vide → pont translucide, liquide plein → pont opaque), appliquée en opacité ;
  3. forme : calque flouté-seuillé des bulles (flou 7, seuil `20, -10.5`), comme le goo du plat ;
  4. l'intérieur des bulles est gommé jusqu'au liseré : les ponts recouvrent les liserés aux jonctions, le bord libre reste net.
     Le verre, le liquide, le reflet et les étiquettes restent nets. Le gluant suit les déformations des bulles (`shapeBubble`, partagé avec le verre). Il se forme entre toutes les bulles qui s'approchent, y compris une bulle tenue qui passe sur un autre tas (choix de Thomas : ça annonce « déposer ici change de rayon »). Les bulles qui disparaissent (pop) ou qu'aspire le souffle n'en ont pas.
     Réglages dans `FIELD_GOO` (`src/design/tokens.ts`) ; pinceaux et dégradés préparés une fois dans `matterKit.ts`.
- **Matière toujours vivante** : `useMatterClock` ne dépend plus du mouvement du téléphone ; l'écran-banc prend `loops=on` par défaut (`loops=motion` reste pour comparer).
- **Écran-banc** : `goo=0` coupe le gluant pour comparer.

## Essais avec Thomas sur le Pixel

| Version | Rendu                                                                | Avis de Thomas                                                     |
| ------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| v1      | membrane translucide sous le verre (opacité 0,32), flou 6            | « plus marqué : qu'on ait l'impression que les bulles fusionnent » |
| v2      | ponts par-dessus les liserés, couleur et densité de la bulle, flou 9 | « un peu moins »                                                   |
| v3      | flou 7                                                               | bien, mais le pont prend 100 % de la couleur d'une seule bulle     |
| v4      | moyenne pondérée des couleurs (Plus puis dé-prémultiplication)       | gardé, après un essai de dégradé plus franc (refusé)               |

## Mesures

Écran-banc de « Cooked dev » (démo de 40 bulles sur `dev`), release locale, 10 min, 36 cycles de gestes, téléphone débranché et posé. Relevé : `docs/bench/heat-2026-11-06_1228.md`.

|                                          | Fin de Phase 1 (`heat-2026-11-06_1006`) | Gluant + matière toujours vivante |
| ---------------------------------------- | --------------------------------------- | --------------------------------- |
| Paramètres                               | `loops=motion`                          | `loops=on&goo=1`                  |
| Température batterie                     | 31,9 → 31,2 °C (−0,7)                   | **27,2 → 32,2 °C (+5,0)**         |
| État thermique                           | 0 → 0                                   | 0 → 0                             |
| Couche Skia                              | 82 img/s, 0 perdue, 8 / 8 / 8 ms        | 125 img/s, 0 perdue, 8 / 8 / 8 ms |
| Interface React Native, images saccadées | 0,45 %                                  | 1,94 %                            |

En gestes (`scripts/bench/layer-fps.sh 10`, glissés répétés en adb) : **122 img/s** sur la couche Skia.

Lecture :
- **Fluidité** : 120 Hz tenus en continu, aucune image perdue.
- **Chauffe : +5,0 °C en 10 min.** Le champ ne se met plus jamais en pause (125 img/s en moyenne au lieu de 82), et chaque image dessine en plus les quatre calques du gluant. Pas de mesure témoin (`goo=0` sur la même build) : Thomas l'a refusée, on ne sait donc pas quelle part revient au gluant et quelle part à la matière continue. Pour mémoire, la Phase 0 donnait +0,4 °C en mode mouvement après allègement, et +6,4 °C matière continue avant allègement, sans gluant.
- Départ froid (27,2 °C, téléphone tout juste débranché du secteur) : la montée n'est pas directement comparable aux relevés partis à 30-32 °C.
- **Thomas accepte cette chauffe** (« on garde tel quel ») et la surveillera en usage réel. Le critère de la Phase 0 « Pixel tiède après 10 min » n'est plus tenu sur l'écran-banc en gestes continus.
- Pistes si la chauffe gêne un jour (à proposer, rien n'est fait) : mesure témoin `goo=0` ; boucles décoratives à 60 Hz quand on ne touche rien ; gluant figé (forme recalculée seulement quand une bulle bouge).

## Dette et suites

- **Plus de mesure « téléphone posé » au repos** : avec la matière toujours vivante, le champ ne se pose plus jamais ; le relevé de fin de Phase 1 (0 image au repos) ne vaut plus. Le coût au repos est celui des boucles en continu.
- **Le capteur sert encore** pour D-024 (secousses) ; son réveil (`awake`) ne pilote plus que le mode `loops=motion` de l'écran-banc et le réveil du champ en mode `motion`. Si `motion` n'est plus utile, on pourra le retirer (à proposer, pas fait).
- `CLAUDE.md` §4 (« tout se met en pause quand rien ne bouge ») et D-023 sont à mettre à jour par l'orchestrateur ; le handoff (goo réservé au plat) reste tel quel.
- La release locale de « Cooked dev » a remplacé la build EAS `development` sur le Pixel (signatures différentes ; Thomas s'est reconnecté). Le prochain build EAS demandera de la désinstaller à nouveau.
