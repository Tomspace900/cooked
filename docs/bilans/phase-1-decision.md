# Bilan de la session de décision — Phase 1 (frigo et magasin)

Session du 2026-11-05 avec Thomas. Mini-interview de début de Phase 1 (handoff/docs/00), plus les sujets que la Phase 1 soulève et que D-001 à D-025 ne couvrent pas.
Rien n'est commité ni modifié en dehors de ce fichier. L'orchestrateur reporte les décisions dans `docs/decisions.md` et la roadmap.

## Décisions

### D-026 — Grammaire : « vers le souffle = vers toi » (remplace un conflit résolu de handoff/docs/04) (2026-11-05)

- Contexte : Thomas voit la zone du souffle, en bas, comme « lui, sa maison ». Le handoff interdisait de jeter vers le bas, parce que glisser vers le bas veut dire revenir (docs/04, « Conflits résolus »).
- Options : lancer ou déposer vers le souffle · déposer seulement · garder l'interdit
- Décision (Thomas) : une bulle **déposée sur le souffle, ou lancée vers lui**, va « vers toi ». Les deux gestes sont acceptés. On les distingue du retour par le point de départ : un geste qui part d'une **bulle** va vers toi, un geste qui part du **vide** revient au plat. Le retour système Android ne change pas.
- Conséquences :
  - le moteur (`src/engine/physics/field.ts`) classe un lancer d'après sa trajectoire : s'il vise la zone du souffle, il va vers toi ; sinon c'est un lancer de côté, qui garde son sens actuel ;
  - le souffle reçoit la bulle (aspiration), puis l'ombre en pointillés permet d'annuler pendant 5 s, comme pour tout ce qui enlève ;
  - le souffle a désormais trois usages qui ne se contredisent pas : le toucher pour écrire, le maintenir pour parler (Phase 5), y déposer une bulle ;
  - la zone de dépôt reste au-dessus de la zone des gestes système d'Android, pour qu'un lancer vers le bas ne déclenche pas « accueil » ;
  - `CLAUDE.md` (§3, grammaire) est à mettre à jour par l'orchestrateur : ajouter « vers le souffle = vers toi ». Le handoff reste tel quel ; cette décision prime sur son interdit « jeter vers le bas ».

### D-027 — Rangement des courses : une à une, vers toi (tranche handoff/docs/09 #2) (2026-11-05)

- Contexte : le prototype range le panier dès qu'on revient sur la page frigo, donc trop tôt si l'on regarde le frigo en plein magasin.
- Options : automatique au retour au frigo · automatique seulement panier complet · geste explicite « fin des courses » ; puis, une fois D-026 posée, pour les oublis : elles attendent · rangées le lendemain
- Décision (Thomas) : **plus aucun rangement automatique**. Au magasin, amener une bulle vers toi = « acheté et ramené à la maison » : elle se range au frigo (le non-alimentaire disparaît). En fin de courses, Thomas amène tout vers lui, une bulle après l'autre. Les bulles oubliées **restent dans le panier**, sans rien d'automatique. Dire « j'ai fini mes courses » ou « range les courses dans le frigo » au souffle range tout le panier, mais **en Phase 4**, avec l'IA (pas de phrases fixes en Phase 1).
- Conséquences :
  - `goToPage` n'appelle plus `stowTaken` ; le rangement devient une action par bulle, et `stowTaken` (tout le panier) reste disponible pour l'intention de la Phase 4 ;
  - au rangement : `state = 'have'`, `quantity = 1`, `expiresAt` = maintenant + durée du rayon (D-031), `why` = « coché au magasin le JJ/MM » (D-033) ;
  - le bandeau du magasin ne dit plus « Glisse vers ton frigo pour ranger » mais, par exemple, « Tout est dans ton panier. Amène-les vers toi pour ranger. » (texte fr et en à écrire, sans tiret cadratin).

