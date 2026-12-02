/**
 * Jetons de design et constantes d'interaction de Cooked.
 * Valeurs reprises telles quelles de handoff/tokens/tokens.ts ; seuls les noms sont traduits en anglais (D-010).
 * C'est la seule source de couleurs, tailles et durées de l'app (D-016, vérifié par `pnpm check:design-system`).
 */

export type Rgb = readonly [number, number, number];
export type ThemeName = "night" | "milk";

export const hex = (value: string): Rgb => {
  const n = Number.parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Images-clés de la lumière de la journée. `light` = 1 → thème lait (milk), 0 → thème nuit (night). */
export const DAYLIGHT: ReadonlyArray<{
  hour: number;
  top: Rgb;
  bottom: Rgb;
  ambient: Rgb;
  light: number;
}> = [
  {
    hour: 6.5,
    top: hex("#070A12"),
    bottom: hex("#101830"),
    ambient: hex("#6F8DF0"),
    light: 0,
  },
  {
    hour: 8,
    top: hex("#E9E4EA"),
    bottom: hex("#F2D9C6"),
    ambient: hex("#E58E62"),
    light: 1,
  },
  {
    hour: 11,
    top: hex("#F5F0E7"),
    bottom: hex("#EBDCC3"),
    ambient: hex("#E39A2E"),
    light: 1,
  },
  {
    hour: 17,
    top: hex("#F3ECE0"),
    bottom: hex("#E8D2B4"),
    ambient: hex("#E0893A"),
    light: 1,
  },
  {
    hour: 18.6,
    top: hex("#1C1311"),
    bottom: hex("#2E1B12"),
    ambient: hex("#FF8A3D"),
    light: 0,
  },
  {
    hour: 21.5,
    top: hex("#120D0F"),
    bottom: hex("#231510"),
    ambient: hex("#FF7A3A"),
    light: 0,
  },
  {
    hour: 23,
    top: hex("#070A12"),
    bottom: hex("#0E1424"),
    ambient: hex("#6F8DF0"),
    light: 0,
  },
];

/** Limites des moments de la journée, en heures décimales (handoff/docs/03 §1). */
export const MOMENT_BOUNDS = {
  morning: 6.5,
  midday: 10,
  dusk: 17,
  evening: 18.6,
  night: 23,
} as const;

/** Seuil de `light` au-dessus duquel le thème est lait. */
export const MILK_THRESHOLD = 0.5;

type ThemeColors = {
  ink: string;
  sub: string;
  textShadow: { color: string; radius: number; offsetY: number };
  band: string;
  /** Dégradé radial de l'agent : couleurs et positions, centre à (50 %, 26 %). */
  agent: { colors: readonly string[]; positions: readonly number[] };
  agentInk: string;
  /**
   * Le voile quand l'agent est ouvert (D-093), plus dense que celui des gestes : seuls l'agent et la phrase
   * restent clairs. `halo` : la lumière douce derrière la phrase en réflexion, pour la lire sur n'importe quel fond.
   */
  agentVeil: string;
  halo: string;
  /** Le rouge « ça ne marche pas » (D-092) : le texte d'une erreur au bandeau et la marque hors ligne. */
  error: string;
  /** Gouttes de suggestion de l'agent : encre sombre sur un produit clair ; `listed` : déjà sur la liste. */
  drop: { ink: string; listed: string };
  accent: string;
  urgent: string;
  ripple: string;
  scrim: string;
  holdInk: string;
  /** Aura dérivante du frigo et du magasin (handoff/maquettes/CopiloteFrigo). */
  aura: string;
  auraStore: string;
};

/** Couleurs par thème (miroir de tokens.css). Les ombres CSS sont traduites en paramètres Skia/RN. */
export const THEMES: Record<ThemeName, ThemeColors> = {
  night: {
    ink: "#F3EDF6",
    sub: "#C2BBD6",
    textShadow: { color: "rgba(4,5,15,0.85)", radius: 14, offsetY: 1 },
    band: "rgba(14,11,22,0.84)",
    agent: {
      colors: ["#E4FCFF", "#86E6FF", "#5B6CFF", "#3A1F8F"],
      positions: [0, 0.24, 0.56, 0.88],
    },
    agentInk: "#0A0D2E",
    agentVeil: "rgba(5,6,14,0.8)",
    halo: "rgba(5,6,14,0.9)",
    error: "#FF6B6B",
    drop: {
      ink: "#2A1A0C",
      listed: "rgba(255,255,255,0.18)",
    },
    accent: "#FFB27A",
    urgent: "#FFB27A",
    ripple: "rgba(160,230,255,0.6)",
    scrim: "rgba(5,6,14,0.6)",
    holdInk: "#F3EDF6",
    aura: "#4A3A6A",
    auraStore: "#3A4A66",
  },
  milk: {
    ink: "#2E1F16",
    sub: "#62503F",
    textShadow: { color: "rgba(243,236,226,0.95)", radius: 12, offsetY: 1 },
    band: "rgba(247,241,233,0.88)",
    agent: {
      colors: ["#FFFFFF", "#FFE9DA", "#F7BA9E", "#E28A74"],
      positions: [0, 0.3, 0.66, 0.94],
    },
    agentInk: "#3A2014",
    agentVeil: "rgba(243,236,226,0.9)",
    halo: "rgba(250,246,240,0.97)",
    error: "#C2362F",
    drop: {
      ink: "#2A1A0C",
      listed: "rgba(255,255,255,0.18)",
    },
    accent: "#A0441E",
    urgent: "#B4471A",
    ripple: "rgba(214,120,92,0.5)",
    scrim: "rgba(243,236,226,0.7)",
    holdInk: "#2E1F16",
    aura: "#F2D6BE",
    auraStore: "#DCE4EE",
  },
};

/** Une couleur par destination : c'est la couleur du point de navigation ET du portail. */
export const DESTINATIONS = {
  dish: { color: "#FFB547", glow: "rgba(255,181,71,0.6)" },
  fridge: {
    night: { color: "#7FE6CF", glow: "rgba(127,230,207,0.55)" },
    milk: { color: "#2E9C86", glow: "rgba(46,156,134,0.4)" },
  },
  memory: {
    night: { color: "#C4F6FF", glow: "rgba(127,227,255,0.65)" },
    milk: { color: "#F29A76", glow: "rgba(242,154,118,0.6)" },
  },
} as const;

/** Couleurs physiques communes à toute la matière. */
export const MATTER = {
  /** Lueur orange « à finir vite » (halo ember). */
  ember: "#FF7A2E",
  /** Encre foncée sur une bulle pleine ou en thème lait (handoff/docs/03 §7). */
  darkInk: "#2A1A0C",
  /** Date urgente écrite sur une bulle pleine. */
  urgentOnFull: "#A3340C",
  /** Teinte d'ombre vers laquelle on assombrit une couleur de produit. */
  shadeTarget: hex("#281A10"),
  highlight: "rgba(255,255,255,0.55)",
  white: "#FFFFFF",
  /** Noir pur : seulement comme poids neutre dans les calques du gluant, jamais affiché. */
  black: "#000000",
  transparent: "rgba(0,0,0,0)",
  /** Opacité du corps d'une bulle de verre : nuit, lait. */
  glassBody: { night: 0.14, milk: 0.22 },
  /** Liseré d'une bulle de verre (px dans le cadre 390). */
  rimWidth: 1.5,
  /**
   * Clarté minimale du liseré la nuit (0 à 1) : un produit sombre (graines de pavot) s'éclaircit vers le blanc
   * jusqu'à se détacher du fond, sans changer de teinte (D-101).
   */
  rimMinLight: 0.5,
  /**
   * Part de blanc mêlée à la couleur du liquide, qui reste opaque : un pastel lisible sur le fond de jour comme de
   * nuit (une opacité réduite laissait voir le fond sombre, D-100). Le gluant, lui, garde la couleur pleine.
   */
  liquidLighten: 0.3,
  /** Le texte d'une bulle passe en encre foncée au-delà de ce niveau de liquide. */
  darkInkFill: 0.55,
  /** Orbe du plat aperçue derrière la feuille quand on tire vers le bas (lumière dorée du plat). */
  dishOrb: {
    colors: ["#FFF4D2", "#FFC24F", "#F27D1C", "rgba(185,71,11,0)"],
    positions: [0, 0.34, 0.7, 1],
  },
} as const;

/** Rayons : ordre = parcours en magasin. `fridge` false = n'existe pas au frigo (non alimentaire). */
export const AISLES = [
  { id: "produce", color: "#8CCB5E", fridge: true },
  { id: "dairy", color: "#EFDDB8", fridge: true },
  { id: "meat", color: "#EE9A86", fridge: true },
  { id: "grocery", color: "#E3C07A", fridge: true },
  { id: "household", color: "#9EC5F0", fridge: false },
] as const;
export type AisleId = (typeof AISLES)[number]["id"];

/** Endroits de la maison (D-069) : les tas de la page « Chez toi », dans cet ordre. Mêmes clés que `place` (Convex). */
export const PLACES = [
  { id: "fridge" },
  { id: "cupboard" },
  { id: "spices" },
  { id: "basket" },
  { id: "household" },
] as const;
export type PlaceId = (typeof PLACES)[number]["id"];

/**
 * Familles de polices statiques (D-019). Sous Android, le nom de famille est le nom du fichier
 * embarqué par le plugin expo-font.
 */
export const FONTS = {
  voice: "Fraunces-TextRegular",
  voiceMedium: "Fraunces-TextMedium",
  voiceItalic: "Fraunces-TextItalic",
  displaySemiBold: "Fraunces-DisplaySemiBold",
  displayBold: "Fraunces-DisplayBold",
  ui: "Outfit-Medium",
  uiSemiBold: "Outfit-SemiBold",
  uiBold: "Outfit-Bold",
} as const;

/** Échelle typographique (px dans le cadre 390). */
export const TYPE = {
  whisper: 21,
  hint: 12,
  eyebrow: 11.5,
  eyebrowTracking: 0.16,
  poolName: 11,
  poolTracking: 0.14,
  bubbleLabel: [11, 10.5, 9.5, 9] as const,
  /** Nom sur une petite bulle de placard (D-069), sur une ou deux lignes. */
  stapleLabel: 8,
  bubbleWhen: 10,
  seedLabel: 10.5,
  dishTitle: 26,
  dishPitch: 17,
  satelliteLabel: 12.5,
  moodLabel: 13,
  dropName: 12,
  dropNote: 11,
} as const;

/** Courbes (points de contrôle de Bézier) et durées (ms). */
export const MOTION = {
  elastic: [0.2, 1.35, 0.3, 1] as const,
  settle: [0.2, 1, 0.3, 1] as const,
  portal: [0.5, 0, 0.2, 1] as const,
  ripple: [0.15, 0.7, 0.3, 1] as const,
  dur: {
    text: 420,
    ripple: 1100,
    portal: 560,
    navigateAfter: 480,
    agent: 950,
    toast: 4800,
    ghost: 5200,
    light: 1100,
    /** La goutte de retour : 10 s pour annuler la dernière action de l'agent (D-082). */
    undo: 10_000,
    /** Le fil de l'échange survit 10 s à la réponse ou à la fermeture de l'agent (D-080, Thomas 2026-11-18). */
    threadGrace: 10_000,
    /**
     * L'app attend la réponse de l'agent un peu plus que le serveur ne se donne (25 s) : elle ne lâche jamais une
     * phrase que le serveur exécuterait ensuite.
     */
    agentWait: 32_000,
    /** Écrire une recette : le serveur se donne 55 s, l'app attend un peu plus (D-085). */
    recipeWait: 62_000,
    /** Une goutte de confirmation est inerte juste après sa naissance (D-094). */
    confirmInert: 450,
    /** La marque hors ligne : fondu, et le temps qu'une coupure dure avant de se montrer. */
    offlineFade: 200,
    offlineAfter: 1500,
    /** Le niveau de la voix suit la parole en douceur (le bord de l'agent qui ondule, D-091). */
    voiceLevel: 140,
    /** Le liquide du minuteur descend d'une seconde à l'autre, en ligne droite (maquette : 950 ms). */
    cookLiquid: 950,
    /** La vue cuisine se recalcule une fois par seconde : assez pour des minutes (bilan de la Phase 4). */
    cookTick: 1000,
    /** Le maintien qui arrête un minuteur : l'anneau se remplit après `GESTURES.holdRingDelay`. */
    cookRing: 680,
    /**
     * Un liquide qui change d'un coup (un minuteur lancé, arrêté, une autre étape à l'écran) s'y verse en douceur,
     * au lieu de sauter (Thomas, 2026-11-27).
     */
    cookPour: 1100,
  },
  loops: {
    morphMin: 7000,
    morphMax: 11000,
    breathe: 5500,
    ember: 2400,
    slosh: 2600,
    sloshUrgent: 1300,
    drift: 19000,
    seed: 3800,
    ghostSpin: 9000,
  },
  /** Période de mise à jour de la lumière horaire. */
  lightTickMs: 60_000,
} as const;

/** Champ de bulles (frigo / magasin) : intégrateur d'Euler calé sur 60 Hz, unités en px du cadre 390×844. */
export const PHYSICS = {
  frameMs: 1000 / 60,
  homing: 0.006,
  homingFar: 0.012,
  farDistance: 150,
  damping: 0.88,
  collideSameAisle: { gap: 3, k: 0.04 },
  collideOtherAisle: { gap: 22, k: 0.03 },
  phyllotaxisAngle: 2.39996,
  ringStep: 19,
  ringMargin: 6,
  homeOffsetY: 8,
  wobbleAngle: 0.12,
  wobbleSpeed: 0.0003,
  growLerp: 0.08,
  radiusLerp: 0.1,
  poolRadiusLerp: 0.07,
  fillLerp: 0.09,
  labelLerp: 0.08,
  pagerSpring: 0.17,
  pullSpring: 0.2,
  leaveSpring: 0.16,
  /**
   * Tremblement d'une bulle bousculée, visqueux plutôt que savonneux (D-101) : environ deux oscillations par seconde
   * (`jiggleStep` rad par image à 60 Hz), éteintes en 1,5 s, écrasées dans le sens du choc.
   */
  jiggleDecay: 0.955,
  jiggleStep: 0.2,
  jiggleAmount: 0.12,
  popStep: 0.06,
  popGrow: 0.8,
  thrownDrag: 0.985,
  thrownMinSpeed: 14,
  thrownSpeedGain: 16,
  thrownMaxMs: 1000,
  offscreenMargin: 80,
  /**
   * Bulle amenée vers toi (D-026) : l'agent l'aspire. Attraction par image à 60 Hz, rétrécissement, distance
   * d'arrivée (px du cadre) et durée maximale. L'agent reçoit la bulle à `fromBottom` px du bas du champ.
   */
  toYou: {
    pull: 0.03,
    damping: 0.8,
    shrink: 0.12,
    minScale: 0.2,
    arrive: 18,
    maxMs: 700,
  },
  /**
   * L'agent réagit comme la matière (D-026) : il se gonfle quand une bulle le survole ou s'approche (`hover`),
   * puis rebondit en la recevant (`kick`, ressort amorti : raideur et frottement par image à 60 Hz). Les bulles
   * à moins de `waveRadius` px sont repoussées par l'onde (`wavePush` px/image au contact).
   */
  agent: {
    fromBottom: 24,
    hover: 0.35,
    stiffness: 0.08,
    friction: 0.12,
    kick: 0.16,
    waveRadius: 190,
    wavePush: 4,
  },
  takenScale: 0.86,
  pool: { min: 48, max: 92, empty: 34, gain: 1.15, pad: 18, bubblePad: 4 },
  /** `staple` : petite bulle serrée d'un placard chez toi (huile, sel, épices ; D-069). */
  bubble: {
    freshMin: 24,
    freshPerQty: 6,
    glass: 28,
    staple: 19,
    defaultQty: 0.5,
  },
  reserveMinLevel: 0.06,
  labelOffset: 40,
  /** Énergie cinétique (px²/image) sous laquelle le champ est considéré immobile. */
  restEnergy: 0.02,
  restEpsilon: 0.002,
  /** Réaction au mouvement du téléphone (D-024). */
  jolt: {
    /** Vitesse ajoutée par image à 60 Hz pour 1 g de secousse (px du cadre), avant variation par bulle. */
    gain: 0.4,
    /** Écart de réaction entre bulles (0 = toutes pareilles) : c'est ce qui les fait s'entrechoquer. */
    spread: 0.5,
    /** Deux bulles qui se rapprochent à plus de `impactSpeed` px/image vibrent, d'autant plus que le choc est rude. */
    impactSpeed: 0.8,
    impactJiggle: 0.6,
  },
  /** Étirement d'une bulle selon sa vitesse (px/image), plafonné. */
  stretchPerSpeed: 0.03,
  stretchMax: 0.24,
  /** Inclinaison du liquide selon la vitesse horizontale (degrés par px/image), plafonnée. */
  sloshPerSpeed: 3,
  sloshMax: 22,
} as const;

/** Géométrie du cadre de référence et des deux pages du frigo. */
export const FRAME = { width: 390, height: 844 } as const;

/**
 * Centres des tas (px dans le cadre 390), et rayon maximal s'il diffère de `PHYSICS.pool.max` : page 0 = chez toi,
 * un tas par endroit (D-069) ; page 1 = magasin, un tas par rayon (décalée d'une largeur de cadre). Le magasin
 * reprend handoff/maquettes/CopiloteFrigo.dc.html. Chez toi, le frigo a le grand tas (le frais y est gros et
 * nombreux), la corbeille et le ménage de petits ; les placards serrés tiennent dans un tas normal.
 */
export const POOL_LAYOUT: {
  home: Record<PlaceId, readonly [number, number, number?]>;
  store: Record<AisleId, readonly [number, number, number?]>;
} = {
  home: {
    fridge: [140, 272, 120],
    basket: [322, 236, 58],
    cupboard: [100, 500],
    spices: [290, 482],
    household: [196, 660, 60],
  },
  store: {
    produce: [104, 236],
    dairy: [284, 252],
    meat: [106, 424],
    grocery: [284, 440],
    household: [196, 606],
  },
};

/**
 * Durées de conservation par défaut au rangement, en jours, pour un mot nouveau que le catalogue ne date pas encore :
 * réalistes, pas prudentes (D-175, relevées depuis handoff/docs/06). 0 : pas de date (le non-alimentaire, rangé chez
 * toi depuis D-069).
 */
export const SHELF_LIFE_DAYS: Record<AisleId, number> = {
  meat: 5,
  dairy: 14,
  produce: 10,
  grocery: 300,
  household: 0,
};

/**
 * Les gouttes de l'agent (px du cadre 390), d'après les maquettes 01 et 02 de la Phase 3 :
 * - la goutte de retour (D-082) : sur l'épaule droite de l'agent, à `x`, `gap` au-dessus de son bord ; elle
 *   rétrécit vers son centre jusqu'à `endScale` en 10 s, puis disparaît ;
 * - la goutte de confirmation (D-081) : au-dessus de l'agent, reliée à lui par un fil de gluant ; jetée au-delà de
 *   `throwSpeed` (px/ms) ou tirée au-delà de `throwDistance`, elle supprime ; ramenée sous `backDistance`, elle garde ;
 * - le signe ↺ et le nom dans la goutte ;
 * - la phrase en réflexion (D-088), au-dessus de l'agent.
 */
export const AGENT_DROPS = {
  undo: { x: 300, r: 22, gap: 9, endScale: 0.45, glyph: 21 },
  confirm: {
    r: 34,
    above: 150,
    label: 13,
    threadWidth: 9,
    throwSpeed: 0.9,
    throwDistance: 120,
    backDistance: 70,
  },
  sentenceAbove: 150,
  offlineMark: 14,
} as const;

/**
 * L'agent qui réfléchit (D-088, maquette 03) : son souffle passe de 5,5 s à 1,3 s, son foyer tournoie, deux
 * tourbillons de lumière tournent en lui. `ease` : part du chemin faite à chaque image de 60 Hz.
 */
export const AGENT_THINK = {
  breathe: 1300,
  breatheAmp: 0.55,
  ease: 0.06,
  swirl: { speed: 0.0048, x: 46, y: 16 },
  eddies: [
    { phase: 0, dy: 70, r: 72 },
    { phase: Math.PI, dy: 84, r: 56 },
  ],
  eddyOrbit: { x: 96, y: 22, speed: 0.0042 },
  eddyAlpha: 0.55,
  eddyBlur: 18,
  /** Gonflement pendant la réflexion (le même ressort que la saisie). */
  swell: 0.42,
} as const;

/**
 * La voix (D-087, D-095) : maintenir l'agent écoute, tenu 1 s il passe en mains libres. Durées en ms, frontière en
 * px du cadre ; le silence de fin de parole et la frontière sont à régler sur le Pixel.
 */
export const VOICE = {
  /** Un maintien est reconnu : en deçà, c'est un toucher (écrire). */
  holdMs: 380,
  /** Tenu 2 s depuis l'appui (en comptant seulement le temps dans la bulle) : mains libres (Thomas, 2026-11-18). */
  handsFreeMs: 2000,
  /** En mains libres, relâcher après ce silence envoie tout de suite. */
  releaseSilenceMs: 550,
  /** En mains libres, doigt levé : ce silence termine la phrase. */
  endSilenceMs: 1300,
  /** La frontière d'annulation : l'agent au début de l'écoute, plus cette marge. */
  cancelMargin: 44,
  /** Au-delà, une phrase est trop longue pour être envoyée d'un coup. */
  maxMs: 60_000,
  /** Le niveau (dB, Android, de -2 à 10) : en dessous, le silence ; au-dessus de `loud`, l'onde est pleine. */
  quiet: 0,
  loud: 8,
  /** Au-dessus de ce niveau, on parle : la phrase sera envoyée, même avant que les mots s'affichent. */
  speaking: 4,
  /** L'onde du bord de l'agent pendant qu'on parle (maquette 03), en px du cadre. */
  wave: 8.5,
  /** Cadence de la machine d'états. */
  tickMs: 50,
} as const;

/** Seuils métier de la matière. */
export const FRESHNESS = {
  urgentDays: 2,
  /** Jours restants d'un produit sans date (réserve, non-alimentaire) : loin de toute urgence. */
  noDateDays: 999,
  lowReserve: 0.25,
  stockDays: 30,
  weekdayMaxDays: 6,
  /**
   * Au moins ce temps entre deux idées de l'agent (bilan de la Phase 4 : six idées en 30 s) : une idée par quart
   * d'heure au plus, sans rafale, même quand tout est à finir.
   */
  ideaGapMs: 15 * 60_000,
} as const;

/** Seuils des gestes (px dans le cadre 390, ms). Voir handoff/docs/04. */
export const GESTURES = {
  tapMaxMove: 8,
  tapMaxMs: 400,
  dragStart: 8,
  axisLock: 12,
  axisRatio: 1.2,
  holdBubble: 560,
  holdRingDelay: 120,
  holdCore: 520,
  holdTimerStop: 800,
  holdAgentToSpeak: 380,
  flickSpeed: 0.55,
  pagerDistance: 70,
  pagerSpeed: 0.5,
  pagerRubber: 0.3,
  pullBackDistance: 120,
  pullBackSpeed: 0.6,
  pullVisual: 160,
  coreDismissX: 105,
  coreOpenY: 120,
  cookStepX: 60,
  cookPlusMinuteY: -70,
  cookExitY: 110,
  navSeedOpen: 90,
  recatRadiusMin: 60,
  recatRadiusPad: 14,
  minTouchDp: 48,
  /**
   * Zone de l'agent où déposer une bulle (D-026), en px du cadre : bande en bas du champ, centrée. Un lancer vise
   * l'agent si sa trajectoire coupe cette bande à moins de `agentHalfWidth` du centre.
   */
  agentDropHeight: 110,
  agentHalfWidth: 150,
  velocitySamples: 6,
  ghostSize: 58,
} as const;

/**
 * Mouvement du téléphone (D-023) : posé, la matière se fige ; baladé ou incliné, ses boucles décoratives se réveillent.
 * Accélérations en g. Calibré sur le Pixel 11 Pro (2026-11-05) : posé, écart max 0,005 g ; tenu immobile en main,
 * max 0,121 g (p99 0,079) ; en marchant, médiane 0,23 g. `wakeG` = 0,15 sépare les deux avec de la marge.
 */
export const DEVICE_MOTION = {
  /** Capteur au repos (10 Hz) et quand le téléphone bouge (60 Hz, pour une réaction fluide). */
  intervalMs: 100,
  fastIntervalMs: 16,
  /** Lissage de la gravité par tranche de 100 ms (corrigé selon la fréquence réelle). */
  gravityLerp: 0.2,
  wakeG: 0.15,
  /** Secousse transmise à la matière : en dessous de `joltDeadzone` g, rien ; plafonnée à `joltMax` g. */
  joltDeadzone: 0.03,
  joltMax: 1.5,
  holdMs: 3000,
} as const;

/** Gouttes du plat tenues par des ressorts : la secousse du téléphone les fait ballotter (D-024). */
export const GOO_SPRING = {
  /** Vitesse ajoutée par image à 60 Hz pour 1 g, pour une goutte de `refRadius` px (les petites bougent plus). */
  gain: 0.55,
  refRadius: 40,
  stiffness: 0.04,
  damping: 0.9,
  maxOffset: 45,
  stretchPerSpeed: 0.03,
  stretchMax: 0.22,
} as const;

/**
 * Gluant entre les bulles du champ (demande de Thomas après la Phase 1, docs/bilans/goo-champ.md) : un calque
 * flouté-seuillé, comme le goo du plat, fait fusionner les bulles qui s'approchent. Les ponts recouvrent les
 * liserés aux jonctions.
 */
export const FIELD_GOO = {
  /** Flou (px du cadre 390) : plus il est grand, plus les ponts se forment de loin. */
  blur: 7,
  /** Seuil alpha `20, -10.5` : un peu au-dessus de 0,5, le bord libre d'une bulle reste sous son liseré. */
  alpha: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 20, -10.5],
  /**
   * Couleur des ponts : chaque bulle pèse sur les ponts voisins par un halo qui décroît de son centre jusqu'à
   * `reach` × rayon ; un pont prend la moyenne des couleurs des bulles qui le touchent, pondérée par ce poids.
   * `weight` garde la somme des poids sous 1 là où trois bulles se rejoignent (le calque sature à 1).
   */
  reach: 2,
  weight: 0.6,
  /** Décroissance du poids (positions sur `reach`) : raide après le bord (0,5), la bulle garde sa couleur. */
  falloff: { positions: [0, 0.5, 0.65, 1], weights: [1, 0.5, 0.12, 0] },
  /** Teinte des ponts d'une bulle pleine : un peu assombrie, comme le bord de son liquide. */
  shade: 0.15,
} as const;

