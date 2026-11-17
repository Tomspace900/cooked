# Bilan de la session de décision — Phase 3 (l'agent IA)

Session du 2026-11-16 avec Thomas. Mini-interview de début de Phase 3 sur ce que D-076 laissait ouvert : forme des échanges sans boîte de chat, frontière entre « sûr » et « gros changement », intentions, pré-filtre et hors ligne, recettes, produit inconnu, voix, architecture, coût, livraison, dettes de la roadmap.
Rien n'est commité. Cette session n'a écrit que ce fichier et les cinq maquettes de `docs/maquettes/phase-3/`, faites par des sous-agents à la demande de Thomas puis jouées et tranchées par lui (D-091 à D-097). L'orchestrateur reporte les décisions dans `docs/decisions.md` et la roadmap, et commite le bilan avec les maquettes.

En cours d'interview, Thomas a apporté son propre comparatif des modèles (tarifs, audio natif, règles zod). Il a tranché le modèle **sans session d'évaluation** (D-077). Le brief d'évaluation demandé à cette session est donc remplacé par une vérification légère, décrite plus bas.

## Décisions

### D-077 — Modèle : Gemini 4 Hydrogen, sans banc (remplace l'évaluation de D-065 et D-076) (2026-11-16)

- Contexte : D-076 prévoyait une session d'évaluation de Claude Haiku 5.5, Claude Sonnet 5.5, Gemini 3.8 Flash et Gemini 4 Hydrogen. Le comparatif apporté par Thomas retient `gemini-4-hydrogen` avec `thinking_level: "low"`. C'est le seul des quatre qui comprend l'audio en natif : la voix et la compréhension tiennent en un seul appel. Claude n'accepte pas l'audio en entrée et demanderait un service de transcription à part. Chiffres du comparatif, à vérifier : 1,50 $ / 7,50 $ par million de jetons (entrée / sortie), audio à 25 jetons par seconde, environ 0,002 $ par commande vocale de 10 s, moins de 1 $ par mois à 15 demandes par jour. Le niveau de réflexion par défaut (`high`) est facturé au prix de la sortie.
- Options : Hydrogen par défaut avec un banc de vérification · Hydrogen tranché, sans banc · comparaison complète des 4 ; puis Gemini seul · Gemini et Claude pour le texte
- Décision (Thomas) : **Gemini 4 Hydrogen, tranché, sans banc ni session d'évaluation.** **Gemini seul** derrière `structured()` : pas d'adaptateur Claude tant qu'il ne sert à rien.
- Conséquences :
  - le nom du modèle est dans une variable d'environnement Convex (`AGENT_MODEL`) : changer de version Gemini ne demande ni APK ni déploiement ;
  - **Thomas** génère une clé **au niveau payant** (pas le niveau gratuit d'AI Studio) et la pose en `GEMINI_API_KEY` dans les variables d'environnement Convex de `dev`, puis de `prod` avant la livraison ; l'agent de code ne manipule jamais la clé (D-007) ;
  - `thinking_level: "low"` partout. Pour l'écriture de recettes, on ne le relève que si `validateRecipe` échoue souvent (voir les questions ouvertes) ;
  - au début de la réalisation, les tarifs et l'identifiant exact du modèle sont vérifiés sur ai.google.dev et reportés dans le calcul du coût (simple lecture, pas un banc) ;
  - la Phase 3 de la roadmap perd sa « session d'évaluation ».

### D-078 — Architecture : une action Convex, des sorties structurées, zod isolé dans `convex/agent/` (tranche la dette zod) (2026-11-16)

- Contexte : handoff/docs/07 §2 prévoyait des sorties structurées validées par zod ; geodoku s'en passe ; la dette « zod ou non » était ouverte.
- Options : zod dans `convex/agent/` · sans zod, JSON Schema écrit à la main · laisser les SDK des fournisseurs typer la sortie
- Décision (Thomas, avec son comparatif) : **zod (v4), isolé dans `convex/agent/`**. Un seul schéma par action : `z.toJSONSchema()` produit le schéma envoyé au modèle, et `safeParse()` valide la réponse, qui peut être incomplète malgré un statut 200 (troncature).
- Conséquences :
  - **le flux d'un appel** : action Convex `agent:ask`, puis `structured()`, puis `safeParse` de la liste d'actions, puis les règles métier des fonctions pures existantes (`validateRecipe`, `validateProduct`), puis l'exécution par des mutations internes, qui sont les outils de l'agent ;
  - **en cas d'échec** (zod ou règle métier) : **un seul nouvel essai**, avec le message d'erreur renvoyé au modèle, puis une réponse honnête dans le bandeau ;
  - **la réponse est une liste d'actions** : une phrase peut en porter plusieurs (« j'ai fini la crème et rachète du lait ») ;
  - **règles de schéma**, pour que Gemini accepte le schéma en mode strict :
    - `.nullable()` plutôt que `.optional()` : toutes les clés sont requises ;
    - `z.discriminatedUnion("type", …)` plutôt que `z.union()` ;
    - pas de `.min()`, `.max()` ni `.regex()` dans ce qui part au modèle ; ces contrôles restent dans les fonctions pures ;
  - Biome `noRestrictedImports` : `zod` interdit hors de `convex/agent/` (jamais dans l'app) ; l'app appelle l'agent par `src/data/` (D-012) ;
  - **le contexte envoyé à chaque appel** :
    - l'écran (plat, chez toi, magasin) et le plat au centre ;
    - les items vivants (état, clé, `clientId`) ;
    - les produits (clé, noms, rayon, endroit, placard) et les recettes (clé, titre) ;
    - la langue de l'app.
      La partie stable (consignes, schémas, produits) vient en tête, pour profiter du cache implicite de Gemini ;
  - les minuteurs restent déterministes (D-062) : aucun outil de l'agent ne touche à un minuteur.

### D-079 — Coût : compteur par appel, coupe-circuit à 10 € par mois (précise D-008) (2026-11-16)

- Options : 10 € par mois et 1 € par jour · 10 € par mois seulement · un plafond plus bas
- Décision (Thomas) : **un seul plafond, 10 € par mois**, comme D-008.
- Conséquences :
  - chaque appel est noté dans une table `agentCalls` : modèle, jetons (texte, audio, réflexion), coût en euros, latence, intention, réussite ou échec ;
  - avant chaque appel, l'action additionne le mois en cours. Au-delà de 10 €, l'agent IA se coupe : le bandeau le dit avec chaleur, sans jargon. Le pré-filtre local (D-084) et les gestes continuent de marcher. L'agent revient le mois suivant ;
  - la latence relevée dans `agentCalls` sert de mesure réelle, rapportée au bilan de réalisation ; il n'y a pas de seuil bloquant (D-077).

### D-080 — Forme des échanges : le bandeau répond, des gouttes pour répondre, un fil très court (2026-11-16)

- Contexte : D-073 interdit la boîte de chat et le texte sans information ; D-076 veut qu'une instruction comprise s'exécute puis que l'échange s'arrête, et que l'agent puisse enchaîner une question s'il en a une.
- Options (où répondre) : bandeau et gouttes · tout près de l'agent · matière seule ; (le fil) : tant que l'agent est ouvert · ouvert puis 2 min · un fil court gardé
- Décision (Thomas) :
  - **la réponse et la question de l'agent s'affichent dans le bandeau du haut**, une chose à la fois, comme les réponses aux gestes ; les effets se voient aussi sur la matière (la bulle part, arrive, change de tas) ;
  - **une question laisse l'agent ouvert**, avec des **gouttes de réponse** au-dessus de lui (« Frigo », « Placard ») ; répondre = toucher une goutte, ou écrire, ou parler ;
  - **le fil vit tant que l'agent est ouvert**, et **5 s après sa fermeture** : refermé par erreur puis rouvert dans les 5 s, on continue ; sinon, nouvel échange. Une instruction exécutée ferme le fil. Rien n'est gardé d'un échange à l'autre.
- Conséquences : le fil (dernières phrases et question en attente) vit sur le téléphone et repart avec l'appel suivant ; aucune table de conversation dans Convex. Chaque goutte de réponse a son action TalkBack (D-059) et un retour haptique (D-044).

### D-081 — Autonomie : seules les suppressions demandent confirmation (précise D-076) (2026-11-16)

- Options : recettes et suppressions demandent · seulement les suppressions · tout ce qui n'est pas un item
- Décision (Thomas) : **l'agent fait seul tout ce qui n'est pas une suppression** : items (fini, à racheter, acheté, j'en ai, retiré de la liste, courses finies, date corrigée), produits (complétés, corrigés), recettes (écrites, corrigées). **Il demande confirmation pour supprimer un produit ou une recette.** Un item fini ou retiré n'est pas une suppression.
- Geste de confirmation (Thomas, **revu après la maquette 02**, qui proposait l'inverse) :
  - le changement prend forme dans une **goutte de confirmation**, qui sort de l'agent et lui reste reliée par un fil de gluant (pour une recette, une petite bulle de plat) ; le bandeau dit ce qu'elle fera ;
  - **oui, supprimer** = **toucher la goutte ou la jeter** : le fil casse, la suppression se fait (« jeter = enlever » reste vrai) ;
  - **non, garder** = **toucher en dehors, ou toucher l'agent** ; fermer l'agent garde aussi. Lecture de l'agent, à corriger si besoin : ramener la goutte sur l'agent garde aussi ;
  - on peut aussi le **dire ou l'écrire** (« oui », « vas-y », « non »), compris par le pré-filtre local, sans appel au modèle.
- Conséquences :
  - « Normalement la suppression ne sera pas une étape courante » (Thomas) : le geste reste simple, sans maintien obligatoire ;
  - dans une phrase qui mêle une suppression et d'autres actions, les autres s'exécutent tout de suite et la suppression attend son geste ;
  - **plusieurs suppressions dans une phrase** se confirment **l'une après l'autre**, une goutte à la fois (Thomas). Détail, recommandation de l'agent à corriger si besoin : toucher l'agent garde celle-ci et passe à la suivante ; toucher en dehors ou fermer l'agent garde toutes celles qui restent ;
  - garde-fou : un produit utilisé par une recette ne se supprime pas, et l'agent le dit.

### D-082 — Annulation : une goutte de retour globale (2026-11-16)

- Contexte : l'ombre de 5 s (jeter) ne se voit que sur la bonne page. « Si depuis l'accueil je dis que j'ai fini le lait, on ne voit pas l'animation depuis mon placard, ni l'ombre » (Thomas).
- Options : toucher la réponse dans le bandeau · une goutte de retour · (écartés : maintenir l'agent, qui sert à parler ; secouer, qui fait déjà réagir la matière, D-024)
- Décision (Thomas) : **une annulation globale de la dernière action de l'agent**, quelle qu'elle soit : items ajoutés à une liste, produit consommé, recette modifiée, etc. Elle prend la forme d'une **petite goutte de retour (« ↺ ») au-dessus de l'agent, pendant 10 s** après chaque action. La toucher annule toute l'action, sur n'importe quelle page.
- Conséquences :
  - un **journal `agentActions`** dans Convex garde, par action, l'état d'avant de chaque document touché. Annuler le restaure, y compris un item déjà purgé, recréé avec son `clientId`, et un produit ou une recette supprimés ;
  - la goutte suit aussi les ajouts traités par le pré-filtre local, pour une seule manière d'annuler ce qui passe par l'agent ;
  - **dire ou écrire « annule »** (« laisse tomber », « undo ») marche aussi, tant que la goutte est là, compris par le pré-filtre local sans appel au modèle (Thomas, 2026-11-16) ;
  - le bandeau dit « Annulé. » ; la goutte a son action TalkBack et son haptique ;
  - durée de 10 s dans `src/design/` (D-016) ;
  - **une seule goutte de retour, celle de la maquette 01**, sur tous les écrans : bleue, **sur l'épaule droite de l'agent**, nulle part ailleurs ; quand son temps passe, elle **rétrécit vers son centre** (pas vers le bas) (Thomas, après les maquettes, D-091).

### D-083 — Intentions de la première version (précise D-076) (2026-11-16)

- Décision (Thomas) : en plus de celles de D-076, la première version comprend **retirer de la liste**, **courses finies**, **questions sur le stock** et **supprimer un produit ou une recette**.
- Liste retenue (types d'actions en anglais, D-010 ; noms exacts laissés à la réalisation) :

  | Phrase                                                                 | Action                          | Effet                                                                 |
  | ---------------------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------- |
  | « j'ai fini la crème »                                                 | `finished`                      | item fini ; une réserve repart vide vers la liste (D-028)             |
  | « il faut racheter des lentilles », « mets du lait »                   | `toBuy`                         | sur la liste, sans doublon                                            |
  | « j'ai acheté du jambon », « j'ai des œufs »                           | `have`                          | chez toi, retiré de la liste s'il y était (D-069)                     |
  | « pas besoin de lait finalement »                                      | `removeFromList`                | retiré de la liste                                                    |
  | « j'ai fini mes courses »                                              | `shoppingDone`                  | tout le panier acheté et rangé chez toi                               |
  | « le jambon est ouvert depuis hier », « les œufs tiennent 4 semaines » | `setExpiry`                     | date de l'item ; conservation du produit si la phrase vaut en général |
  | « le chorizo, c'est au frigo »                                         | `updateProduct`                 | endroit, rayon, conservation, couleur, noms, placard                  |
  | « ajoute la recette du tiramisu »                                      | `writeRecipe`                   | nouvelle recette (D-085)                                              |
  | « pour la quiche, 200 °C en bas du four »                              | `editRecipe`                    | recette corrigée (D-085)                                              |
  | « supprime le kiwi », « enlève la recette du steak »                   | `deleteProduct`, `deleteRecipe` | après confirmation (D-081)                                            |
  | « il me reste du riz ? », « qu'est-ce qui est à finir ? »              | `answer`                        | réponse dans le bandeau, rien ne change                               |
  | phrase ambiguë                                                         | `ask`                           | question dans le bandeau, gouttes de réponse (D-080)                  |

- Conséquences : les phrases reconnues sont celles que la dette de la roadmap attendait (D-027, D-031, D-065). Un item touché par l'agent garde la source `told` et le pourquoi « tu me l'as dit le 16/11 », dans la langue de l'app (D-033).
- Hors périmètre, plus tard (D-076) : propositions selon les goûts, mémoire des goûts, humeurs proposées par l'agent, variantes générées, twist au dernier moment.

### D-084 — Pré-filtre local et hors ligne (2026-11-16)

- Options : pré-filtre et file d'attente · pré-filtre et refus honnête · tout à l'agent
- Décision (Thomas) :
  - **en ligne**, Entrée sur un **produit connu seul** (« lait ») l'ajoute tout de suite là où tu es, sans appeler le modèle, comme aujourd'hui ;
  - le pré-filtre comprend aussi « oui », « vas-y », « non » quand une confirmation attend (D-081), et « annule » tant que la goutte de retour est là (D-082) ;
  - le reste part à l'agent ;
  - **hors ligne**, une phrase n'est pas traitée : le bandeau dit qu'il faut du réseau et le texte reste dans le champ. Un mot seul s'ajoute comme aujourd'hui, et un mot inconnu devient un produit à la synchronisation (D-063). **Pas de voix sans réseau** : maintenir l'agent hors ligne le dit, explicitement (« c'est rare ») ;
  - **les gouttes de suggestion restent locales**, en ligne comme hors ligne (le matcher sur le cache des produits).
- Conséquences : `prefilter` est une fonction pure (fr et en, Jest), dans `src/features/agent/logic/`. Un « produit seul » est un texte qui correspond entièrement au nom ou à un mot-clé d'un produit ; « poulet fermier » part à l'agent. Rien n'est mis en file pour l'agent.

### D-085 — Recettes par l'agent : la bulle de plat, le portail, le contexte de l'écran (précise D-052, D-064) (2026-11-16)

- Contexte : il n'y a pas de vue des étapes avant la cuisine (Phase 4). L'agent proposait une lecture provisoire des étapes ; Thomas la refuse : « on ne va pas faire un état intermédiaire juste en attendant la vue cuisine ».
- Décision (Thomas) :
  - **l'agent connaît l'écran** : en cuisine (Phase 4), « c'est plutôt 45 min de cuisson » vise la recette et l'étape en cours ; sur le plat, une correction vise le plat au centre ; ailleurs, la recette est nommée ;
  - **écrire une recette** depuis n'importe quelle page (« ajoute la recette du tiramisu ») : l'agent réfléchit, l'enregistre, puis **le portail ramène au plat avec la recette au centre**, comme d'habitude (noyau, gouttes des ingrédients). Le bandeau dit la durée et l'équipement nécessaire ;
  - **corriger une recette qui n'est pas en cours** : même chose, la bulle de plat de cette recette arrive au centre ;
  - **toucher la bulle, ou l'amener vers l'agent, lance la cuisine** de cette recette ; de là, on l'édite comme le reste. En Phase 3, le plat frémit encore (D-056) jusqu'à la vue cuisine de la Phase 4.
- Conséquences :
  - l'agent produit une recette complète au format D-064 (ingrédients structurés, `meals`, étapes, couleurs du noyau), validée par `validateRecipe` (un seul nouvel essai, D-078). Les produits qui manquent au catalogue sont créés dans la même action ;
  - une recette naît dans la langue de la demande (D-053) : demandée en français, elle est en français même sur le Pixel en anglais ;
  - durée et équipement sont **calculés des étapes**, par des fonctions pures (fin de la dernière étape ; ustensiles tirés de `visual`), en fr et en ;
  - écrire une recette se fait en deux appels : l'intention d'abord, rapide, qui donne le titre au bandeau (D-088), puis la recette ;
  - **à reporter dans la Phase 4** : le contexte « étape en cours », et la bulle de plat touchée ou amenée vers l'agent qui lance la cuisine (cohérent avec « tirer le noyau vers le bas », D-056).

### D-086 — Produit inconnu : complété tout de suite, dit en une phrase (précise D-063, D-031, D-041) (2026-11-16)

- Options : tout de suite avec une phrase au bandeau · tout de suite en silence · attendre l'agent avant d'afficher la bulle
- Décision (Thomas) : **la bulle naît aussitôt** (au placard, couleur par défaut, comme aujourd'hui). **L'agent complète le produit en tâche de fond** : noms fr et en, mots-clés, rayon, endroit, couleur, conservation, placard ou non. La bulle change alors de couleur et rejoint son tas, et son échéance est recalculée. **Le bandeau le dit en une phrase** : « Chorizo : au frigo, à finir vers le 10/12. »
- Conséquences :
  - toute création de produit, quel qu'en soit le chemin (pré-filtre, agent, synchronisation hors ligne), programme la complétion côté Convex. Hors ligne, elle se fait à la synchronisation ;
  - pas de mention « estimé » (D-041) ; le pourquoi de l'item reste « tu me l'as dit le 16/11 » ;
  - la clé est renommée en anglais (D-089).

### D-087 — La voix : maintenir pour parler, mains libres après 1 s, l'audio part au modèle (précise D-076 ; tranche les locales de D-011) (2026-11-16)

- Options (reconnaissance) : sur le téléphone, langue de l'app · sur le téléphone, toujours `fr-FR` · transcription côté serveur ; puis, avec le comparatif de Thomas, le schéma hybride ; (geste) : relâcher = envoyer · mains libres · les deux
- Décision (Thomas) :
  - **schéma hybride** : `expo-speech-recognition` affiche les mots partiels en direct (`interimResults`), en italique, là où s'écrit le texte. En même temps, il enregistre l'audio (`recordingOptions.persist`). À la fin, **l'audio brut part à l'action Convex** et Gemini le comprend en natif. **La transcription du téléphone ne sert jamais d'entrée au modèle**, seulement à l'affichage ;
  - locale de la reconnaissance : **`fr-FR` ou `en-US` selon la langue de Cooked** (réglable à part dans Android, D-045) ;
  - **le geste** :
    - toucher l'agent = écrire ;
    - maintenir = écouter (push-to-talk) : relâcher avant 1 s envoie ;
    - **tenu 1 s, il passe en mains libres** : on peut relâcher, il écoute jusqu'au silence ou jusqu'à ce qu'on touche la bulle, puis il envoie ;
  - **annuler** : doigt encore posé, le glisser hors de la bulle puis relâcher ; en mains libres, toucher en dehors de la bulle.
- Conséquences :
  - vérifier `supportsRecording()` ; supprimer le fichier audio local après l'envoi ;
  - échanges tour par tour, pas de Gemini Live (WebSocket) : les sorties restent structurées ;
  - pas de voix hors ligne (D-084) ;
  - module natif : nouveau build (D-090) ; permission micro demandée au premier maintien ;
  - les durées (1 s, silence de fin de parole) vivent dans `src/design/` ;
  - chaque état (écoute, mains libres, envoi, annulation) a son haptique (D-044). TalkBack a une action « parler » sur l'agent (D-059).

### D-088 — Pendant la réflexion : l'agent s'anime, le bandeau parle des longues tâches (2026-11-16)

- Options : l'agent s'anime sans texte · animation et bandeau
- Décision (Thomas) : **la bulle de l'agent change de souffle** (rythme plus rapide, matière qui tournoie) tant qu'il réfléchit, et ta phrase reste en italique au-dessus de lui. **Pour une longue tâche, le bandeau dit ce qu'il fait** (« J'écris le tiramisu. »). Un retour haptique marque l'arrivée de la réponse.
- Conséquences : le texte du bandeau vient du premier appel, celui de l'intention (D-085), jamais d'une phrase de remplissage (D-073). L'animation passe en Skia dans la toile de chaque écran (D-003), en pause hors écran et arrêtée en mouvement réduit (D-040).

### D-089 — Dettes soldées dans la Phase 3 (2026-11-16)

- Décision (Thomas) : les cinq dettes de la roadmap sont reprises dans la Phase 3, comme proposé :
  1. **chauffe de « Chez toi »** avec une quarantaine de bulles et le portail dans `drawField` (D-075), mesurée en tout début de phase ;
  2. **`place` obligatoire** dans le schéma (les 84 produits de `dev` et de `prod` en ont un), et `products:seed` n'a plus à le compléter ;
  3. **l'échéance d'un item vient du `shelfLifeDays` du produit** s'il existe, sinon du rayon (D-031), et l'agent le remplit ;
  4. **un produit né d'un mot inconnu** reçoit de l'agent ses noms fr et en, ses mots-clés, et une **clé anglaise** (`haricotsVerts` → `greenBeans`, par `products:renameKey`, D-071) ;
  5. **le kiwi de test** de `dev` est supprimé par la nouvelle intention (D-083).
- Conséquences : la dette « phrases du souffle » est soldée par D-083, celle des locales de la voix par D-087, celle de zod par D-078.

### D-090 — Livraison : release locale de Cooked dev, Cooked au 1er décembre (2026-11-16)

- Contexte : la voix ajoute un module natif ; les builds EAS gratuits sont épuisés jusqu'au 2026-12-01.
- Options : release locale de Cooked dev, puis `prod` au 1er décembre · release locale des deux · payer un build EAS
- Décision (Thomas) : **toute la phase se teste sur Cooked dev en release locale.** Cooked (`prod`) garde sa version actuelle jusqu'au 1er décembre. La phase se ferme avec le build EAS `preview`, qui déploie `prod` d'abord (D-060).
- Conséquences : d'ici le 1er décembre, l'usage réel de Thomas reste sans agent IA. Avant le build `preview`, Thomas pose `GEMINI_API_KEY` sur `prod`. Le schéma de `prod` (`place` obligatoire, nouvelles tables) n'y arrive qu'avec ce build. Repasser de la release locale au build EAS sur Cooked dev demande de désinstaller (D-042).

### D-091 — Les maquettes de la Phase 3 font référence, harmonisées (2026-11-16)

- Contexte : après les décisions D-077 à D-090, Thomas a demandé des maquettes de tout ce qui touche la phase avant de lancer la réalisation. Cinq maquettes jouables ont été faites en parallèle par des sous-agents, dans `docs/maquettes/phase-3/` :
  - `01-echanges-texte.html` ;
  - `02-confirmation-suppression.html` ;
  - `03-voix.html` ;
  - `04-recette.html` ;
  - `05-produit-inconnu.html`.

  Chacune a soulevé des questions de design ; Thomas les a jouées puis tranchées d'un bloc.
- Décision (Thomas) : les recommandations des maquettes sont validées (D-093 à D-097), sauf le geste de confirmation, revu (D-081). Ce qui diffère d'une maquette à l'autre est **harmonisé sur tous les écrans** :
  - **la goutte de retour** est celle de la maquette 01 (D-082) ;
  - **les animations de l'agent** sont celles où il ondule, vibre et devient lisse quand on parle, et celles de la réflexion. La maquette 03 fait référence pour tous ses états : repos, écoute, mains libres, réflexion, réponse, annulation, refus hors ligne.
- Conséquences :
  - en cas d'écart, ce bilan prime sur les maquettes ;
  - les maquettes de référence sont :
    - la 01 pour les échanges et la goutte de retour ;
    - la 03 pour l'agent ;
    - la 04 pour le portail et le plat ;
    - la 05 pour la complétion, dans sa variante B (D-097) ;
  - la 02 ne fait plus référence pour le geste. On y garde le fil de gluant qui relie la goutte de confirmation à l'agent ;
  - les maquettes ne sont pas commitées par cette session ; l'orchestrateur les commite avec ce bilan ;
  - **état de l'harmonisation, arrêtée par Thomas le 2026-11-18** (les sous-agents consommaient trop pour ce qu'ils apportaient) :

    | Maquette   | État                                                                                                                                                                                                            |
    | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | 01         | harmonisée et vérifiée au navigateur : goutte de retour qui rétrécit vers son centre, agent de la 03, erreurs en rouge (`#FF6B6B` nuit, `#C2362F` lait), marque hors ligne. C'est la référence de ces éléments. |
    | 02, 03, 05 | réécrites avec les blocs de la 01 ; la 02 avec le geste de D-081 revu et les suppressions en série, la 05 avec la variante B seule. Syntaxe JS vérifiée, **mais pas jouées au navigateur**.                     |
    | 04         | **pas harmonisée** : goutte de retour et agent d'avant, ni rouge ni marque hors ligne, portail encore réglable depuis l'agent, scénario des carottes à remplacer.                                               |

  - en cas d'écart, la réalisation suit ce bilan, puis la 01 pour la goutte de retour, le rouge et la marque hors ligne, et la 03 pour l'agent. Elle ne refait pas les maquettes.

### D-092 — Une erreur se voit : texte en rouge, marque hors ligne permanente (remplace en partie D-036) (2026-11-16)

- Contexte : dans les maquettes, le refus hors ligne et le coupe-circuit s'affichent comme une réponse normale. Thomas : il faut « faire la différence entre une erreur et une réponse normale » ; « on n'est pas censé être hors ligne ! ».
- Décision (Thomas) :
  - **le texte d'une erreur se distingue d'une réponse normale par sa couleur** (« rouge ou orange ») ;
  - **une marque hors ligne permanente** (un wifi barré) reste visible tant qu'il n'y a pas de réseau.
- Conséquences (recommandation de l'agent, à corriger si besoin) :
  - **rouge plutôt qu'orange**, parce que l'orange veut déjà dire « à finir vite » (`CLAUDE.md` : chaque couleur a un sens). Le rouge prend le sens « ça ne marche pas », dans un jeton de `src/design/` lisible dans les deux thèmes ;
  - sont des erreurs :
    - une phrase refusée hors ligne ;
    - la voix sans réseau ;
    - le coupe-circuit ;
    - l'échec après le nouvel essai ;
    - une erreur serveur (limite d'erreur de la Phase 2).

    « Je n'ai pas compris » et une question restent des réponses normales ;
  - la marque hors ligne vit dans le bandeau, à côté du surtitre, sur les trois écrans, et disparaît au retour du réseau. C'est, avec la goutte de retour, la seule icône du téléphone ;
  - D-036 disait que le bandeau ne parle du réseau que si une synchronisation échoue. Hors ligne, la marque le montre désormais en permanence ; une synchronisation qui échoue se dit toujours au bandeau.

### D-093 — Échanges en texte : détails tranchés sur la maquette 01 (précise D-080, D-084, D-088) (2026-11-16)

- Décision (Thomas, recommandations des maquettes validées) :
  - **le clavier se baisse** quand une phrase part au modèle, pour qu'on voie la réflexion et l'effet. Il reste levé pour un mot seul traité en local, pour enchaîner ;
  - **après une action exécutée par le modèle**, l'agent se ferme ; après un mot seul local, la saisie reste ouverte, comme aujourd'hui ;
  - **une question attend une réponse** : le pré-filtre reconnaît d'abord, en local, une des réponses proposées (« liquide »), avant d'y voir un produit (étend D-084) ;
  - **mot inconnu ou phrase** :
    - un seul mot inconnu devient un produit (D-086), sauf une petite liste de mots-outils (« merci », « ok », « oui ») ;
    - à partir de deux mots, le texte part au modèle (« poulet fermier ») ;
    - filet : si la complétion juge que ce n'est pas un produit, la bulle s'efface sans confirmation, et le bandeau le dit ;
  - **un mot ambigu seul** (« crème », qui désigne deux produits) part au modèle, qui pose la question ; le pré-filtre ne devine pas ;
  - **pendant les 5 s de grâce**, la question reste au bandeau, atténuée ;
  - **une phrase refusée** (hors ligne, coupe-circuit) **ou non comprise** revient dans le champ. Pour une phrase non comprise, le fil reste ouvert ; après un échec d'écriture de recette, toucher l'agent dans les secondes qui suivent rend la phrase ;
  - **le texte grisé du champ vide** devient « Dis-moi… » (« Tell me… ») au lieu de « lessive, œufs, kleenex… » : le champ ne sert plus seulement aux produits ;
  - **pas de signe hors ligne sur l'agent lui-même** : la marque du bandeau suffit (D-092) ;
  - **pas d'interruption de la réflexion** en v1 : la goutte de retour rattrape une erreur ;
  - **le bandeau de réflexion** (D-088) dépend du type d'action, pas d'une durée : il parle pour écrire une recette ; il se tait pour une correction, faute de titre à dire.

### D-094 — Confirmation : détails tranchés sur la maquette 02 (précise D-081) (2026-11-16)

- Décision (Thomas, recommandations validées, adaptées au geste revu) :
  - **toucher l'agent** pendant que la question attend garde (D-081 revu) ;
  - **garder est définitif** : rouvrir l'agent sous 5 s reprend le fil, jamais la question de suppression ;
  - **après un non**, le bandeau se tait si le produit ou la recette est visible à l'écran ; sinon, il le dit (« Je garde la recette… ») ;
  - **maintenir la goutte** dit ce qu'elle fera (« Le kiwi ne sert dans aucune recette. ») sans rien supprimer ; elle est inerte 450 ms après sa naissance ;
  - **une nouvelle phrase** pendant l'attente vaut non, puis la phrase part à l'agent ;
  - **phrase mixte** : avant la réponse, la goutte de retour annule la partie déjà faite et retire la question ; après le oui, une seule annulation défait toute la phrase ;
  - **un « oui » sans réseau** à une question posée en ligne : le bandeau dit qu'il faut du réseau (en rouge, D-092) et la goutte attend. Il n'y a pas de file hors ligne pour les produits et les recettes (D-005).

### D-095 — La voix : détails tranchés sur la maquette 03 (précise D-087) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **relâcher en mains libres** alors qu'on se tait depuis 0,55 s envoie tout de suite ;
  - le **silence de fin de parole** (1,3 s, à régler sur le Pixel) ne compte qu'une fois le doigt levé ;
  - **la seconde** se compte depuis l'appui ; glisser hors de la bulle la met en pause ;
  - **la frontière d'annulation** reste à la taille de l'agent au début de l'écoute, plus 44 px, à régler sur le Pixel : en mains libres, l'agent gonfle et recouvrirait sinon le doigt encore posé ;
  - **annuler** : le bandeau se tait. En mains libres, toucher dehors n'agit pas sur la bulle touchée ;
  - **rien d'entendu** : rien ne part, aucun appel ;
  - **la transcription du téléphone** n'entre jamais dans le modèle, mais **le pré-filtre la lit** (« oui », « annule ») ;
  - **les 10 s de la goutte de retour** se figent pendant l'écoute, la saisie et la réflexion ;
  - **hors ligne**, le refus tombe quand le maintien est reconnu (380 ms), pour qu'un toucher reste « écrire ». Texte : « Pas de réseau : je ne peux pas t'écouter. », en rouge (D-092). « C'est rare » était le commentaire de Thomas, pas un texte à afficher ;
  - **maintenir l'agent pendant qu'on tape** ferme le clavier et lance l'écoute ; le texte tapé revient si l'écoute est annulée ;
  - **la table des vibrations de l'agent**, dans `src/design/` (D-044) :

    | Moment               | Retour                     |
    | -------------------- | -------------------------- |
    | écoute               | tic franc                  |
    | mains libres         | double tic                 |
    | sortie de la bulle   | tic sourd                  |
    | retour dans la bulle | tic léger                  |
    | annulation           | trois tics qui s'éteignent |
    | envoi                | tic sec                    |
    | réponse              | double tic doux            |
    | hors ligne           | buzz d'arrêt               |

### D-096 — Recettes : détails tranchés sur la maquette 04 (précise D-085) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **le portail qui apporte un résultat part du point de navigation** (D-075), pas de l'agent : un seul portail ;
  - **la durée** sépare le travail d'une longue attente dès qu'une étape attend plus d'une heure : « 30 min, puis 4 h au frais » ;
  - **l'équipement** ne dit que ce qui ne va pas de soi (four, cocotte, batteur) ; `mixer` s'ajoute à la liste `visual` ;
  - **« 4 parts » plutôt que « 4 repas »** quand la recette n'est pas un plat (un dessert). La recette porte donc l'information plat ou non, dans un champ ajouté au plus simple et rempli par l'agent ; les 7 recettes de Thomas sont des plats ;
  - **un ingrédient ajouté qui n'est pas principal** apparaît en goutte au moins pendant les 10 s de la goutte de retour ;
  - **une recette non nommée hors du plat, avec un seul candidat** (« mets 200 °C » quand seule la quiche va au four) : l'agent devine, le dit dans sa réponse, et la goutte de retour rattrape une erreur ;
  - **sur le plat, la phrase en réflexion** se place au-dessus des humeurs.
- Conséquence : les lentilles-saucisses de Thomas ont déjà des carottes, en ingrédient secondaire (`docs/bilans/recettes.md`). Le scénario « ajoute des carottes » est à remplacer par un ingrédient absent, à choisir dans Convex avant de dérouler la checklist.

### D-097 — Produit inconnu : détails tranchés sur la maquette 05 (précise D-086, D-089) (2026-11-16)

- Décision (Thomas, recommandations validées) :
  - **ajout et complétion forment une seule action** : la goutte de retour retire l'item et le produit créé. Pour une complétion faite à la synchronisation, pas de goutte : on corrige par une phrase ;
  - **variante B** (modifie D-086, qui faisait naître la bulle au placard) :
    - la bulle attend au-dessus du champ, au plus 3 s, pendant la complétion, puis rejoint directement son tas ;
    - elle va au placard si la complétion tarde ou si l'on est hors ligne ;
    - pendant la complétion, un reflet tourne dans la bulle elle-même ; l'agent ne s'anime que pour une phrase qu'il traite ;
  - **pas de date tant que le produit n'est pas complété** (précise D-089). Avec la durée de l'épicerie (300 j), un tofu serait dit « en stock » ; toucher sa bulle dit seulement d'où l'agent le sait ;
  - **l'écriture des dates, partout** (bandeau et bulles) : le jour de la semaine sous une semaine (« à finir samedi »), sinon « vers le 10/12 ». Elle remplace « dans 24 j » et « en stock » (Thomas, 2026-11-17) ;
  - **une phrase avec un produit inconnu** (« j'ai acheté des haricots verts ») : l'action `have` porte directement le produit complété, en un seul appel ;
  - **corriger l'endroit d'un produit** peut aussi changer sa conservation : l'échéance de l'item est recalculée depuis sa date d'ajout, et le bandeau ne dit la date que si elle change. Une date que Thomas a dite lui-même (`setExpiry`) garde la priorité ;
  - **une complétion qui arrive sur une autre page** : le bandeau parle quand même ;
  - **les réponses du bandeau** sont en Fraunces droit, comme dans l'app ; seuls le texte tapé et la phrase en cours sont en italique.

## Plan de réalisation de la Phase 3

Chaque étape se termine par son critère vérifié, un commit sur `main` et un push (D-014). Textes fr et en livrés à chaque étape (D-011), sans tiret cadratin ; chaque texte porte une information (D-073). Chaque geste est livré avec son action nommée, sa zone de 48 dp et son retour haptique franc (D-044, D-059). Les vérifications sur le Pixel se font sur Cooked dev en release locale (D-090).

**Avant l'étape 1, Thomas** génère une clé Gemini au niveau payant et la pose en `GEMINI_API_KEY` sur `dev` (`pnpm dlx convex env set GEMINI_API_KEY …`).

### Étape 0 — Chauffe et données (dettes, D-089)

- Mesure de chauffe de 10 min sur « Chez toi » avec une quarantaine de bulles (démo de `dev`) et des allers-retours par le portail.
- `place` obligatoire dans `productFields`, et `products:seed` simplifié. `expiresAt` calculé depuis `shelfLifeDays` du produit s'il existe, sinon depuis le rayon, au rangement et à l'ajout chez toi.
- **Critères** :
  - Jest : échéance avec et sans `shelfLifeDays` ;
  - `tsc`, Biome et `check:design-system` verts ;
  - relevé de chauffe dans `docs/bench/`, comparé à la référence (+5,0 °C, 120 Hz sans image perdue, D-040). S'il la dépasse, en parler à Thomas avant d'avancer.

### Étape 1 — Socle de l'agent dans Convex (D-077 à D-079)

- `convex/agent/` :
  - `structured()` pour Gemini seul (`AGENT_MODEL`, `thinking_level: "low"`, texte ou audio en entrée) ;
  - schémas zod des actions, avec les règles de compatibilité de D-078 ;
  - consignes du modèle et contexte de l'écran ;
  - action `agent:ask`, qui rend la liste d'actions sans rien exécuter à cette étape ;
  - table `agentCalls` et coupe-circuit à 10 € par mois.
- Tarifs et identifiant du modèle vérifiés sur ai.google.dev, notés en JSDoc à côté du calcul du coût.
- Biome : `zod` interdit hors de `convex/agent/`.
- **Critères** :
  - Jest, fonctions pures :
    - coût d'un appel (jetons texte, audio, réflexion) ;
    - coupe-circuit (sous le plafond, au plafond, nouveau mois) ;
    - validation d'exemples de réponses, bonnes, tronquées ou hors schéma ;
    - nouvel essai unique, avec un fournisseur simulé ;
  - sur `dev` (`convex run`) : une dizaine de phrases de Thomas (fr et en) rendent les actions attendues, et `agentCalls` les compte. C'est un essai de fonctionnement, pas un banc (D-077).

### Étape 2 — Les outils : exécution, confirmation, journal et annulation (D-081 à D-083)

- Mutations internes pour chaque action de D-083 :
  - garde-fous : `validateProduct` ; pas de doublon sur la liste ; un produit utilisé par une recette ne se supprime pas ;
  - plusieurs actions par phrase ;
  - réponses `answer` et `ask`.
- Les suppressions sont mises en attente de confirmation, l'une après l'autre s'il y en a plusieurs ; le reste s'exécute (D-081).
- Table `agentActions` (l'état d'avant de chaque document) et mutation d'annulation.
- Le kiwi de test de `dev` est supprimé par l'agent, avec confirmation (D-089).
- **Critères** :
  - Jest, fonctions pures :
    - ce qui demande confirmation (suppressions seules, même mêlées à d'autres actions, et plusieurs suppressions l'une après l'autre) ;
    - correspondance d'une action vers les écritures d'items, y compris réserve finie et courses finies ;
    - annulation qui restaure l'état d'avant (item purgé recréé avec son `clientId`, produit ou recette supprimés) ;
  - sur `dev` : « j'ai fini la crème et rachète du lait » modifie deux items, et l'annulation les remet.

### Étape 3 — L'agent en texte, sur les trois écrans (D-080 à D-084, D-088)

- L'agent ouvre la saisie aussi sur le plat (fin de l'écart de D-068).
- `src/features/agent/logic/` (fonctions pures) :
  - `prefilter` : produit connu seul ; un seul mot inconnu hors des mots-outils ; « oui », « vas-y », « non » ; « annule » ; réponse à une question en attente (D-093) ;
  - le fil : ouvert, puis 5 s de grâce.
- Réponse et question dans le bandeau ; gouttes de réponse ; goutte de confirmation reliée par un fil de gluant (D-081 revu, D-094) ; goutte de retour de la maquette 01 (D-082).
- États de l'agent harmonisés sur les trois écrans d'après la maquette 03 (D-091) : réflexion, et bandeau pour l'écriture d'une recette (D-093).
- Erreurs en rouge et marque hors ligne permanente dans le bandeau (D-092).
- Clavier baissé quand une phrase part au modèle ; texte grisé « Dis-moi… » (D-093).
- Hors ligne, une phrase est refusée honnêtement et son texte reste. Les effets sur la matière (bulle qui part, arrive, change de tas) passent par les événements du champ existants.
- **Critères** :
  - Jest :
    - `prefilter` en fr et en (produit seul, phrase, oui et non seulement quand une confirmation attend, « annule » seulement pendant la goutte de retour) ;
    - fil (fermé puis rouvert à 4 s ou à 6 s) ;
    - messages du bandeau en fr et en ;
    - actions TalkBack des gouttes de réponse, de confirmation et de retour, et de l'agent (D-059) ;
    - ce qui est une erreur (rouge) et ce qui est une réponse normale (D-092) ;
  - sur le Pixel :
    - les phrases de la checklist ;
    - « lait » hors ligne s'ajoute ;
    - une phrase hors ligne est refusée en rouge, et la marque hors ligne est là tant qu'il n'y a pas de réseau.

### Étape 4 — Produit inconnu (D-086, D-089)

- Toute création de produit programme sa complétion (`completeProduct`, action interne) : noms, mots-clés, rayon, endroit, couleur, conservation, placard, clé anglaise (`products:renameKey`).
- Côté app, variante B de la maquette 05 (D-097) :
  - la bulle attend au-dessus du champ, avec un reflet qui tourne, au plus 3 s ;
  - elle rejoint ensuite son tas avec sa couleur et sa date, et le bandeau dit la phrase ;
  - si la complétion tarde ou si l'on est hors ligne, elle va au placard, sans date ; la complétion se fait alors à la synchronisation.
- Un mot qui n'est pas un produit s'efface sans confirmation. `have` porte le produit complété en un seul appel. Corriger l'endroit d'un produit recalcule l'échéance, sauf une date dite par Thomas.
- Écriture des dates, au bandeau et sur les bulles : jour de la semaine sous une semaine, sinon « vers le jj/mm » (D-097).
- **Critères** :
  - Jest :
    - recalcul de l'échéance après complétion ou correction d'endroit (une date dite par Thomas gagne) ;
    - pas de date avant la complétion ;
    - écriture des dates ;
    - phrase du bandeau en fr et en ;
  - sur le Pixel :
    - « chorizo » tapé chez toi attend au-dessus du champ puis rejoint le frigo, avec sa couleur et sa date, en moins de 3 s ;
    - « merci » ne laisse pas de bulle ;
    - en mode avion, un mot inconnu va au placard sans date, puis il est complété au retour du réseau ;
    - sa clé est anglaise dans le tableau de bord.

### Étape 5 — Recettes (D-085)

- `writeRecipe` en deux appels (l'intention et le titre, puis la recette au format D-064) ; produits manquants créés ; `validateRecipe` en garde-fou avec un seul nouvel essai.
- `editRecipe` vise le plat au centre sur le plat, sinon la recette nommée.
- `deleteRecipe` avec confirmation.
- Le portail ramène au plat avec la recette au centre.
- Durée et équipement calculés des étapes (fonctions pures), dits au bandeau (D-096) :
  - le travail est séparé d'une attente de plus d'une heure ;
  - seul l'équipement qui ne va pas de soi est dit ; `mixer` s'ajoute à `visual` ;
  - « parts » plutôt que « repas » pour une recette qui n'est pas un plat (nouveau champ).
- Le portail part du point de navigation. Un ingrédient secondaire ajouté se montre en goutte pendant 10 s. Une recette non nommée avec un seul candidat est devinée et dite.
- **Critères** :
  - Jest : `recipeDuration` (avec une longue attente) et `recipeEquipment` (fr et en) ; repas ou parts ; correspondance d'une réponse invalide vers le nouvel essai ;
  - sur le Pixel :
    - « ajoute la recette du tiramisu » depuis chez toi : le bandeau dit qu'il l'écrit, puis portail vers le plat, tiramisu au centre avec ses gouttes, durée et équipement au bandeau ;
    - « mets la quiche à 200 °C » corrige la quiche ; « mets 200 °C » depuis chez toi devine la quiche si c'est la seule recette au four ;
    - la goutte de retour annule la correction.

### Étape 6 — La voix (D-087)

- `expo-speech-recognition` et son plugin de configuration ; permission micro.
- Maintenir = écouter, avec les mots partiels en italique ; relâcher avant 1 s envoie ; tenu 1 s, mains libres jusqu'au silence ou au toucher de la bulle.
- Annuler : glisser hors de la bulle et relâcher, ou toucher en dehors en mains libres.
- L'audio enregistré part à `agent:ask` (en base64 dans l'argument, ou par le stockage Convex : au plus simple), puis le fichier local est supprimé.
- Locale `fr-FR` ou `en-US` selon l'app ; hors ligne, le refus tombe dès que le maintien est reconnu, en rouge (D-092, D-095).
- Détails de la maquette 03 (D-095) :
  - relâcher en mains libres après 0,55 s de silence envoie ;
  - le silence ne compte que doigt levé ;
  - frontière d'annulation figée ;
  - rien d'entendu, rien ne part ;
  - le pré-filtre lit la transcription ;
  - les 10 s de la goutte de retour se figent pendant l'écoute ;
  - table des vibrations dans `src/design/`.
- **Critères** :
  - Jest : machine d'états du geste (toucher, maintien court, passage en mains libres à 1 s, relâcher en silence, annulation par glissé, annulation par toucher dehors, rien d'entendu) ;
  - sur le Pixel, release locale :
    - « j'ai fini la crème » dit en français (Cooked dev en français, puis en anglais) ;
    - une phrase longue en mains libres ;
    - les deux annulations ;
    - mode avion refusé.

### Étape 7 — Fin de phase

- Chauffe de 10 min sur « Chez toi » avec l'agent qui réfléchit à plusieurs reprises : non-régression par rapport à l'étape 0.
- Checklist ci-dessous entièrement cochée sur le Pixel ; release locale de Cooked dev installée.
- Bilan `docs/bilans/phase-3-realisation.md`, avec la latence et le coût relevés dans `agentCalls`.
- **Le 1er décembre ou après** : Thomas pose `GEMINI_API_KEY` sur `prod`, puis le build EAS `preview` déploie `prod` et installe Cooked. La phase est close à ce build.

## Brief de la session d'évaluation

**Abandonnée** par Thomas (D-077) : Gemini 4 Hydrogen est retenu d'après son comparatif, sans banc. Ce qui en reste est intégré à l'étape 1 de la réalisation :
- les tarifs et l'identifiant du modèle sont vérifiés sur la documentation de Google ;
- une dizaine de phrases réelles de Thomas servent d'essai de fonctionnement sur `dev` ;
- la latence et le coût réels sont relevés dans `agentCalls` et rapportés au bilan de réalisation.

Si l'usage révèle un problème de précision, de latence ou de coût, `AGENT_MODEL` permet d'essayer une autre version de Gemini sans rien reconstruire. Un banc serait alors à proposer à Thomas.

## Checklist manuelle de fin de phase (D-013)

À dérouler sur le Pixel 11 Pro, Cooked dev en release locale (D-090), l'app en français puis en anglais (D-045).

**Instructions par écrit**
- [ ] « j'ai fini la crème » depuis le plat : la crème est finie (visible chez toi), le bandeau répond, la goutte de retour apparaît 10 s.
- [ ] « il faut racheter des lentilles », « pas besoin de lait finalement » : la liste change, sans doublon.
- [ ] « j'ai acheté du jambon » au magasin : le jambon passe chez toi et quitte la liste.
- [ ] « j'ai fini mes courses » : tout le panier est rangé chez toi.
- [ ] « j'ai fini la crème et rachète du lait » : deux actions, une seule annulation les défait.
- [ ] « le jambon est ouvert depuis hier » : sa date change ; « les œufs tiennent 4 semaines » : la conservation du produit change.
- [ ] « il me reste du riz ? » : réponse au bandeau, rien ne change.
- [ ] Une phrase ambiguë : question au bandeau, gouttes de réponse ; toucher une goutte exécute ; fermer puis rouvrir l'agent sous 5 s reprend la question, après 6 s non.
- [ ] Toucher la goutte de retour annule depuis une autre page que celle de l'item ; dire ou écrire « annule » aussi, tant que la goutte est là.
- [ ] La goutte de retour est bleue, sur l'épaule droite de l'agent, sur les trois écrans ; elle rétrécit vers son centre.
- [ ] Pendant la réflexion, l'agent s'anime comme dans la maquette 03, sur les trois écrans ; pour une recette, le bandeau dit ce qu'il fait.

**Confirmation**
- [ ] « supprime le kiwi » : goutte de confirmation reliée à l'agent par un fil.
  - Toucher en dehors, toucher l'agent ou fermer l'agent : rien n'est supprimé.
  - La toucher, la jeter (le fil casse) ou dire « oui » : supprimé.
  - La maintenir : elle dit ce qu'elle fera, sans rien supprimer.
- [ ] « supprime le kiwi et la recette du steak » : deux confirmations, l'une après l'autre.
- [ ] Supprimer un produit utilisé par une recette : refusé, l'agent le dit.

**Produit inconnu**
- [ ] « chorizo » chez toi : la bulle attend au-dessus du champ, puis rejoint le frigo avec sa couleur, et le bandeau dit l'endroit et la date.
- [ ] « merci » tapé seul ne laisse pas de bulle ; « j'ai acheté des haricots verts » arrive complété en un seul temps.
- [ ] En mode avion, un mot inconnu va au placard sans date, puis il est complété au retour du réseau.

**Recettes**
- [ ] « ajoute la recette du tiramisu » depuis chez toi : portail vers le plat, recette au centre, durée et équipement au bandeau ; demandée en français, elle est en français.
- [ ] Sur le plat, « mets 200 °C » corrige le plat au centre ; ailleurs, une recette nommée est corrigée et arrive au centre du plat.
- [ ] Toucher le plat ou l'amener vers l'agent : il frémit (cuisine en Phase 4).

**Voix**
- [ ] Maintenir : mots partiels en italique ; relâcher avant 1 s envoie.
- [ ] Tenir 1 s : mains libres, arrêt au silence ou au toucher de la bulle.
- [ ] Glisser hors de la bulle et relâcher annule ; en mains libres, toucher dehors annule.
- [ ] Mode avion : maintenir l'agent dit qu'il faut du réseau.

**Hors ligne et coût**
- [ ] Mode avion : la marque hors ligne est là sur les trois écrans ; les gouttes de suggestion marchent ; « lait » s'ajoute ; une phrase est refusée en rouge et reste dans le champ.
- [ ] Coupe-circuit (plafond abaissé sur `dev` pour l'essai, puis remis) : le bandeau le dit en rouge, les gestes et le pré-filtre marchent.
- [ ] `agentCalls` montre coût et latence de chaque appel.

**Accessibilité (D-059)**
- [ ] Test Jest des actions vert pour l'agent (écrire, parler), les gouttes de réponse, de confirmation et de retour.

**Sobriété et non-régression**
- [ ] Chauffe sur 10 min ≤ référence D-040, 120 Hz sans image perdue ; l'animation de réflexion en pause en arrière-plan, arrêtée en mouvement réduit.
- [ ] Gestes du plat, de chez toi et du magasin (checklists des phases 1 et 2, « Chez toi ») sans régression ; un mot seul s'ajoute toujours là où tu es.
- [ ] Après le 1er décembre : le build `preview` a déployé `prod` avant de compiler (D-060) ; Cooked a l'agent.

## Questions encore ouvertes

- **Réflexion plus poussée pour les recettes** si `validateRecipe` échoue souvent en `low` : à décider sur les relevés de `agentCalls`.
- **Réglages sur le Pixel** : durée de silence de fin de parole (1,3 s) et frontière d'annulation de la voix (D-095).
- **Rouge des erreurs et place de la marque hors ligne** (D-092) : la recommandation de l'agent (rouge, à côté du surtitre) est à confirmer par Thomas.
- **Plusieurs suppressions** : le détail « toucher l'agent passe à la suivante, toucher dehors garde le reste » (D-081) est une recommandation de l'agent, à confirmer.
- **Retaper un produit déjà chez toi** crée une deuxième bulle (D-071) : l'agent pourrait demander ; non tranché.
- **Ordre des rayons appris** : toujours non tranché, ne pas construire sans accord.
- Plus tard, hors périmètre (D-076) : propositions selon les goûts, mémoire des goûts, humeurs proposées par l'agent, variantes générées, twist au dernier moment, variété par `lastCookedAt`.

## Ce que l'orchestrateur doit mettre à jour

- `docs/decisions.md` : D-077 à D-097. À noter :
  - D-077 remplace la session d'évaluation de D-065 et D-076 ;
  - D-078 tranche la dette zod ;
  - D-087 tranche les locales de la voix (D-011 disait « à confirmer en Phase 5 ») et précise handoff/docs/07 §4 (audio au modèle, pas la transcription) ;
  - D-082 ajoute une annulation globale à côté de l'ombre de 5 s ;
  - D-081 a été revu après les maquettes (geste de confirmation inversé par rapport à la première réponse de Thomas) ;
  - D-092 remplace en partie D-036 ; D-097 modifie D-086 (variante B).
- `docs/roadmap.md` :
  - Phase 3 décidée (D-077 à D-097), sans session d'évaluation, avec ses maquettes (`docs/maquettes/phase-3/`) ; clôture au build `preview` du 1er décembre ou après ;
  - dettes soldées : `place` facultatif, `shelfLifeDays` inutilisé, produits nés d'un mot inconnu, kiwi de test, zod, locales de la voix, phrases du souffle ; la chauffe de Chez toi est mesurée à l'étape 0 ;
  - Phase 4 : le contexte « étape en cours » de l'agent, et la bulle de plat touchée ou amenée vers l'agent qui lance la cuisine (D-085) ;
  - questions ouvertes ci-dessus ;
  - synthèse : ligne « Agent » (Gemini 4 Hydrogen, zod dans `convex/agent/`, coût, confirmation des suppressions, goutte de retour).
- `CLAUDE.md` :
  - §3 « Une seule grammaire de gestes » :
    - l'agent en bas : toucher = écrire ; maintenir = parler, mains libres après 1 s tenu ; glisser hors de la bulle = annuler ;
    - confirmer une suppression = toucher la goutte ou la jeter (le fil casse) ; garder = toucher en dehors ou toucher l'agent ;
    - la goutte de retour annule la dernière action de l'agent pendant 10 s ;
  - §5 : `zod` seulement dans `convex/agent/` (Biome) ;
  - « Ne pas faire » › couleurs : le rouge a désormais un sens, « ça ne marche pas » (erreur, hors ligne, D-092) ; la marque hors ligne et la goutte de retour sont les seules icônes ;
  - les maquettes de la Phase 3 (`docs/maquettes/phase-3/`) s'ajoutent aux références de rendu, ce bilan primant en cas d'écart (D-091) ;
  - « Ne pas faire » : l'agent ne supprime rien sans confirmation ; aucun minuteur ne dépend du modèle (déjà dans D-062) ;
  - un mot sur le modèle : Gemini 4 Hydrogen, réflexion `low`, `AGENT_MODEL` et `GEMINI_API_KEY` posées par Thomas dans Convex.
- `docs/glossary.md` :
  - pré-filtre `prefilter` ; fil de l'échange `thread` ;
  - goutte de réponse `answerDrop` ; goutte de confirmation `confirmDrop` ; goutte de retour `undoDrop` ;
  - journal des actions `agentActions` ; appels et coût `agentCalls` ; coupe-circuit `budgetCutoff` ;
  - complétion d'un produit `completeProduct` ; parler `holdToTalk` ; mains libres `handsFree` ;
  - marque hors ligne `offlineMark` ; erreur au bandeau (texte rouge) ; mots-outils du pré-filtre `stopWords` ; batteur `mixer` (`visual`) ; plat ou non (champ de recette, nom à la réalisation) ;
  - actions de l'agent : `finished`, `toBuy`, `have`, `removeFromList`, `shoppingDone`, `setExpiry`, `updateProduct`, `writeRecipe`, `editRecipe`, `deleteProduct`, `deleteRecipe`, `answer`, `ask`.
- handoff/docs restent tels quels ; c'est `docs/decisions.md` qui fait foi.
