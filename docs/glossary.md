# Glossaire : produit ↔ code (D-010)

Le code est entièrement en anglais, valeurs d'énumérations comprises. Ce tableau relie les mots du produit (handoff, interface française) aux noms du code.

| Produit                                                                                          | Code                                                                                    |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| plat du moment                                                                                   | `dish`                                                                                  |
| frigo                                                                                            | `fridge` (page 0 du champ)                                                              |
| magasin                                                                                          | `store` (page 1 du champ)                                                               |
| mémoire (goûts)                                                                                  | `memory`                                                                                |
| l'agent (la grosse bulle du bas : écrire, parler, recevoir une bulle ; anciennement « souffle ») | `agent` (`AgentInput`, `inAgent`, `AGENT`, `field.agent`)                               |
| bandeau                                                                                          | `band`                                                                                  |
| chuchotement                                                                                     | `whisper`                                                                               |
| point de navigation                                                                              | `seed`                                                                                  |
| portail                                                                                          | `portal`                                                                                |
| tas                                                                                              | `pool`                                                                                  |
| bulle                                                                                            | `bubble`                                                                                |
| ombre en pointillés (annulation)                                                                 | `ghost`                                                                                 |
| lueur orange (à finir vite)                                                                      | `ember`                                                                                 |
| matière                                                                                          | `matter`                                                                                |
| champ de bulles                                                                                  | `field`                                                                                 |
| thème nuit / lait                                                                                | `night` / `milk`                                                                        |
| moments : nuit, matin, midi, fin de journée, soir                                                | `night`, `morning`, `midday`, `dusk`, `evening`                                         |
| rayons : fruits & légumes, crèmerie, boucherie, épicerie (placard), maison & hygiène             | `produce`, `dairy`, `meat`, `grocery`, `household`                                      |
| états : je l'ai, à prendre, dans le panier                                                       | `have`, `buy`, `taken`                                                                  |
| réserve (placard, lait)                                                                          | `isReserve`                                                                             |
| sources : courses, tu me l'as dit, photo, estimé, recette, habitude                              | `shopping`, `told`, `photo`, `estimated`, `recipe`, `habit`                             |
| jeter                                                                                            | `throw`                                                                                 |
| maintenir                                                                                        | `hold`                                                                                  |
| déposer (reclasser)                                                                              | `recat`                                                                                 |
| ranger les courses                                                                               | `stow`                                                                                  |
| racheter                                                                                         | `rebuy`                                                                                 |
| humeur                                                                                           | `mood`                                                                                  |
| chef d'orchestre                                                                                 | `conductor`                                                                             |
| vers toi (déposer ou lancer une bulle sur l'agent, D-026)                                        | `toYou` (événements `bought`, `emptied` ; action `recat:<rayon>` pour changer de rayon) |
| fini (au frigo)                                                                                  | `finish`                                                                                |
| acheté, rangé au frigo (au magasin)                                                              | `stow`                                                                                  |
| clé d'un produit du catalogue                                                                    | `catalogKey`                                                                            |
| produit du catalogue (table Convex, D-063)                                                       | `product` (table `products`)                                                            |
| agent IA (Phase 3), à qui l'on parle par l'agent du bas                                          | `agent` (côté Convex)                                                                   |
| pourquoi (« coché au magasin le 31/10 »)                                                         | `why`                                                                                   |
| gluant entre les bulles                                                                          | `goo` (`drawGoo`, `FIELD_GOO`)                                                          |
| recette                                                                                          | `recipe` (table Convex `recipes`)                                                       |
| endroit de la maison (Frigo, Placard, Épices & sauces, Corbeille, Ménage)                        | `place` (`fridge`, `cupboard`, `spices`, `basket`, `household`)                         |
| placard (produit toujours là)                                                                    | `staple`                                                                                |
| ingrédient structuré d'une recette (D-064)                                                       | `ingredient` (`catalogKey`, `quantity`, `unit`)                                         |
| repas ; nombre de repas d'une recette                                                            | `meal` ; `meals`                                                                        |
| deck des plats d'un moment                                                                       | `deck` (`rankDeck`)                                                                     |
| noyau (plat au centre)                                                                           | `core`                                                                                  |
| satellite                                                                                        | `satellite`                                                                             |
| goutte accrochée (ingrédient)                                                                    | `ingredientDrop`                                                                        |
| pousser un plat                                                                                  | `push` (plats poussés `pushed`)                                                         |
| variante                                                                                         | `variant` (`variantKey`)                                                                |
| raison du plat                                                                                   | `reason` (`dishReason`)                                                                 |
| humeurs : Flemme, Léger, Gourmand                                                                | `lazy`, `light`, `indulgent` (`moods`)                                                  |
| moments d'une recette                                                                            | `moments`                                                                               |
| langue d'une recette                                                                             | `locale`                                                                                |
| scrub de l'heure                                                                                 | `hourScrub`                                                                             |
| limite d'erreur                                                                                  | `ErrorBoundary`                                                                         |