### D-028 — Au frigo : vers toi ou sur le côté = fini ; une réserve finie retourne à la liste (2026-11-05)

- Contexte : avec D-026, il y a deux gestes pour enlever une bulle du frigo.
- Options (sens du lancer de côté) : jeté sans le manger · pareil que mangé · plus de lancer de côté. Options (réserve finie) : retourne à la liste · disparaît comme le frais
- Décision (Thomas) : **vers toi et sur le côté veulent dire la même chose : fini**. Aucune distinction entre mangé et jeté. Une **réserve** (lait, riz, soja : verre avec un niveau) finie **repart en verre vide vers le magasin** (`buy`). Le frais fini disparaît. Pour racheter du frais, on le maintient avant (geste actuel « à racheter »).
- Conséquences : l'ombre d'annulation couvre aussi le retour d'une réserve à la liste (annuler la remet au frigo avec son niveau) ; le doublon est vérifié (pas de deuxième `buy` si la réserve est déjà sur la liste).

### D-029 — Au magasin : toucher = panier, vers toi = acheté, côté = retiré (2026-11-05)

- Options : les deux (panier et vers toi) · vers toi seulement depuis le panier · plus de panier
- Décision (Thomas) : **toucher** met la bulle dans le panier (le liquide monte) et la ressort au second toucher ; **vers toi** range au frigo, depuis « à prendre » comme depuis « dans le panier » ; **lancer de côté** retire de la liste (annulable). Maintenir dit toujours pourquoi la bulle est sur la liste.
- Conséquences : l'état `taken` reste ; la règle des doublons (handoff/docs/06) est conservée.

### D-030 — Ordre des rayons du magasin : fixe (tranche handoff/docs/09 #4) (2026-11-05)

- Options : fixe et on enregistre l'heure des « pris » · appris dès la Phase 1 · fixe sans rien enregistrer
- Décision (Thomas) : **ordre fixe du seed** (`produce`, `dairy`, `meat`, `grocery`, `household`), **rien d'enregistré** pour l'apprendre.
- Conséquences : pas de champ `takenAt` ; l'ordre appris reste une fonctionnalité reportée (docs/09), à rouvrir avec Thomas.

### D-031 — Durées de conservation : valeurs actuelles par rayon, date par produit, l'IA corrige en Phase 4 (2026-11-05)

- Contexte : `SHELF_LIFE_DAYS` (`src/design/tokens.ts`) : viande 3 j, crèmerie 7 j, légumes 6 j, épicerie 300 j ; trop court pour les œufs, la crème fermée ou les yaourts.
- Options : par produit dans le catalogue · par rayon revu · par rayon tel quel ; puis, pour « éditables par le LLM » : l'IA date chaque produit · l'IA réécrit une table dans Convex · les deux
- Décision (Thomas) : **les valeurs actuelles par rayon par défaut**, mais pas figées : **chaque item garde sa propre date** (`expiresAt`), et **en Phase 4 l'IA corrigera la date d'un produit précis** (« des œufs, ça tient 4 semaines »). Pas de table des durées dans Convex.
- Conséquences : rien de plus à construire en Phase 1 que `expiresAt` par item, calculé au rangement avec la durée du rayon ; le copilote présente cette date comme une estimation (« à finir vers vendredi, estimé »), jamais comme une certitude ; les durées par rayon restent dans le code.

### D-032 — Catalogue du souffle : dans l'app, bilingue (remplace la table `catalog` de handoff/docs/06) (2026-11-05)

