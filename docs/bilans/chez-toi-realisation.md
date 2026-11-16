# Bilan de la session « Chez toi » (D-069) et clé `pasta` (D-070)

Petite session avant la Phase 3, du 2026-11-15 au 2026-11-16. Commits : `68d1306` (fonctionnalité), `3a88865` (polices au sous-pixel), puis ce bilan.

## Ce qui est livré

- **Le souffle ajoute là où tu es (D-069).** Chez toi, taper un produit ou toucher une goutte crée l'item « je l'ai » : `state: "have"`, `source: "told"`, « Tu me l'as dit le 15/11 » / « You told me on 15/11 », échéance calculée comme au rangement (`expiresAfterStow`, D-031). Un produit déjà sur la liste passe chez toi et la quitte (même item, mis à jour) ; sa bulle quitte le magasin et naît du souffle. Le bandeau le dit : « Œufs → frigo. Je l'ai retiré de ta liste. » Au magasin, rien ne change. La logique est une fonction pure, `toldAtHome` (`src/features/fridge/logic/fieldItems.ts`).
- **« Chez toi » / « At home ».** La page est rangée par endroit : Frigo, Placard, Épices & sauces, Corbeille, Ménage & salle de bain (« Fridge », « Cupboard », « Spices & sauces », « Fruit bowl », « Cleaning & bathroom »). Le point du plat dit « chez toi » / « home ». Le magasin garde ses rayons (D-030).
- **Champ produit `place`** (`fridge`, `cupboard`, `spices`, `basket`, `household`) dans `products`, un seul par produit. Renseigné dans le catalogue de départ (66 produits). Un mot inconnu devient un produit d'épicerie rangé au placard. Le rayon d'un item ne décide plus de son tas chez toi : c'est l'endroit de son produit.
- **Les placards (`staple`)** sont de petites bulles serrées (rayon 19 au lieu de 28) avec leur niveau, leur nom en petit sur une ou deux lignes. Au magasin, ils gardent la taille d'un verre. Aucun nouveau geste.
- **Toucher une goutte vide le champ** (`BreathInput` devient contrôlable par l'écran). L'entrée au clavier le vidait déjà et garde la saisie ouverte.
- **Clé `pasta` (D-070)** : catalogue de départ (« Pâtes » / « Pasta », mots-clés penne, spaghetti, coquillettes, fusilli, tagliatelles, macaroni), recettes de démo, démo du frigo, tests. Migration `products:renameKey` (produit, items et recettes de tous les comptes, ingrédients et renvois des étapes), rejouable.
- **Accessibilité (D-059)** : les actions TalkBack des bulles sortent de `FridgeScreen` dans `src/features/fridge/fieldA11y.ts` (`bubbleA11yActions`, `FIELD_GESTURES`), testées en Jest : chaque geste de chaque page a son action, chaque libellé existe en fr et en. Les groupes TalkBack suivent les endroits chez toi. La dette n° 2 de la Phase 2 est soldée.
- **Polices des bulles au sous-pixel** : les petits noms agrandis par l'échelle de l'écran avaient des trous (« Pas ta », « 1to grab »).

Jest : 178 tests (165 en fin de Phase 2). Biome, tsc et `check:design-system` passent.

### Données

- **`dev`** : sauvegarde (`chez-toi-sauvegarde-dev-2026-11-15`, dossier des notes partagées), schéma et fonctions poussés, `products:renameKey penne → pasta` (produit renommé, 2 items, 4 recettes : roastTomatoPasta, stretchyMozzaPasta, chorizoCreamPasta, creamyCheesePasta), puis `products:seed` (0 ajouté, 84 endroits posés). L'orchestrateur a été prévenu ; la session recettes reclasse les produits par l'import.
- **`prod`** : sauvegardes (`chez-toi-sauvegarde-prod-2026-11-15` et `-2026-11-16-avant-migration`). Seul le produit `penne` du catalogue d'origine portait la clé : aucun item, aucune recette. Le build `preview` a déployé les fonctions et lancé `products:seed` : `pasta` ajouté, endroit posé sur les 67 produits. Thomas a ensuite supprimé `penne` lui-même (66 produits). Pour une manipulation aussi petite, donner la commande à Thomas suffit (sa demande).

### Sur le Pixel 11 Pro

- **Cooked** (`prod`) : build EAS `preview` 11123615 (commit `3a88865`), mis à jour sur place le 2026-11-16.
- **Cooked dev** (`dev`) : release locale pour la mesure de chauffe, puis build EAS `development` 7519a73b (commit `3a88865`), installé le 2026-11-16 (Thomas doit s'y reconnecter).

## Checklist manuelle

Sur le Pixel 11 Pro, Cooked dev (client de développement, Metro), gestes adb et captures (dossier `chez-toi-captures` des notes partagées).

- [x] La page s'appelle « At home » ; tas par endroit ; le frigo en grand tas ; le point du plat dit « home », la goutte des lentilles « cupboard ».
- [x] Placards en petites bulles chez toi (riz, pâtes, lentilles, gingembre), verre normal au magasin.
- [x] Goutte d'un produit déjà listé, touchée chez toi : la patate douce passe dans la corbeille, quitte la liste ; Convex : `have`, `told`, « You told me on 15/11 », échéance +6 j.
- [x] Mot inconnu chez toi (« kiwi ») : produit Convex au placard, item chez toi.
- [x] Entrée au clavier à l'écran (« gingembre ») : chez toi, dans Épices & sauces ; la saisie reste ouverte et vide.
- [x] Goutte touchée : le champ se vide (chez toi et au magasin).
- [x] Au magasin, rien ne change : « Lemons » → Fruits & légumes, sur la liste ; lancer de côté = retiré, ombre.
- [x] Après rechargement de l'app, les items ajoutés sont toujours là.
- [ ] TalkBack sur le téléphone : non vérifié (l'activer change un réglage du système) ; couvert par Jest.
- [x] Chauffe sur 10 min : +3,6 °C, 125 img/s sans image perdue (voir ci-dessous, et sa limite).
- [x] Builds EAS `development` et `preview` installés.
- [x] `prod` : endroits posés par le build, `penne` supprimé.

Données de test retirées : kiwi et gingembre (enlevés). Restent sur `dev` : le produit « kiwi » (pas de fonction pour supprimer un produit) ; la patate douce, qui était dans le panier « Pour sweet potato gratin », est maintenant chez toi.

## Mesure de chauffe

Pixel 11 Pro, release locale de Cooked dev, débranché, posé, 10 min de gestes continus sur « Chez toi » (`pnpm bench:heat`, `docs/bench/heat-2026-11-16_0943.md`), téléphone froid (écran éteint jusqu'au départ, puis déverrouillé).

| Écran                           | Température batterie  | État thermique | Couche Skia                             | Interface React Native      |
| ------------------------------- | --------------------- | -------------- | --------------------------------------- | --------------------------- |
| Référence D-040 (frigo, gluant) | 27,2 → 32,2 °C (+5,0) | 0 → 0          | 120 Hz, 0 perdue                        |                             |
| Plat (Phase 2)                  | 27,9 → 31,1 °C (+3,2) | 0 → 0          | 125 img/s, 0 perdue, p50/p95/p99 = 8 ms | 118 img/s, 0,53 % saccadées |
| Chez toi (cette session)        | 26,6 → 30,2 °C (+3,6) | 0 → 0          | 125 img/s, 0 perdue, p50/p95/p99 = 8 ms | 1,13 % saccadées            |

Sous la référence, à 120 Hz sans image perdue. **Limite** : la mesure tourne sur les données de Thomas sur `dev` (13 items vivants, 12 chez toi), pas sur la démo de 40 bulles de la référence ; vider `dev` pour rejouer la démo aurait effacé son stock. Le cas « beaucoup de placards » n'est vérifié qu'en Jest : 55 bulles (17 placards en épices, 11 au placard, 7 au frigo, le reste au magasin) se posent en 11 s.

Une première mesure a tourné téléphone verrouillé, écran éteint (0 image rendue) : rapport supprimé. `measure-heat.sh` réveille maintenant l'écran et refuse de démarrer si le téléphone est verrouillé.

## Écarts aux décisions

- **Chez toi, une bulle ne change plus de tas** : déposée sur un autre tas, elle rentre dans le sien (D-069 : un seul endroit par produit, pas de nouveau geste). Au magasin, déposer sur un autre tas change toujours le rayon. L'action TalkBack « ranger en… » n'existe plus chez toi.
- **Le non-alimentaire acheté se range chez toi**, dans Ménage & salle de bain, sans date, au lieu de disparaître (D-027). C'est la conséquence du tas « Ménage & salle de bain » demandé par D-069. `SHELF_LIFE_DAYS.household = 0` veut désormais dire « pas de date ».
- **Retaper chez toi un produit déjà chez toi** crée une deuxième bulle (un deuxième paquet). Rien n'a été décidé ; à revoir avec l'agent si ça gêne.
- **L'endroit des bulles est lu à l'ouverture de la page** : le champ n'est construit qu'une fois (exception d'architecture existante) ; un produit reclassé par l'agent ou l'import se voit à la réouverture.
- **Le bandeau d'un achat dit l'endroit** : « Oignons → corbeille. À finir mardi. », « Riz → placard. » (au lieu de « au frigo », faux pour la corbeille).

## Dette

1. **`place` est facultatif** dans le schéma : les produits d'avant D-069 et les copies en cache n'en ont pas ; l'app retombe sur l'endroit du rayon. À rendre obligatoire quand tous les déploiements en ont (après `products:seed` sur `prod`).
2. **Table de l'endroit par défaut en double** : `DEFAULT_PLACE` dans `convex/products.ts` et `src/features/fridge/logic/places.ts` (l'app ne lit pas Convex hors de `src/data`), comme les rayons.
3. **`shelfLifeDays` du produit** n'est toujours pas utilisé au rangement ni au souffle : l'échéance vient du rayon (D-031).
4. **Produit « kiwi » de test** sur `dev`.
   5. **Chauffe avec beaucoup de bulles** : non mesurée sur le téléphone (13 items sur `dev`) ; à refaire quand le stock de Thomas sera entré, ou sur un compte de démo.
5. **Un nom long déborde de sa bulle** (« Sweet potato ») : inchangé depuis la Phase 1.
6. Reprises de la Phase 2 : portail du frigo vers le plat, consignes de gestes apprises, scrub et date, haptique atténuée.

## Décisions techniques à consigner

- **`place`** : champ produit facultatif, complété par `products:seed` (endroit du catalogue de départ, sinon celui du rayon : frais → frigo, épicerie → placard, non-alimentaire → ménage) ; un mot inconnu → placard.
- **Tas** : chez toi un tas par endroit, au magasin un tas par rayon ; le frigo a un rayon maximal de 120 (au lieu de 92), la corbeille 58 et le ménage 60 (`POOL_LAYOUT.home`). Sans ça, les 12 bulles du frigo de la démo ne se posaient jamais (boucle d'images sans fin, chauffe).
- **`products:renameKey`** : migration générique d'une clé de produit, rejouable ; si la nouvelle clé existe déjà, elle garde ses champs, reçoit les mots-clés de l'ancienne, et l'ancien produit est retiré.
- **`toldAtHome`** : un produit listé tapé chez toi met à jour son item (pas de nouvel item), avec « tu me l'as dit le JJ/MM ».
