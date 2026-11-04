# 01 — Vision et principes

**Cooked** : le copilote culinaire de Thomas. Le nom vient de l'argot « t'es cooked » (t'es foutu, plus d'énergie) : c'est l'app des soirs où l'on est cuit. Elle cuisine la décision à ta place.

## Le problème

Vers 19h45, Thomas rentre fatigué et doit décider quoi manger. Il doit se souvenir de ce qu'il y a dans le frigo et de ce qui va périmer, penser aux courses, puis suivre une recette en jonglant entre plusieurs cuissons. Toutes ces micro-décisions forment une **charge mentale culinaire**.

## La promesse

Le copilote décide **avec** lui, à sa place quand il le souhaite :
- **Le plat du moment.** Une à trois évidences proposées selon l'heure, ses goûts, son matériel et ce qui est à finir dans le frigo. Il accepte d'un toucher, écarte d'un geste, ou obtient une variante en maintenant le doigt.
- **La cuisine.** Une étape à la fois, un visuel animé au centre (eau qui bout, poêle qui grésille, rice cooker), des minuteurs liquides. Un **chef d'orchestre** recale toute la suite en temps réel quand il prend du retard.
- **Après le repas.** Trois gestes pour dire si c'était bien, et le copilote apprend.
- **Le frigo et le magasin.** Ce qu'il a est rangé par rayon, ce qui est à finir vite luit en orange, les réserves montrent leur niveau. Au magasin, la liste suit l'ordre des rayons, et prendre un produit remplit sa bulle.
- **La mémoire.** Ce que le copilote sait de lui est visible et corrigeable : plats aimés, nuances (« tomates cuites seulement »), interdits, matériel.
- **Le souffle.** Une seule entrée, en bas de chaque écran. On la touche pour écrire, on la maintient pour parler. Exemples : « j'aime pas le lapin », « lessive », « ok pour les carottes si bien cuites ».

## Les goûts réels de Thomas (données de démo et premier seed)

- **Interdits :** salade et crudités (concombre, carottes râpées, betteraves), moutarde, vinaigre, choux, endives.
- **Nuances :** tomates cuites seulement ; oignons fondus ou mixés, jamais crus ni en gros morceaux ; carottes fondantes ou rôties.
- **Valeurs sûres :** pâtes, mozzarella, riz-poulet (curry ou soja), curry coco, sucré-salé soja, sauce tomate cuite, quiche courgettes-champignons, nouilles sautées.
- **Matériel :** rice cooker, four, poêle inox. Pas d'Air Fryer.
- A presque toujours un bloc de parmesan entamé.

## Principes de design, non négociables

1. **Zéro bouton, zéro boîte.** Pas de barre d'outils, pas de cartes, pas de modales, pas d'onglets, pas de champ de saisie bordé. Les seuls éléments interactifs visibles sont de la matière : gouttes, bulles, points de lumière, le souffle.
2. **La couleur a un sens physique.**
   - La couleur d'un produit, c'est la sienne : tomate rouge, lessive bleu pâle.
   - Le fond suit la lumière réelle de la journée.
   - L'orange signale ce qui est à finir vite.
   - Chaque destination a sa couleur, partout : plat doré, frigo vert d'eau, mémoire selon le thème.
3. **Une même matière garde partout le même sens.**
   - Bulle pleine = je l'ai.
   - Bulle de verre vide = à acheter.
   - Liquide qui monte = je viens de le prendre.
   - Niveau d'une réserve = ce qu'il en reste.
   - Lueur orange = à finir.
   - Ombre en pointillés tournante = annulable.
4. **Une seule grammaire de gestes**, détaillée dans docs/04. Glisser vers le bas revient toujours en arrière.
5. **Le copilote dit d'où il sait.** Toute information déduite affiche sa source : ticket, estimation ou « tu me l'as dit ».
6. **Un seul message à la fois.** Le bandeau voilé en haut porte la voix du copilote. En cuisine, les messages montent du bas pour ne jamais masquer l'étape.
7. **L'aide s'efface.** Les consignes de gestes s'affichent en petit en bas, puis disparaissent après trois usages.
8. **Accessible malgré tout.** Chaque geste a son équivalent : bouton invisible, clavier, lecteur d'écran. Le mode « mouvement réduit » coupe les boucles décoratives.

## Ce que l'app n'est pas

- Un catalogue de recettes ou un réseau social.
- Une app de nutrition : on ne compte pas les calories, on ne fixe pas d'objectifs.
- Une app multi-utilisateurs, du moins pour l'instant (voir docs/09).
