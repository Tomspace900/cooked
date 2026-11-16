# Bilan : session recettes (D-054)

Session du 14 au 16 novembre 2026, menée avec Thomas.

**Statut** : les 7 recettes de Thomas et les 29 produits de son fichier sont importés sur `dev` et sur `prod`, et vérifiés dans Convex le 2026-11-16. Leur format :
- recettes au format D-063/D-064, sans accroche (D-067) ;
- clé `pasta` (D-070) ;
- chaque produit a son endroit chez toi (`place`, D-069).

Rien n'est commité, ce bilan compris.

## Décisions prises avec Thomas

- **R-1 — Langue** : les recettes sont écrites en **français** (`locale: "fr"`). Elles restent en français même sur le Pixel réglé en anglais (D-053).
- **R-2 — Première base** : les plats que Thomas cuisine vraiment les soirs sans énergie, **7 pour commencer**. Il en a d'autres « pas en tête », à ajouter plus tard.
- **R-3 — Ingrédients hors catalogue** (_dépassée par D-063 et D-064_) : ils devaient rester hors de `uses`. Thomas précise : dire « il faut racheter des lentilles » doit ajouter au panier sans toucher aux réserves.
- **R-4 — Quantités en repas** (_reprise par D-064_) : Thomas compte **en repas** (1, 2 ou 4, au choix dans l'app), pas en personnes.
- **R-5 — Fromages** des pâtes crème-fromages : parmesan et emmental.
- **R-6 — Sauvegarde** : **aucune**. Convex fait foi, et le fichier d'import ne vit que dans le dossier temporaire de la session.
- **R-7 — Le catalogue doit apprendre** (_dépassée par D-063, table Convex `products`_) : un produit inconnu (« chorizo ») doit être reconnu avec son rayon, sa couleur, sa conservation et ses recettes, au lieu d'un catalogue figé dans l'APK.
- **R-8 — Chaque recette a son propre nombre de repas** (_reportée dans D-064 corrigée, 4608c09_). Comme dans un livre de cuisine, la recette indique pour combien de repas valent ses quantités. Thomas : « on va pas faire des recettes pour une demi quiche ».
- **R-9 — Plus d'accroche** (_reportée dans D-067, 56c6eb0_). Sous le plat, il n'y a que la raison tirée du frigo et ce qui manque.
- **R-10 — « Pâtes », pas « Penne »** : ce ne sont pas forcément des penne. Le produit s'appelle « Pâtes » / « Pasta », et sa clé devient `pasta` (**D-070**, migrée par la session « Chez toi »). « penne » reste un mot-clé.
- **R-11 — Les placards de Thomas** : ce qu'il a « tout le temps » devient des placards (`staple`, `isReserve`), jamais comptés comme manquants. Cela vaut aussi pour les ingrédients principaux (pâtes, riz, lentilles, lait).
  - Épices : paprika fumé, cumin, curry madras, curry korma, colombo, gingembre en poudre, muscade.
  - Sauces et huiles : sauce soja sucrée, sauce soja salée, arôme Maggi, huile d'olive, huile de coco.
  - Assaisonnement : sel, poivre.
  - Féculents : lentilles vertes, pâtes, riz.
  - Autres : ail, café, lait, lait d'avoine, sucre en poudre, farine, levure chimique.

  Des produits génériques sont précisés :
  - `curry` devient « Curry madras » ;
  - `oil` devient « Huile d'olive » ;
  - `soy` devient « Sauce soja salée », à côté du nouveau `sweetSoy`.

  Contrepartie : un placard vide ne se voit pas dans les recettes.
- **R-12 — « Chez toi »** (_remontée à l'orchestrateur, devenue D-068 à D-070_) : en entrant son stock au souffle, Thomas a demandé trois changements.
  - Le souffle ajoute là où tu es.
  - La page frigo devient « Chez toi ». Les bulles y sont regroupées par endroit (Frigo, Placard, Épices & sauces, Corbeille, Ménage), et tous les placards restent visibles, en petit.
  - Toucher une goutte vide le champ.

## Recettes (format D-064)

| Clé                   | Titre                             | `meals` | Ingrédients principaux                    | Humeurs         | Variante              |
| --------------------- | --------------------------------- | ------- | ----------------------------------------- | --------------- | --------------------- |
| `chorizoCreamPasta`   | Pâtes au chorizo et à la crème    | 1       | pasta, chorizo, thickCream                | lazy, indulgent | `creamyCheesePasta`   |
| `creamyCheesePasta`   | Pâtes crème, parmesan et emmental | 1       | pasta, thickCream, parmesan, gratedCheese | lazy, indulgent | `chorizoCreamPasta`   |
| `quicheLorraine`      | Quiche lorraine                   | 3       | pastry, bacon, eggs, thickCream           | indulgent       |                       |
| `lentilsSausages`     | Lentilles-saucisses               | 1       | lentils, sausages                         | indulgent       |                       |
| `coconutCurryChicken` | Poulet curry-coco et riz          | 1       | rice, chicken, coconutMilk                | lazy            | `honeySoyChicken`     |
| `honeySoyChicken`     | Poulet miel-soja et riz           | 1       | rice, chicken, honey, soy                 | indulgent       | `coconutCurryChicken` |
| `steakGreenBeans`     | Steak haché et haricots verts     | 1       | steak, greenBeans                         | light, lazy     |                       |

Moments :
- toutes les recettes sont servies `midday`, `dusk` et `evening` ;
- les deux pâtes le sont aussi `night`.

Les ingrédients secondaires sont structurés eux aussi : oignon, carotte, laurier, lait, emmental de la quiche, muscade, fécule, ail, beurre.

### Où elles sont

- **`dev`** :
  - Importées le 2026-11-14, réimportées sans accroche le 2026-11-15, puis migrées vers `pasta`.
  - Les clés `lentilsSausages`, `coconutCurryChicken` et `honeySoyChicken` existent aussi dans la démo : les versions de Thomas les remplacent (`pnpm demo:reset` rend la démo).
  - Sauvegardes de l'orchestrateur dans le dossier partagé : `dev-recipes-ancien-format-2026-11-14.jsonl`, `dev-recipes-avec-accroche-2026-11-15.jsonl` et `chez-toi-sauvegarde-dev-2026-11-15`.
- **`prod`** :
  - Importées le 2026-11-16 par Thomas lui-même, avec son accord : les permissions de la session recettes avaient refusé la commande.
  - Avant l'import, `prod` comptait 66 produits avec leur endroit, la clé `pasta`, aucune recette et un seul compte. Le fichier passait `--check --prod`.
  - Vérifié après : les 7 recettes (sans `hook`, la quiche à 3 repas) et 84 produits, dont 25 placards, avec un endroit pour chacun. Tous les ingrédients des recettes existent.

## Produits (table `products`, par l'import)

| Clé                   | Nom                                                                                                            | Endroit                                             | Remarque                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------- |
| `chorizo`             | Chorizo                                                                                                        | Frigo                                               | conservation 21 jours                                    |
| `greenBeans`          | Haricots verts                                                                                                 | Frigo                                               |                                                          |
| `carrots`             | Carottes                                                                                                       | Frigo                                               | conservation 14 jours                                    |
| `bayLeaf`             | Laurier                                                                                                        | Épices & sauces                                     | placard                                                  |
| `pasta`               | Pâtes                                                                                                          | Placard                                             | ancien `penne` (R-10, D-070), placard                    |
| 9 placards nouveaux   | `cumin`, `kormaCurry`, `colombo`, `groundGinger`, `sweetSoy`, `maggi`, `coconutOil`, `oatMilk`, `bakingPowder` | Épices & sauces (lait d'avoine et levure : Placard) | R-11                                                     |
| 10 produits existants | milk, garlic, rice, lentils, flour, sugar, coffee, soy, oil, curry                                             | celui de la migration                               | passés placards, parfois renommés (R-11)                 |
| `cornTortillas`       | Tortillas de maïs                                                                                              | Placard                                             | stock du moment                                          |
| `mexicanSpices`       | Épices mexicaines                                                                                              | Épices & sauces                                     | stock du moment                                          |
| `redCurryPaste`       | Pâte de curry rouge                                                                                            | Frigo                                               | conservation 30 jours                                    |
| `cordonBleu`          | Cordons bleus                                                                                                  | Frigo                                               | conservation 7 jours                                     |
| `kombucha`            | Kombucha                                                                                                       | Frigo                                               | tapé par Thomas au souffle sur `dev`, complété en Convex |

Répartition des 84 produits, identique sur `dev` et `prod` :

| Endroit         | Nombre |
| --------------- | ------ |
| Frigo           | 26     |
| Placard         | 20     |
| Épices & sauces | 17     |
| Corbeille       | 7      |
| Ménage          | 14     |

Stock du moment de Thomas :
- hors frigo : tortillas, épices mexicaines ;
- au frigo : pâte de curry rouge, 4 œufs, 1 citron, 2 cordons bleus.

Thomas l'a entré lui-même au souffle sur `dev`, et tout a été reconnu. Ce stock n'est pas sur `prod`, il le saisira dans Cooked.

## Catalogue de l'app

Aucun changement de code ni commit : les produits vivent dans Convex (D-063).

## Fichier d'import

`/private/tmp/claude-501/-Users-thomas-Dev-perso-cooked/e2ba220d-4004-4129-aa6d-a628c55599dc/scratchpad/recettes.json`

Son contenu : 29 produits, chacun avec `place`, et 7 recettes. Le fichier est généré par `build-recettes.mjs` dans le même dossier. Ce script relit l'export de Convex `dev` (`npx convex data`), passe `penne` à `pasta` et corrige l'endroit de 12 produits.

Le fichier est temporaire (R-6). Convex est maintenant la seule copie qui compte. Le premier dossier temporaire a d'ailleurs déjà été vidé : il a fallu reconstruire le fichier depuis `dev`.

## Question remontée à l'orchestrateur, tranchée

Thomas : l'app n'a « aucun intérêt sans IA », c'est « une interface pour un agent IA ». Il a validé la correction du plan (commit f9dc8f4) :
- D-062 : Cooked est l'interface d'un agent ;
- D-063 : le catalogue devient une table Convex `products` ;
- D-064 : les ingrédients sont structurés ;
- D-065 : l'agent devient la Phase 3 ;
- D-066 : étape 5b de la Phase 2.

## Ce qui reste

- Ajouter les autres plats habituels de Thomas, quand il s'en souvient.
- Que Thomas vérifie sur Cooked que le deck se remplit avec ses 7 plats. La vérification a été faite dans Convex, pas encore sur le téléphone.
- Quiche : `meals` vaut 3, Thomas a dit « 2 ou 3 ». À ajuster s'il le souhaite.