/**
 * Écran du plat (handoff/maquettes/CopiloteSoir, capture 01), en px du cadre 390 : le noyau, deux satellites,
 * jusqu'à trois gouttes du frigo accrochées, trois humeurs. Ressort et durées des gestes du plat.
 */
/**
 * Le point de navigation en haut à droite (D-057), le même sur le plat et chez toi : il respire, suit le doigt et
 * grossit jusqu'à ×3,4 (capture 09), sa légende s'efface ; au-delà de `GESTURES.navSeedOpen`, ou touché, il ouvre
 * le portail. Le portail : un disque de la couleur de la destination, de ×0,3 à ×46 d'un disque de 20 px de rayon,
 * qui se fond dans la lumière du bas de l'écran.
 */
export const NAV_SEED = {
  x: 347,
  y: 26,
  r: 6.5,
  hit: 28,
  glow: 16,
  labelGap: 16,
  pulse: 0.22,
  growMax: 2.4,
  growPer: 45,
  labelFade: 40,
  /** Ressort du retour à sa place (par image à 60 Hz), comme les gouttes du plat. */
  spring: { stiffness: 0.07, damping: 0.78 },
  portal: { r: 20, from: 0.3, to: 46, fade: 0.62 },
  /** Les textes au-dessus de la toile s'effacent pendant ce début de l'ouverture du portail. */
  textFade: 0.4,
} as const;

