# Cooked — dossier de passation

*Le copilote culinaire de Thomas. Pour les soirs où t'es cooked.*

App Android personnelle de Thomas, en **React Native avec Expo**. Elle lui retire la charge mentale du « qu'est-ce qu'on mange ce soir », du frigo et des courses. Il n'y a ni boutons ni formulaires : uniquement des gestes, de la matière (gouttes, bulles, liquide, lumière) et une entrée universelle en bas de l'écran, appelée **le souffle**.

Ce dossier est destiné à un agent Claude Code chargé de construire l'app.

**Mise en place** : crée le repo, copie ce dossier à sa racine sous le nom `handoff/`, puis déplace `handoff/CLAUDE.md` à la racine du repo. Lance ensuite l'agent avec : *« Lis CLAUDE.md et tout handoff/, puis commence par l'interview de cadrage de handoff/docs/00. Ne code rien avant mon go. »*

## Contenu

| Chemin | Rôle |
|---|---|
| `CLAUDE.md` | Consignes de travail pour l'agent : règles, priorités, interdits. **À copier à la racine du repo.** |
| `docs/00-interview-de-cadrage.md` | **Première étape de l'agent** : ce qui est déjà décidé, les questions à poser à Thomas (au démarrage et à chaque phase), le format du journal de décisions. |
| `docs/01-vision-et-principes.md` | Le produit, la philosophie, les règles de cohérence. |
| `docs/02-stack-et-architecture.md` | Stack **recommandée** et argumentée, à valider en interview : alternatives écartées, risques, arborescence. |
| `docs/03-design-system.md` | Lumière de la journée, thèmes, typo, matières, mouvement, physique. |
| `docs/04-grammaire-des-gestes.md` | Chaque geste, écran par écran, avec ses seuils et ses équivalents clavier. |
| `docs/05-ecrans.md` | Les 3 écrans et leurs états, avec les captures correspondantes. |
| `docs/06-modele-de-donnees.md` | Schéma Convex proposé. |
| `docs/07-ia-chef-d-orchestre-et-donnees.md` | Rôles de l'IA, recalage des minuteurs, tickets de caisse, apprentissage. |
| `docs/08-plan-de-build.md` | Phases, critères d'acceptation et tests. |
| `docs/09-decisions-ouvertes.md` | Décisions déjà prises, points ouverts, reports volontaires. |
| `tokens/tokens.ts` | **Source de vérité** des tokens : couleurs, lumière horaire, mouvement, physique, seuils de gestes. À copier tel quel. |
| `tokens/tokens.css` | Les mêmes valeurs en CSS : référence pour lire les maquettes web, pas pour l'app native. |
| `data/seed.json` | Données de démo réalistes : goûts, frigo, liste, catalogue, 14 recettes structurées. |
| `maquettes/*.dc.html` | **Maquettes jouables, référence visuelle et comportementale.** |
| `screens/*.png` | 18 captures des états clés (@2x). |

## Ouvrir les maquettes

Ouvre `maquettes/CopiloteSoir.dc.html` dans Chrome, directement depuis le disque. Les trois écrans sont reliés entre eux : points en haut à droite, glisser vers le bas.

Paramètres d'URL disponibles :
- `?heure=8h|12h30|19h45|23h|auto` : heure de la journée.
- `?vue=cuisine|après` sur CopiloteSoir, `?vue=magasin` sur CopiloteFrigo.
- `?vitesse=réelle|×10|×60` : accélère les minuteurs.
- `?fit=0` : taille réelle, sans cadre de téléphone.

Utilise l'émulation mobile de Chrome (DevTools) pour que les gestes tactiles soient fidèles.

> Les maquettes sont des prototypes **web** (HTML, CSS, SVG) : un seul fichier par écran, état local, rendu complet à chaque image. La cible est **native** (Reanimated + Skia) : on traduit, on ne recopie pas. Elles fixent le **quoi** : rendu, gestes, timings, textes. Elles ne fixent **pas** le **comment** : l'architecture de production est décrite dans `docs/02`. `maquettes/runtime/dc-shim.js` est un petit moteur de lecture écrit pour les ouvrir hors de l'outil de design. Ce n'est pas du code à réutiliser.

## Les 3 écrans en une image

| Plat du moment | Cuisine (chef d'orchestre) | Frigo | Magasin | Mémoire |
|---|---|---|---|---|
| ![](screens/01-plat-19h45-nuit.png) | ![](screens/06-cuisine-minuteur.png) | ![](screens/10-frigo-19h45.png) | ![](screens/14-magasin-panier.png) | ![](screens/17-memoire-nuit.png) |