- Contexte : le matcher doit marcher au magasin, donc hors ligne ; D-005 limite le hors ligne à `items` ; le catalogue du seed (57 produits) n'est qu'en français (D-011).
- Options : dans l'app, bilingue · table Convex, bilingue · dans l'app, en français seul
- Décision (Thomas) : **catalogue livré dans l'app** (fichier de données), **chaque produit avec son nom en fr et en en**, et des mots-clés dans les deux langues. Pas de table Convex `catalog`.
- Conséquences :
  - le matcher (normalisation sans accents ni casse, œ → oe, mots-clés, score) est une fonction pure de `features/fridge/logic/`, testée en Jest, qui cherche dans les mots-clés des **deux** langues quelle que soit la langue du téléphone ;
  - « kle » propose Mouchoirs en français et Tissues en anglais (`kleenex` est un mot-clé des deux) ; « tis » propose Tissues ;
  - un item ajouté depuis le catalogue garde la clé du produit (`catalogKey`) et s'affiche dans la langue du téléphone ; un mot inconnu garde le texte tapé et va en épicerie (`grocery`) ;
  - les clés du catalogue et les rayons sont en anglais (D-010).

### D-033 — Le « pourquoi » d'une bulle : texte libre dans la langue du moment (2026-11-05)

- Contexte : le champ `why` (« coché au magasin le 31/10 », « tu me l'as dit », « estimé ») est une phrase française dans le handoff, alors que l'interface est fr et en.
- Options : source + date stockées, texte fabriqué par `translate()` à l'affichage · texte libre écrit une fois dans la langue du moment
- Décision (Thomas) : **texte libre**, écrit une fois dans la langue du téléphone au moment où il naît. Il ne se retraduit pas si la langue change.
- Conséquences : les phrases produites par l'app (rangement, ajout au souffle) sont écrites via `translate()` au moment de l'écriture ; `source` reste un champ à part (D-010) ; l'IA de la Phase 4 pourra écrire ses propres phrases ; le seed de démo est chargé dans la langue du téléphone de l'appareil qui le joue (D-034).

### D-034 — Données de départ : démo en dev, vide en prod (2026-11-05)

- Options : démo en dev, vide en prod · démo partout · vide partout
- Décision (Thomas) : déploiement **`dev`** : frigo et liste de démo du seed, textes en fr et en, sources mises à jour (« coché au magasin », plus de tickets Carrefour ou Monoprix) ; déploiement **`prod`** : frigo et liste **vides**.
- Conséquences : le premier jour, Thomas remplit son vrai frigo par de « fausses courses » (ajouter au souffle, puis amener vers lui), sans geste nouveau ; le seed se rejoue sur `dev` à volonté et ne touche jamais `prod` (D-007).

### D-035 — Connexion : mot de passe au souffle (précise D-006) (2026-11-05)

- Contexte : D-006 prévoit un seul compte par mot de passe, et une connexion qui respecte « zéro boîte ».
- Options : mot de passe seul au souffle, identifiant fixé dans la config · e-mail puis mot de passe au souffle
- Décision (Thomas) : le bandeau demande le mot de passe (« C'est toi ? Ton mot de passe. », texte à finaliser en fr et en), le souffle s'ouvre en **saisie masquée, sans bordure**. L'**identifiant du compte est fixé dans la configuration de l'app** : rien d'autre à taper. Sur un déploiement vide, le premier mot de passe crée le compte, puis l'inscription se ferme.
- Conséquences : Thomas tape lui-même son mot de passe, une fois sur `dev` et une fois sur `prod` (l'agent ne saisit jamais d'identifiants) ; la fermeture de l'inscription est vérifiée côté serveur (refus si un utilisateur existe déjà) ; la session est gardée dans `expo-secure-store` (D-006) ; un mot de passe refusé se dit dans le bandeau, avec chaleur, sans jargon.

### D-036 — Hors ligne : démarrage sans réseau inclus (précise D-005) (2026-11-05)

- Options : démarrage sans réseau inclus · seulement si le réseau tombe en cours d'usage
- Décision (Thomas) : l'app **démarre aussi sans réseau** (mode avion, ou première ouverture du jour en plein magasin) : frigo et liste lus depuis le cache MMKV, session gardée, gestes mis en file puis rejoués au retour du réseau.
- Conséquences (recommandation de l'agent, non contestée) :
  - un seul téléphone écrit dans `prod` : en cas de conflit, la dernière modification gagne (`updatedAt`) ;
  - chaque mutation porte un identifiant créé sur le téléphone, pour un rejeu sans doublon, y compris pour un item créé hors ligne ;
  - le catalogue étant dans l'app (D-032), le souffle marche hors ligne ;
  - le bandeau ne parle du réseau que si une synchronisation échoue vraiment.

### D-037 — Dette TalkBack : test en ouverture, non bloquant (précise D-025) (2026-11-05)

- Options : corriger avant de bâtir le frigo · noter et continuer
- Décision (Thomas) : la réalisation **s'ouvre** par le test TalkBack de l'écran-banc (Thomas active TalkBack lui-même sur le Pixel). **Si la couche ne tient pas, on note les manques et on continue** ; les corrections se font en fin de Phase 1.
- Conséquences : le critère « TalkBack peut tout faire » reste un critère de fin de Phase 1 ; déjà repéré à la lecture du code : `A11yAction` (`src/engine/useField.ts`) ne propose que `tap`, `hold` et `finish`, il manque le changement de rayon et, avec D-026, « vers toi ».

### D-038 — Mise en place de Convex (2026-11-05)

- Contexte : D-006 et D-007 ; Thomas a déjà un compte Convex (geodoku) ; l'agent ne saisit jamais d'identifiants.
- Décision (Thomas, sur proposition de l'agent) :
  - **Thomas** lance une fois `pnpm dlx convex dev` dans le repo : connexion à son compte, création du projet `cooked` et du déploiement `dev` ;
  - **l'agent** écrit ensuite schéma et fonctions, pose les clés de Convex Auth (`JWT_PRIVATE_KEY`, `JWKS`) avec la CLI sur `dev` puis `prod`, crée le déploiement `prod` au premier `convex deploy`, et met l'URL de chaque déploiement dans les profils EAS (`development` → `dev`, `preview` → `prod`) ; ces URL ne sont pas secrètes ;
  - l'identifiant fixe du compte (D-035) est choisi par Thomas.

## Questions encore ouvertes

Aucune ne bloque la Phase 1.

- **Apprendre le rayon d'un mot inconnu** : un mot inconnu va en épicerie ; si Thomas le dépose ensuite sur un autre tas, faut-il s'en souvenir la fois suivante ? Non tranché : **ne pas construire** sans accord.
- **Phrases du souffle** (« j'ai fini mes courses », « j'ai fini la crème ») : Phase 4 (D-027).
- **Correction des dates par l'IA** : Phase 4 (D-031).
- **Ordre des rayons appris** : reporté (D-030).

## Plan de réalisation de la Phase 1

Validé par Thomas le 2026-11-05.

Chaque étape se termine par son critère vérifié, un commit sur `main` et un push (D-014). Textes fr et en livrés à chaque étape (D-011). Chaque geste est livré avec son équivalent TalkBack.

| #   | Étape                                                                                                                                                                                                                                                                                                     | Critère de fin                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Test TalkBack de l'écran-banc** (dette D-025, D-037). Thomas active TalkBack sur le Pixel ; on déroule : lire une bulle, actions nommées (« dans le panier », « à racheter », « fini »), zones de 48 dp, changer de page, revenir, annuler par l'ombre.                                                 | Rapport `docs/bench/phase-1-talkback.md` avec chaque point OK ou KO. Non bloquant : les KO vont à l'étape 10.                                                                                                                                                                                                                                                                                  |
| 2   | **Grammaire « vers toi » dans le moteur** (D-026 à D-029) : dépôt et lancer vers le souffle, lancer de côté, retrait du rangement automatique, réserve finie → liste, ombre pour tout ce qui enlève ; actions TalkBack correspondantes (« mangé », « acheté », « changer de rayon »).                     | Tests Jest du champ : lancer vers le souffle depuis une bulle du frigo → fini ; depuis une bulle du magasin (`buy` ou `taken`) → `have` avec la durée du rayon ; non-alimentaire → disparaît ; réserve → `buy` ; geste depuis le vide → retour ; revenir au frigo ne range rien ; l'ombre annule dans les 5 s. Sur le Pixel : les gestes se distinguent sans erreur, aucune régression de fps. |
| 3   | **Convex : projet, schéma `items`, auth** (D-006, D-007, D-038) : Thomas lance `convex dev` ; schéma en anglais (états, rayons, sources, `catalogKey`, `expiresAt`, `why`, `removedAt`, `updatedAt`, identifiant client) ; Convex Auth `Password` avec inscription fermée ; déploiements `dev` et `prod`. | `pnpm lint` (typecheck app + convex) et CI `quality` verts ; le schéma se déploie sur `dev` et `prod` ; une deuxième inscription est refusée sur `dev`.                                                                                                                                                                                                                                        |
| 4   | **Connexion au souffle** (D-035) : bandeau, saisie masquée sans bordure, session dans `expo-secure-store`.                                                                                                                                                                                                | Sur le Pixel (build `dev`) : Thomas se connecte une fois ; l'app relancée ne redemande rien ; un mauvais mot de passe se dit dans le bandeau.                                                                                                                                                                                                                                                  |
| 5   | **Catalogue bilingue et matcher** (D-032) : fichier de données fr/en, matcher pur, doublons, inconnu → épicerie.                                                                                                                                                                                          | Jest : « kle » → Mouchoirs (fr) et Tissues (en), « tis » → Tissues, accents et casse ignorés, mot inconnu → `grocery`, doublon `buy`/`taken` refusé ; test « mêmes clés dans les deux locales » vert.                                                                                                                                                                                          |
| 6   | **Seed de démo et champ branché sur Convex** (D-034, D-033) : adaptateur du seed (clés anglaises, textes dans la langue de l'appareil, sources à jour), seed sur `dev` seulement ; frigo et magasin lus depuis `items`, chaque geste écrit sa mutation.                                                   | Sur le Pixel (`dev`) : frigo et magasin de démo affichés ; chaque geste (panier, vers toi, côté, maintenir, déposer sur un autre tas, ombre) survit à une relance de l'app.                                                                                                                                                                                                                    |
| 7   | **Souffle en mode texte** : toucher le souffle, champ sans bordure, suggestions en gouttes, Entrée ajoute à la liste (depuis le frigo comme depuis le magasin), « ✓ » pour un produit déjà sur la liste.                                                                                                  | Sur le Pixel : « kle » propose Mouchoirs et Entrée l'ajoute dans Maison & hygiène ; un mot inconnu va en épicerie avec le message du bandeau ; un doublon est signalé.                                                                                                                                                                                                                         |
| 8   | **Bandeaux du frigo et du magasin** : à finir vite (orange ≤ 2 jours), réserve presque vide, comptes du magasin, panier complet (D-027), sources honnêtes (« estimé »).                                                                                                                                   | Jest des messages du bandeau (fr et en, un message à la fois, pas de tiret cadratin) ; captures du Pixel comparées à la main à `handoff/screens/10`, `11`, `13`, `14`, `15`.                                                                                                                                                                                                                   |
| 9   | **Hors ligne** (D-005, D-036) : cache MMKV de `items`, file de mutations avec identifiant client, démarrage sans réseau, rejeu, dernière modification gagnante.                                                                                                                                           | Jest de la file : rejeu dans l'ordre, sans doublon, item créé hors ligne puis modifié, conflit résolu par `updatedAt`. Sur le Pixel : parcours complet au magasin en mode avion, app tuée et relancée hors ligne, puis synchronisation correcte au retour du réseau.                                                                                                                           |
| 10  | **Corrections TalkBack, prod et fin de phase** : KO de l'étape 1, `prod` vide, build EAS `preview` vers `prod`, connexion `prod`, premières « fausses courses ».                                                                                                                                          | Checklist manuelle ci-dessous entièrement cochée sur le Pixel ; build EAS de dev installé ; bilan `docs/bilans/phase-1-realisation.md` écrit.                                                                                                                                                                                                                                                  |

## Checklist manuelle de fin de phase (remplace les critères Maestro, D-013)

À dérouler sur le Pixel 11 Pro, téléphone en français puis en anglais pour les textes.

**Gestes au frigo**
- [ ] Toucher une bulle : le bandeau dit d'où le copilote le sait.
- [ ] Maintenir une bulle (anneau) : à racheter, un verre vide part vers le magasin ; maintenir puis glisser : le maintien gagne.
- [ ] Amener une bulle vers le souffle (dépôt, puis lancer) : finie ; l'ombre l'annule dans les 5 s, plus après.
- [ ] Lancer une bulle sur le côté : finie, même ombre.
- [ ] Finir une réserve (lait, riz) : elle repart vide vers le magasin ; l'ombre la remet au frigo.
- [ ] Déposer une bulle sur un autre tas : elle change de rayon.

**Gestes au magasin**
- [ ] Toucher : dans le panier (le liquide monte) ; toucher encore : ressortie.
- [ ] Amener vers le souffle depuis « à prendre » et depuis « dans le panier » : rangée au frigo avec une date estimée ; le non-alimentaire disparaît.
- [ ] Lancer sur le côté : retirée de la liste ; l'ombre l'annule.
- [ ] Maintenir : pourquoi elle est sur la liste.
- [ ] Revenir au frigo en plein magasin : rien ne se range ; les bulles du panier attendent.
- [ ] Bandeau : « N à prendre », puis panier complet.

**Navigation**
- [ ] Glisser à gauche et à droite dans le vide : frigo ↔ magasin.
- [ ] Glisser vers le bas dans le vide : retour au plat ; le retour système Android fait pareil.
- [ ] Un lancer vers le bas ne déclenche jamais le geste « accueil » d'Android.

**Souffle**
- [ ] « kle » propose Mouchoirs (Tissues en anglais) ; Entrée l'ajoute dans Maison & hygiène.
- [ ] Mot inconnu → épicerie, avec le message ; doublon → « déjà sur ta liste ».

**Connexion et données**
- [ ] Première connexion au souffle en saisie masquée ; relance sans redemander ; mauvais mot de passe dit avec chaleur.
- [ ] `dev` montre la démo, `prod` est vide.

**Hors ligne**
- [ ] Mode avion : l'app démarre, le frigo et la liste sont là.
- [ ] Parcours complet au magasin en mode avion (panier, vers toi, retrait, ajout au souffle), app tuée et relancée.
- [ ] Retour du réseau : tout est synchronisé, sans doublon.

**TalkBack**
- [ ] Chaque bulle se lit (nom, état, urgence) et propose ses actions nommées : panier, vers toi, fini, à racheter, changer de rayon, pourquoi.
- [ ] Changer de page, revenir, annuler par l'ombre : possibles sans geste.
- [ ] Zones de 48 dp au moins ; connexion faisable avec TalkBack.

**Sobriété**
- [ ] Aucune régression de fps ni de chauffe sur l'écran-banc de la Phase 0 (10 min, `pnpm bench:heat`).
- [ ] Champ figé téléphone posé, matière qui réagit téléphone en mouvement (D-023, D-024).

## Ce que l'orchestrateur doit aussi mettre à jour

- `CLAUDE.md` §3 : ajouter « vers le souffle = vers toi » (D-026).
- `docs/glossary.md` : « vers toi » (`toBreath` ou nom à choisir), « fini », « acheté » ; `catalogKey`.
- handoff/docs/04 et 05 restent tels quels (référence d'origine) ; c'est `docs/decisions.md` qui fait foi.