export const DISH = {
  core: { x: 195, y: 330, r: 120 },
  satellites: [
    { x: 62, y: 182, r: 36 },
    { x: 328, y: 172, r: 31 },
  ],
  /**
   * Les gouttes d'ingrédients, en arc sous le noyau (capture 01) : centres à `distance` du centre du noyau, écartés de
   * `spacing` degrés, l'arc entier tenant dans `span` degrés ; à partir de `crowded` gouttes, elles rapetissent.
   */
  dropArc: {
    distance: 128,
    spacing: 40,
    span: 150,
    crowded: 5,
    crowdedScale: 0.85,
  },
  dropR: 22,
  /** Une goutte qui n'est pas orange est un peu plus petite. */
  dropCalm: 0.8,
  /** Les humeurs se posent au-dessus de l'agent : distance au bas de l'écran (maquette de 844 de haut). */
  moods: [
    { x: 78, fromBottom: 154 },
    { x: 195, fromBottom: 180 },
    { x: 312, fromBottom: 152 },
  ],
  moodR: 42,
  /**
   * L'encre du titre dans le noyau : claire, sauf sur un noyau clair (luminance moyenne du corps au-delà de
   * `lightCore`, arrêts à partir de `from`, après le reflet).
   */
  titleInk: {
    light: "#FFFFFF",
    dark: "#2A1205",
    lightCore: 0.5,
    from: 0.25,
    /** L'ombre du titre clair : brun du plat, douce. */
    shadow: "rgba(60,25,5,0.55)",
    shadowRadius: 10,
  },
  /** Accroche et raison, sous les gouttes ; son interligne (× la taille). */
  pitchTop: 522,
  pitchLineHeight: 1.42,
  pitchSide: 34,
  /** Titre dans le noyau, nom sous un satellite, libellé d'une humeur, nom sous une goutte. */
  titleWidth: 172,
  satelliteLabelWidth: 130,
  moodLabelWidth: 78,
  dropLabelWidth: 100,
  /**
   * Deux gouttes voisines à moins de `dropLabelClear` de hauteur (leur nom et leur note) se partagent la largeur :
   * leurs textes passent à la ligne, avec `dropLabelGap` entre eux (quatre gouttes, checklist de la Phase 4).
   */
  dropLabelClear: 28,
  dropLabelGap: 6,
  /** Le noyau tiré suit le doigt, moins vite vers le bas. */
  coreDragY: 0.55,
  /** Plat poussé : il part sur le côté, rétréci, et s'efface. */
  pushX: 250,
  pushY: 290,
  pushScale: 0.3,
  /** Une variante naît petite au centre. */
  bornScale: 0.55,
  /** Une humeur ou un satellite tenu dans le noyau y est aspiré : il glisse vers son centre, à cette part de son rayon. */
  suckScale: 0.45,
  /** Le noyau qui aspire, puis qui avale, prend une gorgée : coup donné au rayon (px par image à 60 Hz). */
  gulpKick: 5,
  /**
   * Contact entre deux gouttes (le noyau et ses ingrédients accrochés, non) : vitesse donnée par px de chevauchement
   * et par image à 60 Hz, jusqu'à `reach` px, partagée selon la masse (∝ r²) ; `dent` creuse leur rayon d'autant.
   */
  contact: { stiffness: 0.3, reach: 24, dent: 0.4 },
  /** Le noyau frémit : coup donné au rayon (px par image à 60 Hz). */
  shiverKick: 9,
  /**
   * Ressorts des gouttes (par image à 60 Hz ; `stiffness` × 4 ≤ 1, une image peut en valoir 4) : `spring` vers leur
   * place, un peu de dépassement comme la courbe `elastic` ; `grab` vers le doigt qui la tient, ferme et amorti.
   */
  spring: { stiffness: 0.07, damping: 0.78 },
  grab: { stiffness: 0.25, damping: 0.55 },
  /**
   * Scrub de l'heure (D-058) : glisser l'heure en haut à gauche, 26 px du cadre par heure, au pas de 5 min ; retour
   * seul à l'heure réelle après 30 s sans toucher l'écran, en 1,1 s ; ± 30 min pour TalkBack. Zone du geste.
   */
  scrub: {
    pxPerHour: 26,
    stepMinutes: 5,
    returnMs: 30000,
    glideMs: 1100,
    a11yStepHours: 0.5,
    hit: { x: 10, y: 0, width: 150, height: 52 },
  },
  /** Halo de couleur derrière une goutte, en rayons, et son opacité au centre. */
  glow: 1.5,
  glowAlpha: 0.5,
  /** Flottement vertical (px du cadre) et respiration (variation d'échelle) de chaque rôle. */
  bob: { core: 3, satellite: 5, mood: 6, drop: 4 },
  morph: 0.04,
  /** Anneau du maintien : écart au bord du noyau et épaisseur (px du cadre). */
  ring: { gap: 9, width: 3 },
  /**
   * La bulle des repas (D-132, maquette 01) : sur l'axe, sous l'arc des gouttes ; tirée ↑ / ↓, un repas tous les
   * `stepPx`, elle suit le doigt freinée (`travel` au plus, amortie sur `soften`) et s'étire jusqu'à `stretchMax` ;
   * l'accroche se masque quand elle est là (D-150). Halo de l'aura derrière (`glow` × le rayon, flou `blur`).
   */
  meals: {
    x: 195,
    y: 542,
    r: 24,
    /** Un geste compte un pas dès qu'il dépasse cette hauteur (D-149). */
    stepPx: 18,
    travel: 22,
    soften: 30,
    stretchMax: 0.1,
    stretchPer: 220,
    min: 1,
    max: 6,
    number: 19,
    word: 9.5,
    glow: 1.7,
    glowAlpha: 0.55,
    blur: 16,
    shiver: { distance: 4, ms: 70, times: 3 },
    pop: 1.18,
  },
  /**
   * L'écran de fin (D-133, maquette 02) : le noyau en verre rempli du liquide du plat au niveau restes ÷ repas ; il
   * arrive plein et descend à son niveau. Tirer le noyau vers l'agent confirme au-delà de `confirmY` de
   * déplacement du noyau ; à la réponse, les ingrédients finis plongent dans l'agent l'un après l'autre, ceux qui
   * baissent rapetissent, et les restes filent vers le point de chez toi.
   */
  end: {
    jar: { night: "rgba(255,255,255,0.10)", milk: "rgba(51,35,26,0.10)" },
    rimAlpha: 0.6,
    rimWidth: 2,
    levelInMs: 380,
    levelMs: 600,
    /** Le titre prend l'encre du plat quand le liquide le couvre, sinon celle du thème. */
    inkLevel: 0.6,
    wave: { amplitude: 4, periodMs: 7000 },
    confirmY: 60,
    plungeMs: 620,
    plungeGap: 160,
    shrink: 0.72,
    flyDelay: 700,
    flyMs: 760,
    leftoverR: 24,
    /** Après la réponse, le temps de voir les ingrédients se ranger avant de revenir au plat. */
    leaveAfter: 2200,
  },
  /** L'ombre d'une goutte lancée (D-147), comme celle de chez toi : pointillés, à sa place, 5 s. */
  ghost: { width: 2, alpha: 0.75, dash: [5, 5] },
  /** Aura du plat sur le fond (handoff/docs/03) : deux grandes taches aux couleurs `aura` et `aura2`. */
  aura: [
    { x: 200, y: 320, r: 260 },
    { x: 400, y: 660, r: 260 },
  ],
  auraAlpha: { night: 0.75, milk: 0.55 },
} as const;

