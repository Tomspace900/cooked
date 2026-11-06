# Test TalkBack de l'écran-banc (Phase 1, étape 1)

Dette de la Phase 0 (D-025), test d'ouverture non bloquant (D-037).

## État : test sur le Pixel reporté

Le 2026-11-05, Thomas a choisi de ne pas activer TalkBack à l'ouverture de la phase. Le test sur le Pixel se fera avec les corrections de l'étape 10, sur la couche refaite aux étapes 2 et 6 (« vers toi », changer de rayon). Ce rapport ne contient donc que ce que la **lecture du code** montre ; aucun point n'est encore vérifié à l'oreille.

Build lue : celle installée sur le Pixel le 2026-11-05 à 10:05 (code de `62d4027`, inchangé depuis hors docs).

## Points du plan, d'après le code

| Point                                   | État d'après le code | Détail                                                                                                                                                                                                                                                                                   |
| --------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lire une bulle                          | Probablement OK      | `a11yLabel` donne nom, état, statut (urgence) ou niveau de réserve, rayon, en fr et en (`a11y.bubble.*`).                                                                                                                                                                                |
| Actions nommées au frigo                | Partiel              | « d'où je le sais » (toucher), « fini », « à racheter ». Manquent « vers toi » (D-026, même sens que « fini » au frigo, D-028) et « changer de rayon ».                                                                                                                                  |
| Actions nommées au magasin              | Partiel              | « dans le panier » / « ressortir du panier », « retirer de la liste », « pourquoi ». Manquent « acheté » (vers toi, D-029) et « changer de rayon ».                                                                                                                                      |
| Zones de 48 dp                          | Probablement OK      | `BubbleA11yLayer` : côté = max(48 dp, diamètre de la bulle). Les éléments « changer de page » et « revenir » font 48 × 48 dp, empilés en haut à gauche.                                                                                                                                  |
| Changer de page                         | Probablement OK      | Élément invisible « Aller au magasin » / « Aller au frigo » (`switchPage`).                                                                                                                                                                                                              |
| Revenir au plat                         | À vérifier           | Deux éléments disent « Revenir au plat » : le `Pressable` de la couche (fiable) et la graine du plat (`View` avec `onTouchEnd`, sans `onPress`). Le double-toucher de TalkBack envoie un clic, que `onTouchEnd` ne reçoit pas toujours : risque d'un élément muet, et annonce en double. |
| Annuler par l'ombre                     | **KO**               | `revive()` existe dans `useField` et la clé `a11y.ghost` dans les locales, mais l'écran-banc ne les expose pas : aucun élément TalkBack ne fait revenir une bulle enlevée.                                                                                                               |
| Entrer dans l'écran-banc depuis le plat | À vérifier           | Même motif que la graine du plat : `View` accessible avec `onTouchEnd` (`DishPlaceholder`), sans `onPress`.                                                                                                                                                                              |
| Annonces des événements                 | À vérifier           | Le bandeau change de texte (« fini », « dans le panier »…) mais rien n'appelle `AccessibilityInfo.announceForAccessibility` ni ne marque le bandeau `accessibilityLiveRegion` : TalkBack peut ne rien dire après une action.                                                             |

## À corriger (étape 10, ou dès l'étape qui touche le code)

1. Exposer l'ombre : élément « Annuler : faire revenir {short} » (`a11y.ghost`) tant que l'ombre vit, branché sur `revive()`. **Codé à l'étape 2**, à vérifier avec TalkBack.
2. Ajouter à `A11yAction` « vers toi » et « changer de rayon », avec leurs libellés fr et en. **Codé à l'étape 2** (`toYou`, `recat:<rayon>` : « fini » au frigo, « acheté, ranger au frigo » au magasin, « ranger en… » par rayon), à vérifier avec TalkBack.
3. Remplacer les `onTouchEnd` des éléments accessibles par un `onPress` (ou ajouter `onAccessibilityTap`), et ne garder qu'un seul « Revenir au plat ».
4. Faire dire le résultat d'une action : `accessibilityLiveRegion="polite"` sur le message du bandeau, ou une annonce explicite.
5. Dérouler ensuite le test sur le Pixel avec Thomas : lire une bulle, chaque action, 48 dp (`uiautomator dump`, 1 dp = 3 px sur le Pixel 11 Pro), changer de page, revenir, annuler.

## Fin de Phase 1 (2026-11-06)

Corrigé dans le code :

- l'ombre a son élément « Annuler : faire revenir… » (étape 2) ;
- actions nommées « vers toi » (« fini » au frigo, « acheté, ranger au frigo » au magasin) et « ranger en… » par rayon (étape 2) ;
- les points du plat et du frigo sont de vrais boutons (`onPress`), activables au double toucher ; plus de « Revenir au plat » en double (`dcfbc27`) ;
- le message du bandeau est une région annoncée (`accessibilityLiveRegion="polite"`, déjà présent dans `Band`) ;
- saisie au souffle : élément « Ajouter un produit à ta liste », gouttes nommées (étape 7).

Test sur le Pixel : TalkBack activé par Thomas, la couche des bulles se monte, mais `uiautomator` ne la montre pas. Thomas a essayé brièvement : on passe bien de bulle en bulle, dans l'ordre de l'écran, sans les noms des rayons ni regroupement par tas (souhaité, basse priorité). Après ajout d'un en-tête par tas : les en-têtes sont lus, l'ordre reste celui de l'écran ; abandonné par Thomas. Les actions nommées, l'ombre et les changements de page ne sont pas vérifiés à l'oreille. Voir le bilan de réalisation (dette 1).
