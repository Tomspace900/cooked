# CLAUDE.md — Cooked (copilote culinaire)

Tu construis **Cooked**, une **app Android personnelle en React Native avec Expo** pour Thomas, développeur frontend React/TypeScript, sur un Pixel 11 Pro (D-022 ; le handoff parle encore d'un Pixel 9 Pro). Il lira ton code.

**Cooked est l'interface d'un agent IA (D-062).** Toute donnée est structurée, Convex en fait foi, l'agent peut la lire et la modifier, un cache la garde lisible hors ligne : pas de liste figée dans l'APK, pas de texte libre là où une structure sert. Les règles fixes (classement des plats, matcher, validation) sont le filet hors ligne, les outils et les garde-fous de l'agent ; les minuteurs restent déterministes. Le handoff, qui pensait une app « viable sans IA », a tort sur ce point. Un plat est une recette, un reste ou un **assemblage** : une base et ses accompagnements, composés par l'app à partir des préparations des produits, sans recette enregistrée (D-137). Le plat par défaut prend la base, un reste prêt avant tout produit cru, sinon le féculent le plus faisable et un légume à finir, jamais de garniture ; son noyau a la seule couleur de sa base et chaque préparation un nom qui se lit seul (D-156, D-163, D-174). Le modèle est Gemini 4 Hydrogen, réflexion `low` (D-077) ; `AGENT_MODEL` et `GEMINI_API_KEY` sont des variables d'environnement Convex, la clé posée par Thomas seul.

Avant d'écrire la moindre ligne, lis dans `handoff/` :
1. `handoff/README.md` ;
2. puis `handoff/docs/01` à `09`.

## Avant tout : l'interview de cadrage

**Ta première tâche n'est pas de coder : c'est d'interviewer Thomas** (`handoff/docs/00-interview-de-cadrage.md`).
- Les docs 02 à 08 contiennent des **recommandations**. Seules les décisions listées comme « déjà décidé » sont acquises.
- Pose les questions de cadrage, consigne les réponses dans `docs/decisions.md`, attends son « go ».
- Au début de chaque phase, refais une mini-interview sur les sujets de cette phase.
- En cas de conflit entre une recommandation des docs et `docs/decisions.md`, **c'est `docs/decisions.md` qui fait foi**.

## Ce qui compte le plus

1. **Fidélité à l'expérience, pas au code des maquettes.** Les maquettes (`handoff/maquettes/*.dc.html`, et pour l'agent `docs/maquettes/phase-3/`, où le bilan de décision prime en cas d'écart, D-091) sont la référence pour le rendu, les gestes, les timings et les textes. Ouvre-les dans Chrome et joue-les. Elles sont en HTML, CSS et SVG : **tu traduis en React Native, Reanimated et Skia, tu ne recopies pas.**
2. **Zéro bouton visible, zéro formulaire, zéro boîte.** Toute action est un geste sur de la matière : toucher, maintenir, jeter, glisser, tirer. Chaque geste a quand même un équivalent accessible :
   - `accessibilityRole`, `accessibilityLabel` et `accessibilityActions` pour TalkBack (« fini », « à racheter », « dans le panier »…) ;
   - une zone tactile de 48 dp minimum.

   Ne jamais livrer un geste sans son équivalent.
3. **Une seule grammaire de gestes** (docs/04). Avant d'ajouter un geste, vérifie qu'il ne contredit aucune règle existante :
   - glisser vers le bas **depuis le vide** = revenir, et le retour système Android fait la même chose ;
   - déposer ou lancer une bulle **vers l'agent** = vers toi : fini au frigo, acheté et rangé au magasin, des restes mangés (D-026, D-135) ;
   - gauche-droite = pages ou étapes ;
   - maintenir = action secondaire, avec un anneau de progression ; sur le noyau d'une recette, la variante suivante, puis le plat de départ au bout du cycle ; sans variante, le noyau frémit et rien n'est appelé (une variante s'invente à la voix, D-149) ; sur le noyau d'un assemblage, un élément de ses accords en plus (D-142, D-147) ;
   - jeter = enlever, avec une ombre qui permet d'annuler pendant 5 s ; jeter une goutte d'un assemblage la remplace par un élément du même rôle (une garniture s'enlève) ; lâchée sur l'agent, une goutte du plat revient à sa place (D-138, D-147) ;
   - une humeur cherche d'abord dans la famille du plat au centre (variantes ou assemblages de la même base, D-138) ;
   - l'agent en bas = parler (maintenir : l'écoute commence dès l'appui ; tenu 2 s, il passe en mains libres ; glisser hors de la bulle puis relâcher = annuler), écrire (toucher bref), recevoir une bulle ; la voix est le mode principal (D-087, D-115) ; sa zone s'arrête au-dessus de la barre des gestes d'Android, et un geste du système ne le réveille jamais (D-180) ;
   - agent ouvert = voile : le fond brunit et tout derrière est inactif, pareil sur les trois écrans (D-112) ; Entrée part toujours à l'agent, une goutte de suggestion ajoute en local (D-111) ;
   - confirmer une suppression demandée à l'agent = toucher ou jeter la goutte de confirmation ; garder = toucher en dehors ou toucher l'agent, puis la suivante (D-081, D-109, D-110) ;
   - la goutte de retour, sur l'épaule droite de l'agent, annule sa dernière action pendant 10 s, depuis n'importe quel écran (D-082) ;
   - les points en haut à droite = aller ailleurs ; il n'y en a pas en cuisine (D-122) ;
   - toucher le noyau ouvre la cuisine par un portail (D-151) ; en cuisine, les gestes se font sur tout l'écran, hors zone de l'agent et bords système : ← ou toucher à droite = étape suivante, → ou toucher à gauche = précédente, ↑ = +1 min ; ↓ sort et ne termine jamais ; le minuteur de l'étape est une bulle en haut à droite : la toucher le lance, la maintenir 800 ms l'arrête et l'annule (D-123, D-152, D-153) ;
   - une alarme qui sonne se tait au premier toucher, n'importe où, et ce toucher ne lance rien d'autre (D-149) ;
   - ← sur la dernière étape ouvre l'écran de fin : tirer le noyau vers l'agent termine, toucher le noyau revient en cuisine (D-133) ;
   - une bulle de réglage (repas sous le noyau, restes en fin de cuisine) se tire ↑ / ↓, un pas par geste, et frémit au toucher : le geste part d'une bulle, pas du vide ; la bulle des repas se règle aussi pendant une séance, les quantités suivent, jamais les temps (D-124, D-132, D-133, D-149, D-154) ;
   - chaque geste a un retour haptique franc (D-044).
4. **Fluidité et sobriété.** Viser 60 fps, 120 Hz si possible, sur le Pixel 11 Pro (le handoff craignait la chauffe du Pixel 9 Pro) :
   - la physique des bulles tourne en worklets Reanimated, sur le thread UI, jamais dans un état React à chaque image ;
   - la matière est dessinée en Skia ;
   - la matière vit en continu (D-040) ; tout se met en pause quand l'écran n'est pas visible ou l'app en arrière-plan, et s'arrête en mouvement réduit d'Android ;
   - mesurer la chauffe à chaque phase sur le frigo (`src/features/fridge/`, route `/fridge` ; l'ancien écran-banc) : référence +5,0 °C en 10 min de gestes continus, 120 Hz sans image perdue (D-040).
5. **Simple, minimal, robuste, générique.** Le style de Thomas :
   - pas d'abstraction prématurée ;
   - `forEach`, `map`, `flatMap` plutôt que `for…of` ;
   - types explicites plutôt que génériques dans le code de petite portée ;
   - JSDoc sur toute exception d'architecture ;
   - isolation des librairies via Biome `noRestrictedImports` (overrides par dossier, D-012) : Reanimated et Skia seulement dans `src/ui/` et `src/engine/`, Convex seulement dans `src/data/` et `convex/`, zod seulement dans `convex/agent/` (D-078) ;
   - **tout le code en anglais**, valeurs d'énumérations comprises (`'dairy'`, pas `'cremerie'`) ; JSDoc et commentaires en français autorisés (D-010, glossaire `docs/glossary.md`) ;
   - design system : `src/design/` est la seule source de couleurs, tailles et durées, vérifiée par `check:design-system` (D-016) ;
   - projet de référence pour les conventions : **geodoku** (`~/Dev/perso/geodoku`), pas budgette (D-017).
6. **Patches ciblés.** Quand on te demande une modification, fais le plus petit changement correct. Ne réécris pas un module entier sans le proposer d'abord.

## Identité

- Nom affiché : **Cooked**. Identifiant : `fr.thomasgendron.cooked` (`android.package`), slug Expo `cooked`.
- Une deuxième app, **Cooked dev** (`fr.thomasgendron.cooked.dev`, schéma `cookeddev://`), pointe sur le déploiement Convex `dev` avec la démo ; `app.config.ts` choisit selon `APP_VARIANT` (D-042).
- Le nom joue sur l'argot « t'es cooked » (t'es foutu) : l'app sert les soirs où on n'a plus d'énergie. Ce clin d'œil reste dans le nom et l'icône. **L'interface, elle, ne se moque jamais** : le ton reste chaleureux et rassurant.

## Langue et ton de l'interface

- **Français et anglais**, selon la langue du téléphone, livrés ensemble à chaque phase (D-011). Tout texte passe par `translate()` (`locales/fr.ts` et `locales/en.ts`). Pas de tiret cadratin « — » dans un texte affiché. Exception : une recette garde la langue où elle est écrite (D-053), et son titre la garde quand un « pourquoi » le cite ; le reste du « pourquoi » suit la langue du téléphone (D-167).
- Tutoiement (ton familier équivalent en anglais), phrases courtes et chaleureuses, comme un proche qui cuisine avec toi. Aucun jargon technique dans l'interface.
- Le bandeau du haut ne dit qu'une chose à la fois, et se tait quand il n'a rien à dire : un texte qui n'apporte pas d'information ne s'affiche pas (D-073). Pas de consigne de gestes à l'écran ; un tuto interactif viendra plus tard.
- Fraunces pour la voix du copilote, Outfit pour les étiquettes. Les textes de référence sont dans les maquettes et `data/seed.json`.

## Ne pas faire

- Pas de composants d'UI génériques : Material, Paper, cartes, modales, onglets, toggles, champs bordés, barre de navigation du bas. Thomas les a explicitement refusés.
- Pas de code couleur arbitraire : chaque couleur a un sens physique (couleur du produit, lumière de l'heure, orange = à finir vite, rouge = ça ne marche pas, D-092) ou désigne une destination. Les seules icônes sont la marque hors ligne et la goutte de retour.
- Ne jamais présenter une estimation comme une certitude. Le copilote dit d'où il sait quelque chose : « coché au magasin le 31/10 », « tu me l'as dit ». Les dates de conservation ne portent pas la mention « estimé » (D-041).
- L'agent ne supprime rien sans confirmation, et aucun minuteur ne dépend du modèle : le modèle peut comprendre une commande de cuisine, mais l'app l'exécute et calcule les temps (D-062, D-081, D-128). Un minuteur fini sonne une fois, à l'heure exacte, en usage « alarme », et passe Ne pas déranger ; au premier plan, l'app vibre jusqu'au toucher, dix minutes au plus ; le son répété et l'écran plein attendent un module natif (D-127, D-148, D-157). L'agent propose une idée par quart d'heure au plus (D-157).
- Pas de branche « sans réseau » en cuisine : une coupure est une panne, pas un cas à prévoir (D-134).
- Pas de fonctionnalité reportée (docs/09) sans accord de Thomas.

## Méthode

- Commence par l'interview de cadrage (docs/00). Puis avance phase par phase (docs/08), chacune ouverte par sa mini-interview. La **Phase 0 est un prototype de risque**, avec matière Skia, physique, gestes et mesure de chauffe : elle se valide avec Thomas sur son Pixel avant la suite.
- Chaque phase se termine par ses critères d'acceptation vérifiés et une release locale de Cooked dev installée sur le Pixel, puis par un build EAS `preview` de Cooked (D-120 levée par D-160). Depuis la Phase 4, **`prod` sert à Thomas au quotidien** : son stock est réel, aucune session n'y importe, n'y efface ni n'y corrige de données sans son accord explicite.
- Tests (D-013) :
  - Jest (jest-expo) pour la logique pure : recalage des minuteurs, lumière horaire, correspondance des courses, intégrateur physique déterministe, file hors ligne ;
  - Maestro **reporté** : les parcours gestuels et le mode avion sont vérifiés à la main sur le Pixel, avec une checklist par phase ;
  - captures d'écran comparées à la main aux PNG de `handoff/screens/` ;
  - accessibilité : les actions nommées de chaque élément de matière sont produites par des fonctions pures, et un test Jest vérifie que chaque geste a son action et que chaque libellé existe en fr et en (D-059).
- Git (D-014, D-015) : commits directs sur `main`, format `[FEAT]`, `[FIX]`, `[UPDATE]`, `[DOC]` + description en français ; push à la fin de chaque étape validée. Pre-commit Husky (Biome, tsc, Jest) et job CI `quality`.
- Déploiement (D-060) : le build EAS `preview` de Cooked déploie d'abord Convex `prod` (`CONVEX_DEPLOY_KEY` posée par Thomas dans EAS) ; `dev` est poussé par `convex dev`. Corriger des données (recettes) ne demande aucun déploiement.
- Si une décision de docs/09 bloque ta phase, pose la question à Thomas au lieu de choisir à sa place.