/**
 * La vue cuisine (handoff/maquettes/CopiloteSoir `?vue=cuisine`, captures 05 et 06 ; D-122, D-123), en px du cadre
 * 390. Les gestes se font sur tout l'écran, sauf la zone de l'agent et les bords des gestes système d'Android
 * (`edge`, `bottom`, en dp). Les seuils des gestes sont dans `GESTURES` (`cookStepX`, `cookPlusMinuteY`,
 * `cookExitY`, `holdTimerStop`).
 */
export const COOK = {
  pad: { top: 54, side: 28, bottom: 134 },
  /** La zone de l'agent en bas (et sa goutte de retour) : les gestes de la cuisine ne la prennent pas. */
  agentZone: 130,
  gap: 12,
  edge: 28,
  bottom: 32,
  /** L'étape et « prêt vers » tiennent sur une ligne, retard compris, jusqu'à la colonne des minuteurs. */
  eyebrowWidth: 264,
  eyebrowMinScale: 0.8,
  /**
   * Le nom du plat : deux lignes au plus, réduit plutôt que de prendre le tiers de l'écran, jusqu'à la colonne des
   * minuteurs (Thomas, 2026-11-27 : « on perd un peu de place ici »).
   */
  title: { size: 21, width: 264, lineHeight: 1.05, lines: 2, minScale: 0.75 },
  visual: { width: 164, height: 140, gap: 16 },
  heat: 30,
  /** Un feu long (« frémissement ») se réduit plutôt que de se couper au milieu d'un mot. */
  heatMinScale: 0.6,
  ingredient: { size: 14, lineHeight: 1.25, gap: 6 },
  now: { size: 10.5, tracking: 0.22 },
  text: { size: 28, lineHeight: 1.14 },
  /** Les minuteurs en bulles, en colonne en haut à droite : celui de l'étape en tête, puis ceux des autres étapes. */
  pills: { right: 18, top: 50, gap: 8 },
  /** Le liquide du minuteur de l'étape à l'écran : il descend avec le temps restant, orange la dernière minute. */
  liquid: { alpha: 0.13, urgentSec: 60, wave: 12, spin: 11000 },
  /** Une étape qui change monte en place ; un refus fait frémir le minuteur. */
  rise: { distance: 18, ms: 520 },
  shiver: { distance: 6, ms: 60, times: 3 },
  /** La partition (capture 05) : une ligne par poste, sa légende à gauche, la tête de lecture. */
  score: {
    top: 4,
    gap: 5,
    label: 11,
    labelWidth: 62,
    labelGap: 10,
    row: 14,
    bar: 10,
    alpha: { current: 0.42, past: 0.14, future: 0.24 },
    /** La barre de l'étape à l'écran, à la couleur du plat : sa piste, puis son remplissage plein (D-154). */
    currentAlpha: 0.35,
    fillAlpha: 0.55,
    head: 3,
    headOver: 4,
    footer: 16,
  },
} as const;

