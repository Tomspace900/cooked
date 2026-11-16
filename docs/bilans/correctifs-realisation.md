# Bilan des correctifs avant la Phase 3

Petite session du 2026-11-16, demandée par Thomas après quelques jours d'usage. Commits : `81662ab` (textes et consignes), `335da4e` (point et portail partagés), `b3488ba` (le souffle devient l'agent), puis ce bilan. Tout est poussé sur `main`.

## Ce qui est livré

### 1. Plus de texte de remplissage (« une app pratique, pas esthétique »)

Liste proposée à Thomas, appliquée telle quelle :

- **Retirés** (rien ne s'affiche à la place) :
  - sous les tas : le nombre chez toi, « x à prendre » et « tout est pris » au magasin ;
  - bandeau du magasin : « x à prendre, dans l'ordre des rayons. », « x à prendre, y dans ton panier. », « Tout est dans ton panier. Amène-les vers toi pour ranger. », « Liste vide. Touche le souffle pour ajouter. » (le bandeau du magasin se tait toujours) ;
  - bandeau de chez toi : « Rien ne presse chez toi. » (« À finir vite : … » et « Presque plus de … » restent) ;
  - bandeau du plat : les voix des moments (« Ce soir, trois évidences. », « Trois idées pour midi. », nuit, matin, fin de journée) ;
  - saisie ouverte : « Tape, Entrée, et ça file dans le bon tas. Tu peux enchaîner. » ;
  - le « ⇆ » après l'heure du plat.
- **Raccourcis** (l'information reste, le conseil part) : « Crème : fini. » (sans « Touche son ombre pour annuler », de même pour « de retour sur ta liste » et « retiré de la liste »), « Lait : sur ta liste. », « « kiwi » → épicerie. », goutte « manque », « Pas d'autre version pour celle-ci. », « La cuisine pas à pas arrive bientôt. », « Je n'ai pas encore de recettes. ».
- **Corrigé** : toucher l'agent du plat disait « écris au frigo » ; il dit « écris chez toi ».
- **Gardés** : le pourquoi des bulles, les échéances, les réponses aux gestes (ajouté, rangé, déjà sur ta liste, Nouvelle fournée), la connexion et les erreurs. Le compte des tas reste dans l'en-tête TalkBack (sans les yeux, on ne compte pas les bulles).

Le bandeau accepte désormais « rien » (`message: null`) ; `fridgeWhisper` et `dishWhisper` renvoient `null` quand ils n'ont rien à dire, `storeWhisper` n'existe plus. Le nom d'un tas descend là où finissait son compte.

### 2. Consignes de gestes : supprimées

Choix de Thomas : plus aucune consigne en bas du plat, de chez toi et du magasin. La connexion (« touche l'agent pour écrire ») et l'écran d'erreur gardent la leur. Un **tuto interactif à l'accueil** viendra, « vraiment dans longtemps » ; il remplace dans la roadmap la dette « consignes apprises après trois usages ».

### 3. « Le souffle » s'appelle « l'agent »

Thomas : « techniquement c'est ici qu'on interagira avec lui ». Renommé partout sauf dans les décisions et les bilans passés :

- code `breath` → `agent` : `AgentInput`, `AgentDrops`, `AgentCanvas`, `agentEntry`, `inAgent`, `inDishAgent`, `AGENT`, `field.agent`, `PHYSICS.agent`, `GESTURES.agentDropHeight` / `agentHalfWidth`, `th.agent`, `agentInk`, événement du plat `agent`, `FIELD_GESTURES.*.toAgent`, clés `a11y.agent.*`, `dish.say.agent` ; `breatheOut` → `fromAgent` (une bulle naît de l'agent) ;
- `breathe` reste : c'est le verbe de la respiration de la matière (`MOTION.loops.breathe`), pas le nom de la bulle ;
- textes affichés : « touche l'agent pour écrire » / « touch the agent to write » ;
- commentaires, `CLAUDE.md`, `docs/glossary.md`, `docs/roadmap.md`, `docs/DESIGN_SYSTEM.md`, `docs/recettes.md`, commentaires Convex (aucun déploiement nécessaire).

Le glossaire distingue « l'agent » (la bulle du bas, `agent` côté interface) de « l'agent IA » (Phase 3, `agent` côté Convex).

### 4. Le même point et le même portail dans les deux sens

**Pourquoi c'était différent** : le plat (Phase 2) a son moteur, `dishStage`, où le point était un objet de la physique, et son portail était une seconde toile Skia (`PortalCanvas`) posée par-dessus l'écran. Chez toi et le magasin (Phase 1) tournent sur `field`, où le point n'était qu'un dessin : un `Pressable` invisible captait le toucher et lançait le retour du glisser vers le bas. La Phase 2 a tenté `PortalCanvas` sur le frigo, la seconde toile ne s'y affichait pas, et c'est resté en dette. Le point du champ n'était même pas à la même place (x 292 contre 347).

**Maintenant, un seul code** :

- `src/engine/physics/navSeed.ts` : état, ressort, toucher, tirer au-delà de 90 px, ouverture du portail (560 ms, d'un coup en mouvement réduit), verrou des gestes ; utilisé par `dishStage` et par `field` / `useField` ;
- `src/ui/matter/drawNavSeed.ts` : le point (respire, suit le doigt, grossit, légende qui s'efface) et le portail, **dessinés dans la toile de chaque écran**, en dernier : plus de seconde toile ;
- `src/ui/PortalFade.tsx` : les textes posés sur la toile (bandeau, noms du plat) s'effacent pendant le début de l'ouverture, puisque le disque est dessiné sous eux ;
- `src/features/nav/navSeedA11y.ts` et `src/ui/NavSeedTarget.tsx` : la même action TalkBack (« Aller chez toi » / « Revenir au plat »), rendue seulement avec un lecteur d'écran ;
- jeton `NAV_SEED` (remplace `DISH.seed` et `DISH.portal`) ; mêmes haptiques (`lift` au soulèvement, `confirm` à l'ouverture).

Le glisser vers le bas depuis le vide et le retour Android reviennent toujours au plat avec la feuille qui descend, comme avant.

## Vérifications

- Jest : 182 tests (176 avant), dont `navSeed.test.ts` (seuils, ressort, portail, champ tenu éveillé) et `navSeedA11y.test.ts` (chaque geste a son action, libellés fr et en). Biome, tsc et `check:design-system` passent.
- **Pixel 11 Pro, Cooked dev** (client de développement EAS 7519a73b, nouveau JS par Metro), gestes adb, captures et vidéos d'écran dans `correctifs-captures` des notes partagées :
  - [x] plat : bandeau réduit à « MON. 11:11 », plus de consigne, légende « home » sous le point ;
  - [x] point tiré du plat vers le milieu → portail vert depuis le point lâché, le titre s'efface → chez toi ;
  - [x] chez toi : noms des tas sans compte, bandeau muet, plus de consigne ; le point « dish » à la même place que sur le plat ;
  - [x] point tiré de chez toi vers le milieu → il suit le doigt et grossit, portail orange, « AT HOME » s'efface → plat ;
  - [x] magasin : ni « 1 à prendre », ni compte, ni consigne ;
  - [x] saisie ouverte : plus de phrase, seul l'exemple grisé du champ ;
  - [ ] point tiré court chez toi (il revient) : couvert par Jest, pas rejoué au doigt ;
  - [ ] TalkBack sur le téléphone : non vérifié (l'activer change un réglage du système) ; couvert par Jest.
- **Chauffe** : non mesurée. Le portail entre dans la boucle de dessin du champ ; la mesure demande une release locale (désinstaller le client de développement, se reconnecter deux fois) et le téléphone débranché 10 min. Thomas l'a reportée.

## Builds

- **EAS `development` et `preview`** : refusés, le compte Expo a épuisé ses builds Android gratuits du mois (remise à zéro le 1er décembre). Cooked dev n'en a pas besoin : seul du JavaScript a changé, le client installé le charge par Metro.
- **Cooked (`prod`)** : build `preview` en local (`eas build --profile preview --local`, commit `b3488ba`), avec l'accord de Thomas, installé sur place le 2026-11-16 (`adb install -r`, même clé de signature, session gardée). Vérifié : le plat en français sans consigne ni chuchotement, aller-retour plat ↔ chez toi par le point, « À finir vite : … » gardé chez toi. Le hook n'a rien déployé (hors des serveurs EAS, `EAS_BUILD` n'est pas posé et la clé secrète n'y est pas) ; inutile ici, seuls des commentaires ont changé côté Convex depuis le dernier `preview` (`3a88865`). Un vrai changement Convex demandera un build EAS ou un `convex deploy` lancé par Thomas.

## Écarts

- Le point de chez toi passe de x 292 à x 347, comme sur le plat (choix de Thomas : « tout pareil »).
- Le point du champ et sa légende prennent le dessin du plat (halo en dégradé, point qui grossit au doigt) au lieu de l'ancien point du champ (opacité qui respire).
- Le bandeau et les textes s'effacent pendant l'ouverture du portail (avant, `PortalCanvas` les recouvrait) ; même rendu final, puisque le disque couvre l'écran.
- Toucher le point chez toi ouvre maintenant le portail (avant : la feuille descendait, comme le glisser vers le bas).

## Dette

1. **Chauffe** chez toi avec le portail dans `drawField` : à mesurer (avec la mesure « beaucoup de bulles » déjà en attente, début de la Phase 3).
2. **Build `development` EAS** à refaire après le 1er décembre si une dépendance native change ; d'ici là, release locale ou client actuel.
3. **Clavier de la connexion** : après la connexion sur Cooked dev, le clavier est resté ouvert sur le plat (une touche du clavier physique le rouvre). Observé une fois, pas corrigé (hors sujet).
4. Le bouton flottant des outils Expo recouvre le point dans le client de développement : gênant pour tester le point à la main (pas dans Cooked).

## Décisions à consigner

- Plus de texte de remplissage : le bandeau se tait quand il n'a rien à dire ; liste ci-dessus.
- Consignes de gestes supprimées ; tuto interactif des gestes à l'accueil, bien plus tard.
- « Le souffle » devient « l'agent » (code `agent`).
- Point de navigation et portail partagés (`navSeed`, `drawNavSeed`, `NAV_SEED`) : mêmes geste, place, dessin, seuils, haptique et action TalkBack du plat vers chez toi et de chez toi (et du magasin) vers le plat ; le portail est dessiné dans la toile de l'écran.
