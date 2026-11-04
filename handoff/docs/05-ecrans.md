# 05 — Les écrans

Il y a trois écrans, reliés par les points de navigation et par le glissement vers le bas. Les captures sont dans `screens/` (@2x). Le comportement de référence est dans `maquettes/`.

```
            ┌──────────── points en haut à droite (toucher / tirer) ────────────┐
            ▼                                                                    ▼
   PLAT DU MOMENT  ── toucher le plat ──▶  CUISINE  ── fin ──▶  APRÈS LE REPAS
   (noyau, satellites,                     (étapes,                (réaction, raison,
    humeurs, frigo)  ◀── tirer ↓ ─────────  minuteurs)               bocal) ──▶ retour au plat
            ▲
            │ tirer ↓ / point « plat »
   FRIGO  ◀──── ← → ────▶  MAGASIN               MÉMOIRE (goûts)
```

## 1. Plat du moment (`CopiloteSoir.dc.html`)

![](../screens/01-plat-19h45-nuit.png)

- **Bandeau** : en haut à gauche l'heure (dans le prototype, elle se fait glisser pour simuler la journée) ; un chuchotement en Fraunces italique 21 px. Exemple au premier passage : « Touche le plat pour cuisiner. Maintiens-le pour une variante. »
- **Noyau** : goutte de 240 px environ, à la couleur du plat, avec le titre en Fraunces gras. Sous le noyau : l'accroche (« Change du curry de la semaine dernière. ») puis le détail en italique.
- **Gouttes du frigo** : jusqu'à trois gouttes accrochées sous le noyau, avec un filament gooey. Ce sont les ingrédients utilisés : orange si à finir, pâle si manquant.
- **Satellites** : deux autres plats, petits, en haut à gauche et à droite.
- **Humeurs** : trois gouttes en bas (Flemme totale, Plus léger, Patate douce).
- **Souffle** en bas ; **points** frigo et mémoire en haut à droite.
- Le contenu change selon le moment : voir les captures 02, 03 et 04.
- **Saisie au souffle** (capture 08) : un voile sombre, des phrases suggérées en italique, un champ sans bordure « Dis-moi… ».
- **Tirer un point** (capture 09) : le point du frigo suit le doigt et grossit.

## 2. Cuisine (même fichier, `?vue=cuisine`)

| Étape | Minuteur lancé |
|---|---|
| ![](../screens/05-cuisine-etape.png) | ![](../screens/06-cuisine-minuteur.png) |

- **Fond** : l'aura du plat envahit tout l'écran.
- **En haut** : « ÉTAPE 1/6 · PRÊT VERS 20:06 », titre du plat.
- **Centre** : **visuel animé du poste**, au trait. Il y en a huit types : casserole (eau qui bout), riz à couvert, rice cooker (vapeur, voyant), poêle (crépitements), four, planche, bol, assiette. À côté : la chaleur (« cuisson auto », « feu vif ») et les ingrédients de l'étape avec leurs quantités. Les animations se figent quand rien ne cuit.
- **« MAINTENANT · 19:45 »** puis l'étape en Fraunces 34 px.
- **Minuteur liquide** : anneau et chiffres de 64 px, avec la consigne « maintiens pour arrêter · glisse ↑ pour +1 min ».
- **« ensuite · 19:46 — … »** : l'étape suivante avec son heure recalculée.
- **Partition** (chef d'orchestre) : une ligne par poste (toi, rice cooker, poêle…), des barres pour chaque tâche, une tête de lecture, et « prêt 20:06 », recalculé en temps réel.
- Les messages montent **du bas**, pour ne jamais masquer l'étape.

## 3. Après le repas (`?vue=après`)

![](../screens/07-apres-repas.png)

« Alors, poulet miel-soja ? » L'assiette est au centre, avec trois gouttes à y glisser. Ensuite viennent la raison (si Bof), puis le bocal des restes, puis un résumé (« Noté : tu as adoré, 1 portion pour demain midi. ») et le retour au plat.

## 4. Frigo / magasin (`CopiloteFrigo.dc.html`)

| Frigo (soir) | Frigo (midi, lait) | Magasin | Panier en cours | Ajout au clavier |
|---|---|---|---|---|
| ![](../screens/10-frigo-19h45.png) | ![](../screens/11-frigo-12h30-lait.png) | ![](../screens/13-magasin.png) | ![](../screens/14-magasin-panier.png) | ![](../screens/15-magasin-ajout-clavier.png) |

- **Surtitre** : un indicateur de page (deux traits) suivi de « TON FRIGO » ou « AU MAGASIN ».
- **Bandeau du frigo** : « À finir vite : poulet demain et crème vendredi. Presque plus de soja. »
- **Bandeau du magasin** : « 15 à prendre, dans l'ordre des rayons. » ou « Tout est dans ton panier. Glisse vers ton frigo pour ranger. »
- **Frigo** : quatre tas (Crèmerie, Boucherie, Fruits & légumes, Placard), le nom et le compte flottant au-dessus. Le frais est en bulles pleines, avec l'orange pour ce qui est à finir sous 2 jours. Les réserves (placard, lait) sont en verre avec un niveau.
- **Magasin** : cinq tas dans l'ordre du parcours, dont **Maison & hygiène** (lessive, mouchoirs, sopalin). Les bulles sont en verre, de la couleur du produit, et se remplissent au toucher.
- Pas de cercle de rayon : la répulsion entre tas suffit à les séparer.
- **Glisser entre les pages** (capture 12) : la bande suit le doigt.
- **Tirer vers le bas** (capture 16) : la feuille descend et le plat apparaît en haut.

## 5. Mémoire (`FluideMemoireNuit` / `FluideMemoireLait`)

| Nuit | Lait |
|---|---|
| ![](../screens/17-memoire-nuit.png) | ![](../screens/18-memoire-lait.png) |

C'est un écosystème de bulles qui flottent :
- **en haut, le matériel** : rice cooker, four, poêle inox ;
- **au centre, les amours** (dorés), dont la taille dépend de leur poids ;
- **plus bas, les nuances** : bulles mi-crues, mi-cuites ;
- **tout en bas, les interdits** : noyaux sombres.

*Cet écran vient d'une version antérieure (V2). Il a été raccordé à la navigation, mais il n'a pas reçu le même soin que le frigo :*
- *unifier l'annulation par l'ombre en pointillés ;*
- *faire suivre la lumière horaire au fond, au lieu d'avoir deux fichiers de thème ;*
- *ajouter la saisie au clavier par le souffle.*