/**
 * Les minuteurs en cours, en bulles de verre (Thomas, 2026-11-26) : sur le plat, au-dessus du noyau entre les
 * satellites (`angle`, `distance` du centre du noyau, les suivantes écartées de `step` degrés) ; en cuisine, en
 * colonne en haut à droite. Le halo déborde de `halo` × le diamètre.
 */
export const TIMER_BUBBLES = {
  angle: -90,
  /**
   * Serrées sur le sommet du noyau, et un peu plus petites sur le plat : à 40° et 30 de rayon, la deuxième couvrait le
   * nom du satellite de droite et la troisième touchait celui de gauche (checklist de la Phase 4). Elles gardent 48 dp.
   */
  step: 22,
  distance: 156,
  dishR: 26,
  cookR: 28,
  /** La bulle du minuteur de l'étape à l'écran, en tête de colonne : un peu plus grosse, son décompte plus gros. */
  stepR: 36,
  stepLeft: 17,
  /** Un saut de liquide plus grand que ça se verse (`MOTION.dur.cookPour`) ; en dessous, il descend en ligne droite. */
  pourJump: 0.04,
  /** L'anneau du maintien qui arrête le minuteur, autour de la bulle de l'étape. */
  hold: { gap: 5, width: 3.5 },
  breathe: 0.05,
  halo: 0.35,
  glowAlpha: 0.45,
  rimAlpha: 0.6,
  rim: 1.5,
  /** Vide, le bord est à l'encre du thème, sans halo ; le halo et le bord du plat arrivent avec les premiers 15 %. */
  emptyRimAlpha: 0.35,
  fillGlow: 6.5,
  tag: 9.5,
  left: 13,
  /** L'ombre des textes du thème, resserrée à la taille de la bulle. */
  shadow: 0.5,
  jar: { night: "rgba(255,255,255,0.10)", milk: "rgba(51,35,26,0.10)" },
} as const;

