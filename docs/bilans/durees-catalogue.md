# Durées de conservation du catalogue (D-175)

Validée par Thomas le 2026-12-10 et écrite sur `dev` (`products:setShelfLives`, D-178) : 70 produits changés, 20 items redatés. Sur prod, à lancer par Thomas une fois Convex prod déployé.

Une durée par produit alimentaire. Chaque durée vaut pour un produit **fermé, rangé à son endroit**, et suit la date typique de l'emballage : réaliste, pas prudente.

- **« Aujourd'hui »** : la durée que l'app applique en ce moment. « (rayon) » veut dire que le produit n'a pas de durée à lui et prend la durée par défaut de son rayon, l'ancienne valeur de `SHELF_LIFE_DAYS`.
- **Les restes ne figurent pas dans la liste** : l'agent donne leur durée au moment de les créer (3 à 5 jours).
- **Le non-alimentaire n'a pas de date.**

Corrige directement dans le tableau, ou dis-moi les lignes à changer. Une fois la liste validée :
- elle s'écrit sur `dev` ;
- sur prod, c'est une commande que tu lances toi-même.

## Crèmerie

| Produit       | Clé            | Endroit | Aujourd’hui | Proposé   | Note                             |
| ------------- | -------------- | ------- | ----------- | --------- | -------------------------------- |
| Beurre        | `butter`       | frigo   | 7 (rayon)   | **60 j**  |                                  |
| Crème épaisse | `thickCream`   | frigo   | 7 (rayon)   | **21 j**  |                                  |
| Emmental râpé | `gratedCheese` | frigo   | 7 (rayon)   | **30 j**  |                                  |
| Lait          | `milk`         | frigo   | 7 (rayon)   | **10 j**  | lait frais ; si c’est du UHT, 90 |
| Lait d'avoine | `oatMilk`      | placard | 7 (rayon)   | **180 j** | brique fermée, au placard        |
| Mascarpone    | `mascarpone`   | frigo   | 7 (rayon)   | **21 j**  |                                  |
| Mozzarella    | `mozzarella`   | frigo   | 7 (rayon)   | **14 j**  |                                  |
| Parmesan      | `parmesan`     | frigo   | 7 (rayon)   | **60 j**  |                                  |
| Pâte brisée   | `pastry`       | frigo   | 7 (rayon)   | **21 j**  |                                  |
| Yaourts       | `yogurt`       | frigo   | 7 (rayon)   | **21 j**  |                                  |
| Œufs          | `eggs`         | frigo   | 7 (rayon)   | **28 j**  |                                  |

## Viande et poisson

| Produit          | Clé           | Endroit | Aujourd’hui | Proposé  | Note                              |
| ---------------- | ------------- | ------- | ----------- | -------- | --------------------------------- |
| Blancs de poulet | `chicken`     | frigo   | 3 (rayon)   | **5 j**  |                                   |
| Chorizo          | `chorizo`     | frigo   | 21          | **30 j** |                                   |
| Cordons bleus    | `cordonBleu`  | frigo   | 7           | **10 j** |                                   |
| Jambon           | `ham`         | frigo   | 3 (rayon)   | **10 j** |                                   |
| Lardons          | `bacon`       | frigo   | 3 (rayon)   | **14 j** |                                   |
| Poisson pané     | `fishFingers` | frigo   | 5           | **7 j**  | au frigo ; surgelé, ce serait 180 |
| Saucisses        | `sausages`    | frigo   | 3 (rayon)   | **7 j**  |                                   |
| Saumon           | `salmon`      | frigo   | 3 (rayon)   | **4 j**  | pavé frais ; si c’est du fumé, 14 |
| Steak haché      | `steak`       | frigo   | 3 (rayon)   | **4 j**  | steak haché frais                 |

## Fruits et légumes

| Produit         | Clé            | Endroit   | Aujourd’hui | Proposé   | Note                                          |
| --------------- | -------------- | --------- | ----------- | --------- | --------------------------------------------- |
| Ail             | `garlic`       | corbeille | 6 (rayon)   | **60 j**  |                                               |
| Bananes         | `bananas`      | corbeille | 6 (rayon)   | **6 j**   |                                               |
| Carottes        | `carrots`      | frigo     | 14          | **21 j**  |                                               |
| Champignons     | `mushrooms`    | frigo     | 6 (rayon)   | **6 j**   |                                               |
| Citrons         | `lemons`       | corbeille | 6 (rayon)   | **21 j**  |                                               |
| Courgettes      | `zucchini`     | frigo     | 6 (rayon)   | **10 j**  |                                               |
| Fraises         | `strawberries` | frigo     | 4           | **4 j**   |                                               |
| Haricots verts  | `greenBeans`   | placard   | 6 (rayon)   | **730 j** | au placard : en conserve ? frais, ce serait 7 |
| Mangues         | `mangoes`      | corbeille | 7           | **7 j**   |                                               |
| Oignons         | `onions`       | corbeille | 6 (rayon)   | **45 j**  |                                               |
| Patate douce    | `sweetPotato`  | corbeille | 6 (rayon)   | **21 j**  |                                               |
| Poireaux        | `leeks`        | frigo     | 6 (rayon)   | **14 j**  |                                               |
| Poires          | `pears`        | corbeille | 7           | **7 j**   |                                               |
| Pommes          | `apples`       | corbeille | 6 (rayon)   | **21 j**  |                                               |
| Pommes de terre | `potatoes`     | corbeille | 6 (rayon)   | **45 j**  |                                               |
| Tomates cerises | `tomatoes`     | corbeille | 6 (rayon)   | **7 j**   |                                               |