/**
 * Un minuteur fini (D-127, D-148) : la vibration du canal d'alarme, et celle de l'app au premier plan, en boucle,
 * pendant `ringMs` après sa fin au plus, comme l'Horloge d'Android ; ensuite le bandeau seul dit qu'il est prêt.
 */
export const TIMER_ALARM = {
  vibration: [0, 700, 400, 700, 400, 700],
  ringMs: 10 * 60_000,
} as const;

/** La résistance du four qui chauffe (visuel `oven`, maquette CopiloteSoir). */
export const COOK_HEAT = "#FF5A1F";

/** La dernière minute d'un minuteur : orange, comme ce qui est à finir vite (D-092). */
export const COOK_URGENT = "rgba(255,92,24,0.30)";

/**
 * Un assemblage (D-137) dessiné comme un plat : le noyau en un seul dégradé, un cœur clair, les accompagnements,
 * la base au bord ; l'encre sombre des plats dorés. `fallback` : un produit sans couleur connue.
 */
export const ASSEMBLY = {
  center: { x: 0.42, y: 0.38 },
  light: "#FFF4D2",
  /**
   * Une seule couleur, celle de la base, sur le cœur clair (Thomas, 2026-12-01 : « une seule couleur m'irait très
   * bien », D-163, après D-159).
   */
  baseStop: 0.55,
  ink: "#2A1205",
  fallback: "#E3C07A",
} as const;

/** Retours haptiques : motifs indicatifs (ms), mappés vers expo-haptics dans src/engine/haptics.ts. */
/** L'écart entre deux impacts d'un motif de l'agent (double tic, trois tics). */
export const HAPTIC_STEP_MS = 90;

export const HAPTICS = {
  tick: 6,
  tap: 8,
  lift: 6,
  near: 8,
  throw: 8,
  absorb: [10, 20, 14],
  take: 10,
  confirm: [6, 30, 6],
  mutate: [6, 40, 12],
  stop: [30, 40, 30],
  timerDone: [80, 60, 80],
  /** La table des vibrations de l'agent (D-095). Envoi : tic sec. */
  send: 10,
  /** Réponse : double tic doux. */
  answer: [8, 50, 8],
  /** La goutte de retour touchée. */
  undo: 12,
  /** Écoute : tic franc. */
  listen: 14,
  /** Mains libres : double tic. */
  handsFree: [10, 40, 10],
  /** Sortie de la bulle : tic sourd. */
  outside: 6,
  /** Retour dans la bulle : tic léger. */
  inside: 4,
  /** Annulation : trois tics qui s'éteignent. */
  cancel: [10, 30, 6, 30, 3],
} as const;