## Épicerie et épices

| Produit              | Clé              | Endroit | Aujourd’hui | Proposé   | Note                   |
| -------------------- | ---------------- | ------- | ----------- | --------- | ---------------------- |
| Arôme Maggi          | `maggi`          | épices  | 300 (rayon) | **730 j** |                        |
| Bicarbonate de soude | `bakingSoda`     | placard | 365         | **365 j** |                        |
| Biscuits cuillères   | `spongeFingers`  | placard | 180         | **180 j** |                        |
| Boudoirs             | `ladyfingers`    | placard | 300 (rayon) | **180 j** |                        |
| Bouillon             | `stock`          | épices  | 300 (rayon) | **365 j** |                        |
| Cacao amer           | `cocoa`          | placard | 300 (rayon) | **730 j** |                        |
| Café                 | `coffee`         | placard | 300 (rayon) | **365 j** |                        |
| Chocolat             | `chocolate`      | placard | 300 (rayon) | **365 j** |                        |
| Colombo              | `colombo`        | épices  | 300 (rayon) | **730 j** |                        |
| Cumin                | `cumin`          | épices  | 300 (rayon) | **730 j** |                        |
| Curry korma          | `kormaCurry`     | épices  | 300 (rayon) | **730 j** |                        |
| Curry madras         | `curry`          | épices  | 300 (rayon) | **730 j** |                        |
| Eau pétillante       | `sparklingWater` | placard | 300 (rayon) | **365 j** |                        |
| Farine               | `flour`          | placard | 300 (rayon) | **365 j** |                        |
| Fécule de maïs       | `cornstarch`     | placard | 300 (rayon) | **730 j** |                        |
| Garam masala         | `garamMasala`    | épices  | 365         | **730 j** |                        |
| Gingembre en poudre  | `groundGinger`   | épices  | 300 (rayon) | **730 j** |                        |
| Graines de pavot     | `poppySeeds`     | épices  | 365         | **365 j** |                        |
| Huile d'olive        | `oil`            | épices  | 300 (rayon) | **365 j** |                        |
| Huile de coco        | `coconutOil`     | épices  | 300 (rayon) | **365 j** |                        |
| Jus d’orange         | `orangeJuice`    | placard | 300 (rayon) | **180 j** | brique fermée          |
| Kombucha             | `kombucha`       | frigo   | 300 (rayon) | **90 j**  |                        |
| Lait de coco         | `coconutMilk`    | placard | 300 (rayon) | **365 j** | boîte                  |
| Laurier              | `bayLeaf`        | épices  | 300 (rayon) | **730 j** |                        |
| Lentilles corail     | `redLentils`     | placard | 300 (rayon) | **365 j** |                        |
| Lentilles vertes     | `lentils`        | placard | 300 (rayon) | **730 j** |                        |
| Levure chimique      | `bakingPowder`   | placard | 300 (rayon) | **365 j** |                        |
| Miel                 | `honey`          | placard | 300 (rayon) | **730 j** |                        |
| Muscade              | `nutmeg`         | épices  | 300 (rayon) | **730 j** |                        |
| Nouilles chinoises   | `noodles`        | placard | 300 (rayon) | **365 j** |                        |
| Pain de mie          | `sandwichBread`  | placard | 300 (rayon) | **10 j**  |                        |
| Paprika fumé         | `smokedPaprika`  | épices  | 300 (rayon) | **730 j** |                        |
| Poivre               | `pepper`         | épices  | 300 (rayon) | **730 j** |                        |
| Pâte de curry rouge  | `redCurryPaste`  | frigo   | 30          | **30 j**  | au frigo, donc ouverte |
| Pâtes                | `pasta`          | placard | 300 (rayon) | **730 j** |                        |
| Riz basmati          | `rice`           | placard | 300 (rayon) | **730 j** |                        |
| Sauce soja salée     | `soy`            | épices  | 300 (rayon) | **730 j** |                        |
| Sauce soja sucrée    | `sweetSoy`       | épices  | 300 (rayon) | **730 j** |                        |
| Sel                  | `salt`           | épices  | 300 (rayon) | **730 j** |                        |
| Spéculoos            | `speculoos`      | placard | 180         | **180 j** |                        |
| Sucre en poudre      | `sugar`          | placard | 300 (rayon) | **730 j** |                        |
| Thé matcha           | `matcha`         | placard | 365         | **365 j** |                        |
| Tortillas de maïs    | `cornTortillas`  | placard | 300 (rayon) | **45 j**  |                        |
| Épices mexicaines    | `mexicanSpices`  | épices  | 300 (rayon) | **730 j** |                        |
