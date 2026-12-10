import {
  AGENT_THINK,
  AISLES,
  type AisleId,
  FRAME,
  FRESHNESS,
  GESTURES,
  MOTION,
  PHYSICS,
  PLACES,
  type PlaceId,
  POOL_LAYOUT,
  SHELF_LIFE_DAYS,
} from "@/design/tokens";
import {
  createNavSeed,
  isNavSeedAtRest,
  type NavSeed,
  stepNavSeed,
} from "./navSeed";

/**
 * Champ de bulles du frigo et du magasin : intégrateur d'Euler semi-implicite, déterministe.
 *
 * Exception d'architecture : ces fonctions MUTENT le champ au lieu de renvoyer une copie. Elles tournent en
 * worklet sur le thread UI à chaque image (jusqu'à 120 Hz) ; recopier 40 bulles par image coûterait du GC et
 * de la chauffe. Elles restent pures au sens où elles ne lisent ni horloge, ni hasard, ni état global :
 * même champ + mêmes entrées = même résultat (testé dans __tests__/field.test.ts).
 */

export type BubbleState = "have" | "buy" | "taken";
/** 0 = chez toi (D-069), 1 = magasin. */
export type Page = 0 | 1;

/** Ce que les données disent d'un produit (sans dynamique). */
export type FieldItem = {
  key: string;
  /**
   * Le produit (clé du catalogue, D-032) : deux bulles du même produit ne vont jamais deux fois sur la liste.
   * Par défaut, la clé de la bulle sans son suffixe de rachat.
   */
  catalogKey?: string;
  aisle: AisleId;
  /** L'endroit de son produit chez toi (D-069) : son tas sur la page 0. Il ne change pas avec les gestes. */
  place: PlaceId;
  /** Un placard toujours là (huile, sel, épices ; D-064) : petite bulle serrée chez toi (D-069). */
  staple: boolean;
  state: BubbleState;
  color: string;
  quantity: number;
  daysLeft: number;
  /** Jours restants une fois rangée : la conservation de son produit (D-089) ; sans elle, celle de son rayon. */
  shelfDays?: number;
  isReserve: boolean;
};

export type Bubble = FieldItem & {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  scale: number;
  fill: number;
  phase: number;
  jiggle: number;
  jiggleT: number;
  /** Sens de l'écrasement du tremblement (radians) : celui du dernier choc qui l'a lancé. */
  jiggleAngle: number;
  /**
   * Sa place dans son tas (rang de la spirale, 0 au centre), gardée tant qu'elle convient à sa bande : un toucher
   * ne déplace qu'elle et celle qui comble son trou, pas tout le tas (D-101). -1 tant qu'elle n'en a pas.
   */
  slot: number;
  pop: number;
  dead: boolean;
  dragged: boolean;
  thrown: boolean;
  thrownAt: number;
  /** Amenée vers toi : l'agent l'aspire (D-026). */
  toYou: boolean;
  toYouAt: number;
  originX: number;
  originY: number;
};

/** Ce qu'une bulle était avant d'être enlevée, pour que l'ombre la remette telle quelle. */
export type BubbleMemory = Pick<
  FieldItem,
  "state" | "aisle" | "quantity" | "daysLeft"
>;

/** Ce qui regroupe un tas : un endroit chez toi (page 0), un rayon au magasin (page 1). */
export type PoolGroup = PlaceId | AisleId;

export type Pool = {
  page: Page;
  group: PoolGroup;
  x: number;
  y: number;
  radius: number;
  /** Rayon maximal : `PHYSICS.pool.max`, sauf réglage du tas (le frigo, chez toi, est plus grand). */
  max: number;
  labelX: number;
  labelY: number;
  count: number;
  left: number;
};

export type Ghost = {
  index: number;
  x: number;
  y: number;
  at: number;
  spawned: number[];
  prev: BubbleMemory;
};

/** Ce qui vient d'arriver dans le champ, à traduire en message pour le bandeau côté JS. */
export type FieldEvent =
  | {
      kind:
        | "finished"
        | "emptied"
        | "bought"
        | "removed"
        | "revived"
        | "taken"
        | "untaken"
        | "alreadyListed"
        | "why"
        | "info"
        /** Retours sans texte, pour les vibrations : bulle soulevée, au-dessus de l'agent, reçue, lancée. */
        | "lifted"
        | "near"
        | "absorbed"
        | "thrown";
      index: number;
    }
  | { kind: "recat"; index: number; aisle: AisleId; page: Page }
  /** Chez toi, déposée sur le tas d'un autre endroit : son produit change d'endroit (D-162). */
  | { kind: "placed"; index: number; place: PlaceId }
  /** Un verre vide est parti vers le magasin : `spawned` est la bulle créée. */
  | { kind: "rebuy"; index: number; spawned: number }
  | { kind: "stowed"; count: number }
  | { kind: "page"; page: Page }
  /** Le point du plat soulevé, puis le portail qui s'ouvre (D-057, le même que sur le plat : `navSeed`). */
  | { kind: "seedLift" }
  | { kind: "portal" };

/** Ce que devient une bulle lâchée après un glissé (D-026 à D-029). */
export type Release = "toYou" | "recat" | "thrown" | "none";

export type Field = {
  bubbles: Bubble[];
  pools: Pool[];
  /** Temps simulé, en ms. N'avance que pendant `stepField`. */
  time: number;
  page: Page;
  /** Décalage horizontal de la bande des deux pages, en px du cadre (0 = frigo, -390 = magasin). */
  offset: number;
  pagerDragging: boolean;
  /** Descente de la feuille (tirer vers le bas), en px du cadre. */
  pull: number;
  pullDragging: boolean;
  /** Hauteur visible du champ, en px du cadre : l'agent est en bas. */
  height: number;
  /**
   * L'agent comme matière : gonflement (0 = au repos, peut passer sous 0 en rebondissant) et sa vitesse ;
   * `hover` : une bulle tenue le survole ; `open` : il écoute (saisie à l'agent ouverte).
   */
  agent: {
    swell: number;
    velocity: number;
    hover: boolean;
    open: boolean;
    /** Il réfléchit (D-088) ; `think` monte vers 1 en douceur, et redescend. */
    thinking: boolean;
    think: number;
    /** Il écoute (D-087) : son bord ondule avec la voix, le champ ne se met pas en pause. */
    listening: boolean;
  };
  leaving: boolean;
  /** Le point du plat en haut à droite ; portail ouvert = plus aucun geste jusqu'au départ de l'écran. */
  seed: NavSeed;
  ghost: Ghost | null;
  /** Mouvement réduit : coupe le flottement décoratif. */
  calm: boolean;
  /** Secousse du téléphone ressentie par la matière (repère de l'écran, en g ; D-024). Entrée de l'intégrateur. */
  jolt: { x: number; y: number };
  events: FieldEvent[];
};

/** Sous ce tremblement, une bulle prend le sens du nouveau choc. */
const JIGGLE_REAIM = 0.1;
const FULL = 1;

export function pageOf(state: BubbleState): Page {
  "worklet";
  return state === "have" ? 0 : 1;
}

function isAlive(b: Bubble): boolean {
  "worklet";
  return !b.dead && b.pop === 0 && !b.thrown && !b.toYou;
}

export function isUrgent(b: FieldItem): boolean {
  "worklet";
  return (
    b.state === "have" && !b.isReserve && b.daysLeft <= FRESHNESS.urgentDays
  );
}

/** Niveau de liquide cible : plein si on l'a, niveau si réserve, vide si à acheter, plein si pris. */
export function levelOf(b: FieldItem): number {
  "worklet";
  if (b.state === "have")
    return b.isReserve
      ? Math.max(PHYSICS.reserveMinLevel, Math.min(FULL, b.quantity))
      : FULL;
  return b.state === "taken" ? FULL : 0;
}

export function radiusOf(b: FieldItem): number {
  "worklet";
  if (b.state === "have" && b.staple) return PHYSICS.bubble.staple;
  return b.state === "have" && !b.isReserve
    ? PHYSICS.bubble.freshMin + PHYSICS.bubble.freshPerQty * b.quantity
    : PHYSICS.bubble.glass;
}

export function takenScale(b: FieldItem): number {
  "worklet";
  return b.state === "taken" ? PHYSICS.takenScale : 1;
}

/** Ordre dans le tas à l'arrivée : urgents au centre, réserves ensuite. */
function rank(b: FieldItem): number {
  "worklet";
  if (b.state === "have")
    return b.isReserve ? 100 + b.quantity * 100 : b.daysLeft;
  return 0;
}

const BANDS = 3;

/** Distance au centre du tas de la place `slot` pour cette bulle (spirale de phyllotaxie, bornée au tas). */
function ringOf(pool: Pool, b: Bubble, slot: number): number {
  "worklet";
  return Math.max(
    0,
    Math.min(
      pool.radius - b.r * takenScale(b) - PHYSICS.ringMargin,
      PHYSICS.ringStep * Math.sqrt(slot),
    ),
  );
}

/**
 * Bande du tas, du centre vers le bord : urgents, frais, réserves. Au magasin, une seule bande : une bulle prise
 * reste où elle est, ses voisines ne bougent pas (D-101). Une bulle garde sa place tant qu'elle reste dans la plage
 * de sa bande ; l'ordre exact (`rank`) ne sert qu'à placer celles qui arrivent.
 */
function band(b: FieldItem): number {
  "worklet";
  if (b.state !== "have") return 0;
  if (b.isReserve) return 2;
  return isUrgent(b) ? 0 : 1;
}

export function findPool(field: Field, page: Page, group: PoolGroup): number {
  "worklet";
  for (let i = 0; i < field.pools.length; i++) {
    const p = field.pools[i]!;
    if (p.page === page && p.group === group) return i;
  }
  return -1;
}

/** Le groupe d'une bulle sur sa page : son endroit chez toi, son rayon au magasin. */
export function groupOf(b: FieldItem): PoolGroup {
  "worklet";
  return b.state === "have" ? b.place : b.aisle;
}

/** Le tas d'une bulle : chaque endroit et chaque rayon a le sien. */
export function homePoolOf(field: Field, b: FieldItem): number {
  "worklet";
  return Math.max(0, findPool(field, pageOf(b.state), groupOf(b)));
}

/** Bruit pseudo-aléatoire déterministe (même formule que les maquettes). */
export function seeded(i: number): number {
  "worklet";
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
}

function createPools(): Pool[] {
  const pools: Pool[] = [];
  const add = (
    page: Page,
    group: PoolGroup,
    at: readonly [number, number, number?],
  ) => {
    const x = at[0] + page * FRAME.width;
    pools.push({
      page,
      group,
      max: at[2] ?? PHYSICS.pool.max,
      x,
      y: at[1],
      radius: PHYSICS.pool.min,
      labelX: x,
      labelY: at[1] - PHYSICS.labelOffset * 2,
      count: 0,
      left: 0,
    });
  };
  PLACES.forEach((p) => {
    add(0, p.id, POOL_LAYOUT.home[p.id]);
  });
  AISLES.forEach((a) => {
    add(1, a.id, POOL_LAYOUT.store[a.id]);
  });
  return pools;
}

const SPAWN_JITTER = 70;
const TWO_PI = Math.PI * 2;

function makeBubble(item: FieldItem, id: number, x: number, y: number): Bubble {
  "worklet";
  return {
    ...item,
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    r: PHYSICS.bubble.glass,
    scale: 0.02,
    fill: item.state === "buy" ? 0 : FULL,
    phase: seeded(id) * TWO_PI,
    jiggle: 0,
    jiggleT: 0,
    jiggleAngle: 0,
    slot: -1,
    pop: 0,
    dead: false,
    dragged: false,
    thrown: false,
    thrownAt: 0,
    toYou: false,
    toYouAt: 0,
    originX: x,
    originY: y,
  };
}

export function createField(
  items: readonly FieldItem[],
  page: Page = 0,
  height: number = FRAME.height,
): Field {
  const field: Field = {
    bubbles: [],
    pools: createPools(),
    time: 0,
    page,
    offset: -page * FRAME.width,
    pagerDragging: false,
    pull: 0,
    pullDragging: false,
    height,
    agent: {
      swell: 0,
      velocity: 0,
      hover: false,
      open: false,
      thinking: false,
      think: 0,
      listening: false,
    },
    leaving: false,
    seed: createNavSeed(),
    ghost: null,
    calm: false,
    jolt: { x: 0, y: 0 },
    events: [],
  };
  items.forEach((item, i) => {
    const pool = field.pools[homePoolOf(field, item)]!;
    const x = pool.x + (seeded(i + 3) - 0.5) * SPAWN_JITTER;
    const y = pool.y + (seeded(i + 5) - 0.5) * SPAWN_JITTER;
    field.bubbles.push(makeBubble(item, i, x, y));
  });
  return field;
}

/**
 * Les worklets capturent leurs dépendances au moment de leur définition : une fonction appelée par un worklet
 * doit être déclarée AVANT lui dans ce fichier, sinon elle est capturée `undefined`.
 */
function push(field: Field, event: FieldEvent): void {
  "worklet";
  field.events.push(event);
}

function productOf(b: FieldItem): string {
  "worklet";
  return b.catalogKey ?? b.key.replace(/-re\d+$/, "");
}

/** Une bulle à acheter ou prise, pour le même produit, existe déjà. */
function listedIndex(field: Field, item: FieldItem): number {
  "worklet";
  const product = productOf(item);
  for (let i = 0; i < field.bubbles.length; i++) {
    const c = field.bubbles[i]!;
    if (isAlive(c) && c.state !== "have" && productOf(c) === product) return i;
  }
  return -1;
}

function memoryOf(b: Bubble): BubbleMemory {
  "worklet";
  return {
    state: b.state,
    aisle: b.aisle,
    quantity: b.quantity,
    daysLeft: b.daysLeft,
  };
}

/** Pose une bulle qui change de page directement sur son tas : elle y grandit, hors de la vue. */
function placeAtHome(field: Field, b: Bubble): void {
  "worklet";
  const pool = field.pools[homePoolOf(field, b)]!;
  b.x = pool.x + (seeded(b.id + 3) - 0.5) * SPAWN_JITTER;
  b.y = pool.y + (seeded(b.id + 5) - 0.5) * SPAWN_JITTER;
  b.vx = 0;
  b.vy = 0;
  b.scale = 0.3;
}

/** La bulle disparaît : d'un coup (déjà hors de l'écran) ou en se dissolvant sur place. */
function vanish(b: Bubble, fade: boolean): void {
  "worklet";
  if (fade) b.pop = 0.01;
  else b.dead = true;
}

/**
 * Fini, au frigo (D-028) : vers toi ou sur le côté, c'est pareil. Le frais disparaît ; une réserve repart en verre
 * vide vers le magasin, sauf si elle est déjà sur la liste. Laisse une ombre à (x, y) pour annuler.
 */
function finishBubble(
  field: Field,
  index: number,
  x: number,
  y: number,
  fade: boolean,
): void {
  "worklet";
  const b = field.bubbles[index]!;
  const prev = memoryOf(b);
  field.ghost = { index, x, y, at: field.time, spawned: [], prev };
  const dup = b.isReserve ? listedIndex(field, b) : -1;
  if (b.isReserve && dup < 0) {
    b.state = "buy";
    b.quantity = 0;
    b.daysLeft = 0;
    placeAtHome(field, b);
    push(field, { kind: "emptied", index });
    return;
  }
  if (dup >= 0) field.bubbles[dup]!.jiggle = 1;
  vanish(b, fade);
  push(field, { kind: "finished", index });
}

/** Enlever une bulle (lancer de côté, ou TalkBack) : finie au frigo, retirée de la liste au magasin. */
export function removeBubble(
  field: Field,
  index: number,
  x: number,
  y: number,
  fade: boolean,
): void {
  "worklet";
  const b = field.bubbles[index]!;
  b.thrown = false;
  b.dragged = false;
  if (b.state === "have") {
    finishBubble(field, index, x, y, fade);
    return;
  }
  field.ghost = {
    index,
    x,
    y,
    at: field.time,
    spawned: [],
    prev: memoryOf(b),
  };
  vanish(b, fade);
  push(field, { kind: "removed", index });
}

/** Jours avant l'échéance d'une course rangée : la durée de son rayon (D-031) ; sans date pour le non-alimentaire. */
export function stowDays(aisle: AisleId): number {
  "worklet";
  const days = SHELF_LIFE_DAYS[aisle];
  return days > 0 ? days : FRESHNESS.noDateDays;
}

/**
 * Une course achetée se range chez toi, à l'endroit de son produit (D-069), avec la conservation de son produit
 * (D-089), sinon celle de son rayon.
 */
function stowBubble(b: Bubble): void {
  "worklet";
  b.state = "have";
  b.quantity = FULL;
  b.daysLeft = b.shelfDays ?? stowDays(b.aisle);
}

/** L'agent reçoit une bulle : il rebondit, et son onde bouscule les bulles proches. */
function agentGulp(field: Field, index: number, x: number, y: number): void {
  "worklet";
  push(field, { kind: "absorbed", index });
  if (field.calm) return;
  const br = PHYSICS.agent;
  field.agent.velocity += br.kick;
  field.bubbles.forEach((c) => {
    if (!isAlive(c) || pageOf(c.state) !== field.page) return;
    const dx = c.x - x;
    const dy = c.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= br.waveRadius) return;
    const wave = (1 - d / br.waveRadius) * br.wavePush;
    c.vx += (dx / d) * wave;
    c.vy += (dy / d) * wave;
    c.jiggle = Math.max(c.jiggle, 1 - d / br.waveRadius);
  });
}

/** L'agent a reçu la bulle : finie au frigo, achetée et rangée au magasin (D-027 à D-029). */
function arriveToYou(field: Field, index: number): void {
  "worklet";
  const b = field.bubbles[index]!;
  b.toYou = false;
  b.dragged = false;
  agentGulp(field, index, b.x, b.y);
  if (b.state === "have") {
    finishBubble(field, index, b.originX, b.originY, false);
    return;
  }
  const prev = memoryOf(b);
  field.ghost = {
    index,
    x: b.originX,
    y: b.originY,
    at: field.time,
    spawned: [],
    prev,
  };
  stowBubble(b);
  placeAtHome(field, b);
  push(field, { kind: "bought", index });
}

/** Facteur d'un lissage exponentiel calé sur 60 Hz, corrigé pour un pas de temps quelconque. */
function lerpFactor(perFrame: number, s: number): number {
  "worklet";
  return 1 - (1 - perFrame) ** s;
}

/**
 * Avance le champ de `dtMs` millisecondes. Renvoie l'énergie cinétique moyenne (px²/image à 60 Hz),
 * utile pour décider de la mise en pause.
 */
export function stepField(field: Field, dtMs: number): number {
  "worklet";
  const s = Math.min(dtMs, PHYSICS.frameMs * 4) / PHYSICS.frameMs;
  field.time += dtMs;
  const B = field.bubbles;

  // Bande des deux pages et feuille.
  const target = -field.page * FRAME.width;
  if (!field.pagerDragging)
    field.offset +=
      (target - field.offset) * lerpFactor(PHYSICS.pagerSpring, s);
  if (field.leaving)
    field.pull +=
      (FRAME.height - field.pull) * lerpFactor(PHYSICS.leaveSpring, s);
  else if (!field.pullDragging)
    field.pull += (0 - field.pull) * lerpFactor(PHYSICS.pullSpring, s);

  if (field.ghost && field.time - field.ghost.at > MOTION.dur.ghost)
    field.ghost = null;
  stepNavSeed(field.seed, dtMs, field.calm);

  // Agent : ressort amorti vers son gonflement cible (une bulle le survole ou s'en approche).
  let approaching = field.agent.hover || field.agent.open;
  B.forEach((b) => {
    if (b.toYou) approaching = true;
  });
  const agentTarget = approaching ? PHYSICS.agent.hover : 0;
  const br = field.agent;
  const thinkTarget = br.thinking ? 1 : 0;
  br.think = field.calm
    ? thinkTarget
    : br.think + (thinkTarget - br.think) * Math.min(1, AGENT_THINK.ease * s);
  if (field.calm) {
    br.swell = agentTarget;
    br.velocity = 0;
  } else {
    br.velocity +=
      ((agentTarget - br.swell) * PHYSICS.agent.stiffness -
        br.velocity * PHYSICS.agent.friction) *
      s;
    br.swell += br.velocity * s;
  }

  // Tas : rayon cible, places en phyllotaxie, étiquette.
  field.pools.forEach((pool, poolIndex) => {
    let area = 0;
    let count = 0;
    let left = 0;
    let sumX = 0;
    let top = Number.POSITIVE_INFINITY;
    let settled = 0;
    const members: number[] = [];
    B.forEach((b, i) => {
      if (!isAlive(b) || homePoolOf(field, b) !== poolIndex) return;
      members.push(i);
      const r = b.r * takenScale(b) + PHYSICS.pool.bubblePad;
      area += r * r;
      count++;
      if (b.state !== "taken") left++;
      if (!b.dragged) {
        settled++;
        sumX += b.x;
        top = Math.min(top, b.y - b.r * b.scale * takenScale(b));
      }
    });
    const radiusTarget = count
      ? Math.min(
          pool.max,
          Math.max(
            PHYSICS.pool.min,
            Math.sqrt(area) * PHYSICS.pool.gain + PHYSICS.pool.pad,
          ),
        )
      : PHYSICS.pool.empty;
    pool.radius +=
      (radiusTarget - pool.radius) * lerpFactor(PHYSICS.poolRadiusLerp, s);
    pool.count = count;
    pool.left = left;

    // Places : chaque bande occupe une plage de la spirale, et une bulle garde la sienne tant qu'elle y est (D-101).
    const starts = [0, 0, 0];
    members.forEach((bi) => {
      for (let k = band(B[bi]!) + 1; k < BANDS; k++) starts[k]!++;
    });
    const endOf = (k: number): number =>
      k + 1 < BANDS ? starts[k + 1]! : members.length;
    const used: boolean[] = [];
    const homeless: number[] = [];
    members.forEach((bi) => {
      const b = B[bi]!;
      const k = band(b);
      if (b.slot >= starts[k]! && b.slot < endOf(k) && !used[b.slot]) {
        used[b.slot] = true;
        return;
      }
      homeless.push(bi);
    });
    homeless.sort((a, b) => rank(B[a]!) - rank(B[b]!) || a - b);
    // Un trou se referme de proche en proche : la voisine la plus proche, plus loin dans la spirale, y glisse, et
    // ainsi de suite jusqu'à une bulle sans place. Celles qui arrivent comblent les trous dans l'ordre du tas.
    const pick = (k: number, hole: number): number => {
      let best = -1;
      let bestDistance = Number.POSITIVE_INFINITY;
      members.forEach((bi) => {
        const b = B[bi]!;
        if (band(b) !== k) return;
        if (homeless.includes(bi) ? b.slot < 0 : b.slot <= hole) return;
        const angle = hole * PHYSICS.phyllotaxisAngle;
        const ring = ringOf(pool, b, hole);
        const d = Math.hypot(
          pool.x + Math.cos(angle) * ring - b.x,
          pool.y + PHYSICS.homeOffsetY + Math.sin(angle) * ring - b.y,
        );
        if (d < bestDistance) {
          bestDistance = d;
          best = bi;
        }
      });
      return best >= 0
        ? best
        : (homeless.find((bi) => band(B[bi]!) === k) ?? -1);
    };
    for (let k = 0; k < BANDS && homeless.length; k++) {
      for (let h = starts[k]!; h < endOf(k); h++) {
        if (used[h]) continue;
        used[h] = true;
        let hole = h;
        while (hole >= 0) {
          const bi = pick(k, hole);
          if (bi < 0) break;
          const b = B[bi]!;
          const lost = homeless.indexOf(bi);
          const left = b.slot;
          b.slot = hole;
          if (lost >= 0) {
            homeless.splice(lost, 1);
            hole = -1;
          } else hole = left;
        }
      }
    }
    members.forEach((bi) => {
      const b = B[bi]!;
      if (b.dragged) return;
      const wobble = field.calm
        ? 0
        : Math.sin(field.time * PHYSICS.wobbleSpeed + b.phase) *
          PHYSICS.wobbleAngle;
      const angle = b.slot * PHYSICS.phyllotaxisAngle + wobble;
      const ring = ringOf(pool, b, b.slot);
      const hx = pool.x + Math.cos(angle) * ring;
      const hy = pool.y + PHYSICS.homeOffsetY + Math.sin(angle) * ring;
      const far = Math.hypot(hx - b.x, hy - b.y) > PHYSICS.farDistance;
      const k2 = (far ? PHYSICS.homingFar : PHYSICS.homing) * s;
      b.vx += (hx - b.x) * k2;
      b.vy += (hy - b.y) * k2;
    });

    if (settled) {
      const l = lerpFactor(PHYSICS.labelLerp, s);
      pool.labelX += (sumX / settled - pool.labelX) * l;
      pool.labelY += (top - pool.labelY) * l;
    }
  });

  // Bulles : jetées, dissoutes, croissance, remplissage.
  B.forEach((b, i) => {
    if (b.dead) return;
    if (b.thrown) {
      b.x += b.vx * s;
      b.y += b.vy * s;
      const drag = PHYSICS.thrownDrag ** s;
      b.vx *= drag;
      b.vy *= drag;
      const left = pageOf(b.state) * FRAME.width;
      const out =
        b.x < left - PHYSICS.offscreenMargin ||
        b.x > left + FRAME.width + PHYSICS.offscreenMargin ||
        b.y < -PHYSICS.offscreenMargin ||
        b.y > FRAME.height + PHYSICS.offscreenMargin;
      if (out || field.time - b.thrownAt > PHYSICS.thrownMaxMs)
        removeBubble(field, i, b.originX, b.originY, false);
      return;
    }
    if (b.toYou) {
      const tx = FRAME.width / 2 + pageOf(b.state) * FRAME.width;
      const ty = field.height - PHYSICS.agent.fromBottom;
      const damping = PHYSICS.toYou.damping ** s;
      b.vx = (b.vx + (tx - b.x) * PHYSICS.toYou.pull * s) * damping;
      b.vy = (b.vy + (ty - b.y) * PHYSICS.toYou.pull * s) * damping;
      b.x += b.vx * s;
      b.y += b.vy * s;
      b.scale +=
        (PHYSICS.toYou.minScale - b.scale) *
        lerpFactor(PHYSICS.toYou.shrink, s);
      if (
        Math.hypot(tx - b.x, ty - b.y) < PHYSICS.toYou.arrive ||
        field.time - b.toYouAt > PHYSICS.toYou.maxMs
      )
        arriveToYou(field, i);
      return;
    }
    if (b.pop > 0) {
      b.pop += PHYSICS.popStep * s;
      if (b.pop >= 1) {
        b.dead = true;
        b.pop = 0;
      }
      return;
    }
    b.scale += (1 - b.scale) * lerpFactor(PHYSICS.growLerp, s);
    b.jiggleT += PHYSICS.jiggleStep * s;
    b.jiggle *= PHYSICS.jiggleDecay ** s;
    b.r += (radiusOf(b) - b.r) * lerpFactor(PHYSICS.radiusLerp, s);
    b.fill += (levelOf(b) - b.fill) * lerpFactor(PHYSICS.fillLerp, s);
  });

  // Secousse du téléphone : par inertie, chaque bulle part à l'opposé, un peu différemment des autres
  // (taille et tempérament propre), d'où les chocs. Les petites bulles réagissent plus que les grosses.
  const jx = field.jolt.x;
  const jy = field.jolt.y;
  if (jx !== 0 || jy !== 0) {
    B.forEach((b) => {
      if (!isAlive(b) || b.dragged) return;
      const temper =
        1 - PHYSICS.jolt.spread / 2 + PHYSICS.jolt.spread * seeded(b.id + 11);
      const k =
        PHYSICS.jolt.gain *
        temper *
        (PHYSICS.bubble.glass / Math.max(b.r, 1)) *
        s;
      b.vx += jx * k;
      b.vy += jy * k;
    });
  }

  // Collisions entre bulles d'une même page : petit écart dans un tas, grand écart entre tas.
  const n = B.length;
  for (let i = 0; i < n; i++) {
    const a = B[i]!;
    if (!isAlive(a)) continue;
    for (let j = i + 1; j < n; j++) {
      const c = B[j]!;
      if (!isAlive(c) || pageOf(c.state) !== pageOf(a.state)) continue;
      const same = groupOf(c) === groupOf(a);
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const rule = same ? PHYSICS.collideSameAisle : PHYSICS.collideOtherAisle;
      const min =
        a.r * a.scale * takenScale(a) +
        c.r * c.scale * takenScale(c) +
        rule.gap;
      if (d >= min) continue;
      const f = (min - d) * rule.k * s;
      const nx = dx / d;
      const ny = dy / d;
      // Un choc, c'est deux bulles qui se rentrent dedans : la vitesse de rapprochement les fait vibrer (D-024).
      const closing = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
      if (closing > PHYSICS.jolt.impactSpeed) {
        const shake = Math.min(1, closing * PHYSICS.jolt.impactJiggle);
        // Le sens ne change que pour une bulle presque immobile : sinon sa forme sauterait d'un axe à l'autre.
        const angle = Math.atan2(ny, nx);
        if (a.jiggle < JIGGLE_REAIM) a.jiggleAngle = angle;
        if (c.jiggle < JIGGLE_REAIM) c.jiggleAngle = angle;
        if (shake > a.jiggle) a.jiggle = shake;
        if (shake > c.jiggle) c.jiggle = shake;
      }
      if (!a.dragged) {
        a.vx -= nx * f;
        a.vy -= ny * f;
      }
      if (!c.dragged) {
        c.vx += nx * f;
        c.vy += ny * f;
      }
    }
  }

  // Intégration et amortissement.
  let energy = 0;
  let moving = 0;
  const damping = PHYSICS.damping ** s;
  B.forEach((b) => {
    if (!isAlive(b) || b.dragged) return;
    b.vx *= damping;
    b.vy *= damping;
    b.x += b.vx * s;
    b.y += b.vy * s;
    energy += b.vx * b.vx + b.vy * b.vy;
    moving++;
  });
  return moving ? energy / moving : 0;
}

/**
 * Ce qui empêche le champ d'être posé (vide s'il l'est), lu par le banc de chauffe : un code technique constant (rien
 * n'est alloué à chaque image), jamais montré hors du banc.
 */
export function restBlocker(field: Field, energy: number): string {
  "worklet";
  if (energy > PHYSICS.restEnergy) return "energy";
  if (field.ghost || field.leaving || field.pagerDragging || field.pullDragging)
    return "gesture";
  if (!isNavSeedAtRest(field.seed)) return "seed";
  if (
    field.agent.hover ||
    (field.agent.thinking && !field.calm) ||
    (field.agent.listening && !field.calm) ||
    Math.abs(field.agent.think - (field.agent.thinking ? 1 : 0)) >
      PHYSICS.restEpsilon ||
    Math.abs(field.agent.swell - (field.agent.open ? PHYSICS.agent.hover : 0)) >
      PHYSICS.restEpsilon ||
    Math.abs(field.agent.velocity) > PHYSICS.restEpsilon
  )
    return "agent";
  if (
    Math.abs(field.offset + field.page * FRAME.width) > 0.5 ||
    Math.abs(field.pull) > 0.5
  )
    return "page";
  for (let i = 0; i < field.bubbles.length; i++) {
    const b = field.bubbles[i]!;
    if (b.dead) continue;
    if (b.thrown || b.toYou || b.pop > 0 || b.dragged) return "bubble moving";
    if (Math.abs(levelOf(b) - b.fill) > PHYSICS.restEpsilon)
      return "bubble fill";
    if (
      Math.abs(1 - b.scale) > PHYSICS.restEpsilon ||
      Math.abs(radiusOf(b) - b.r) > PHYSICS.restEpsilon * 10
    )
      return "bubble size";
    if (b.jiggle > PHYSICS.restEpsilon) return "bubble jiggle";
  }
  return "";
}

/** Vrai quand plus rien ne bouge visiblement : on peut arrêter la boucle d'images. */
export function isSettled(field: Field, energy: number): boolean {
  "worklet";
  return restBlocker(field, energy) === "";
}

// ---------- actions ----------

/** Bulle sous le doigt (coordonnées de la bande des deux pages), la plus haute d'abord. `minRadius` : zone de 48 dp. */
export function hitBubble(
  field: Field,
  x: number,
  y: number,
  minRadius: number,
): number {
  "worklet";
  for (let i = field.bubbles.length - 1; i >= 0; i--) {
    const b = field.bubbles[i]!;
    if (!isAlive(b) || pageOf(b.state) !== field.page) continue;
    const reach = Math.max(minRadius, b.r * b.scale * takenScale(b));
    if (Math.hypot(x - b.x, y - b.y) <= reach) return i;
  }
  return -1;
}

export function hitGhost(
  field: Field,
  x: number,
  y: number,
  minRadius: number,
): boolean {
  "worklet";
  const g = field.ghost;
  return (
    !!g &&
    Math.hypot(x - g.x, y - g.y) <= Math.max(minRadius, GESTURES.ghostSize / 2)
  );
}

export function spawnBubble(
  field: Field,
  item: FieldItem,
  x: number,
  y: number,
): number {
  "worklet";
  const index = field.bubbles.length;
  field.bubbles.push(makeBubble(item, index, x, y));
  return index;
}

/**
 * Une bulle naît de l'agent (ajout au clavier) et file vers son tas ; l'agent rebondit. Renvoie son index.
 */
export function fromAgent(field: Field, item: FieldItem): number {
  "worklet";
  const x = FRAME.width / 2 + field.page * FRAME.width;
  const y = field.height - PHYSICS.agent.fromBottom;
  const index = spawnBubble(field, item, x, y);
  field.bubbles[index]!.jiggle = 1;
  if (!field.calm) field.agent.velocity += PHYSICS.agent.kick;
  return index;
}

/**
 * Une bulle prend l'état voulu (D-080) : une bulle qui change de page (de la liste à chez toi, ou l'inverse) ressort
 * de l'agent pour rejoindre son tas ; une bulle qui reste sur sa page change sur place.
 */
function updateBubble(field: Field, index: number, item: FieldItem): void {
  "worklet";
  const b = field.bubbles[index]!;
  const moved = (b.state === "have") !== (item.state === "have");
  b.catalogKey = item.catalogKey;
  b.state = item.state;
  b.aisle = item.aisle;
  b.place = item.place;
  b.staple = item.staple;
  b.color = item.color;
  b.quantity = item.quantity;
  b.daysLeft = item.daysLeft;
  b.shelfDays = item.shelfDays;
  b.isReserve = item.isReserve;
  b.jiggle = 1;
  if (!moved) return;
  b.x = FRAME.width / 2 + field.page * FRAME.width;
  b.y = field.height - PHYSICS.agent.fromBottom;
  b.vx = 0;
  b.vy = 0;
  b.scale = 0.3;
  if (!field.calm) field.agent.velocity += PHYSICS.agent.kick;
}

/** Une partie de ligne sur ses bulles : la première prend l'état voulu, les autres se dissolvent (D-165). */
function showPart(
  field: Field,
  indices: readonly number[],
  item: FieldItem | null,
): void {
  "worklet";
  indices.forEach((index, n) => {
    if (item && n === 0) updateBubble(field, index, item);
    else vanish(field.bubbles[index]!, true);
  });
  if (item && indices.length === 0) fromAgent(field, item);
}

/**
 * Une ligne montrée sur la matière (D-080, D-164) : `home` et `list` sont ses deux bulles telles qu'elles doivent
 * être, `null` pour une partie absente. Chaque partie reprend une bulle vivante du produit sur sa page ; sinon la
 * bulle de l'autre page dont la ligne n'a plus besoin (le produit nommé chez toi quitte la liste, D-069 ; une
 * réserve finie y repart) ; sinon elle naît de l'agent. Une bulle en trop se dissout : un deuxième paquet rangé se
 * fond dans le premier (D-165) ; `keep` est la bulle qui reste. `products` : la clé du produit, et celle d'un mot
 * tapé hors ligne qui l'est devenu. Sert aussi à la goutte de retour (D-082).
 */
export function showProduct(
  field: Field,
  products: readonly string[],
  home: FieldItem | null,
  list: FieldItem | null,
  keep: string,
): void {
  "worklet";
  const homes: number[] = [];
  const lists: number[] = [];
  field.bubbles.forEach((b, index) => {
    if (!isAlive(b) || !products.includes(productOf(b))) return;
    const part = b.state === "have" ? homes : lists;
    if (b.key === keep) part.unshift(index);
    else part.push(index);
  });
  if (home && homes.length === 0 && !list && lists.length > 0)
    homes.push(lists.shift()!);
  if (list && lists.length === 0 && !home && homes.length > 0)
    lists.push(homes.shift()!);
  showPart(field, homes, home);
  showPart(field, lists, list);
}

/** Toucher : chez toi, dire d'où il le sait ; au magasin, mettre dans le panier ou l'en ressortir. */
export function tapBubble(field: Field, index: number): void {
  "worklet";
  const b = field.bubbles[index];
  if (!b || !isAlive(b)) return;
  b.jiggle = 1;
  if (b.state === "have") {
    push(field, { kind: "info", index });
    return;
  }
  if (b.state === "taken") {
    b.state = "buy";
    push(field, { kind: "untaken", index });
    return;
  }
  b.state = "taken";
  push(field, { kind: "taken", index });
}

/** Une bulle de verre vide se détache et part vers le magasin. Renvoie l'index créé, ou -1 si déjà listé. */
export function rebuyBubble(field: Field, index: number): number {
  "worklet";
  const b = field.bubbles[index];
  if (!b) return -1;
  const dup = listedIndex(field, b);
  if (dup >= 0) {
    field.bubbles[dup]!.jiggle = 1;
    push(field, { kind: "alreadyListed", index });
    return -1;
  }
  b.jiggle = 1;
  const created = spawnBubble(
    field,
    {
      key: `${b.key}-re${field.bubbles.length}`,
      catalogKey: b.catalogKey,
      aisle: b.aisle,
      place: b.place,
      staple: b.staple,
      state: "buy",
      color: b.color,
      quantity: 0,
      daysLeft: 0,
      shelfDays: b.shelfDays,
      isReserve: b.isReserve,
    },
    b.x,
    b.y,
  );
  push(field, { kind: "rebuy", index, spawned: created });
  return created;
}

/** Maintenir : au frigo, à racheter ; au magasin, pourquoi c'est sur la liste. */
export function holdBubble(field: Field, index: number): void {
  "worklet";
  const b = field.bubbles[index];
  if (!b || !isAlive(b)) return;
  if (b.state === "have") {
    rebuyBubble(field, index);
    return;
  }
  b.jiggle = 1;
  push(field, { kind: "why", index });
}

/** Lancer de côté (jamais vers le bas : c'est l'agent ou le retour) : la bulle file hors de l'écran. Vitesses en px/ms. */
export function throwBubble(
  field: Field,
  index: number,
  vx: number,
  vy: number,
  originX: number,
  originY: number,
): boolean {
  "worklet";
  const speed = Math.hypot(vx, vy);
  const downward = vy > 0 && vy > Math.abs(vx);
  if (speed <= GESTURES.flickSpeed || downward) return false;
  const b = field.bubbles[index]!;
  const gain =
    Math.max(PHYSICS.thrownMinSpeed, speed * PHYSICS.thrownSpeedGain) / speed;
  b.thrown = true;
  b.dragged = false;
  b.thrownAt = field.time;
  b.originX = originX;
  b.originY = originY;
  b.vx = vx * gain;
  b.vy = vy * gain;
  return true;
}

/** Centre de l'agent sur la page courante (coordonnées de la bande des deux pages). */
function agentX(field: Field): number {
  "worklet";
  return FRAME.width / 2 + field.page * FRAME.width;
}

/** Le point (x, y) est dans la zone de l'agent, en bas de la page courante (D-026). */
export function inAgent(field: Field, x: number, y: number): boolean {
  "worklet";
  return (
    y >= field.height - GESTURES.agentDropHeight &&
    Math.abs(x - agentX(field)) <= GESTURES.agentHalfWidth
  );
}

/** Un lancer parti de (x, y) à (vx, vy) px/ms vise l'agent : sa trajectoire coupe la zone de l'agent. */
export function aimsAtAgent(
  field: Field,
  x: number,
  y: number,
  vx: number,
  vy: number,
): boolean {
  "worklet";
  if (vy <= 0 || Math.hypot(vx, vy) <= GESTURES.flickSpeed) return false;
  const targetY = field.height - GESTURES.agentDropHeight / 2;
  if (y >= targetY) return inAgent(field, x, y);
  const xAt = x + (vx * (targetY - y)) / vy;
  return Math.abs(xAt - agentX(field)) <= GESTURES.agentHalfWidth;
}

/**
 * Amener une bulle vers toi (D-026) : l'agent l'aspire, puis elle est finie (frigo) ou achetée et rangée
 * (magasin). (vx, vy) en px/ms : l'élan du lancer, nul pour un dépôt. (originX, originY) : où laisser l'ombre.
 */
export function sendToYou(
  field: Field,
  index: number,
  vx: number,
  vy: number,
  originX: number,
  originY: number,
): void {
  "worklet";
  const b = field.bubbles[index];
  if (!b || !isAlive(b)) return;
  b.toYou = true;
  b.toYouAt = field.time;
  b.dragged = false;
  b.originX = originX;
  b.originY = originY;
  b.vx = vx * PHYSICS.frameMs;
  b.vy = vy * PHYSICS.frameMs;
}

/** Toucher l'ombre en pointillés : la bulle revient telle qu'elle était, à l'endroit d'où elle est partie. */
export function reviveGhost(field: Field): void {
  "worklet";
  const g = field.ghost;
  if (!g) return;
  const b = field.bubbles[g.index]!;
  b.dead = false;
  b.pop = 0;
  b.thrown = false;
  b.toYou = false;
  b.state = g.prev.state;
  b.aisle = g.prev.aisle;
  b.quantity = g.prev.quantity;
  b.daysLeft = g.prev.daysLeft;
  b.x = g.x;
  b.y = g.y;
  b.vx = 0;
  b.vy = 0;
  b.scale = 0.3;
  b.jiggle = 1;
  g.spawned.forEach((j) => {
    const spawned = field.bubbles[j];
    if (spawned) spawned.pop = 0.01;
  });
  field.ghost = null;
  push(field, { kind: "revived", index: g.index });
}

/**
 * La bulle change de rayon, au magasin seulement : chez toi, l'endroit est celui du produit, que l'agent corrige
 * (D-069). Renvoie faux sinon.
 */
export function recatTo(field: Field, index: number, aisle: AisleId): boolean {
  "worklet";
  const b = field.bubbles[index];
  if (!b || !isAlive(b) || b.aisle === aisle || b.state === "have")
    return false;
  if (findPool(field, 1, aisle) < 0) return false;
  b.aisle = aisle;
  b.jiggle = 1;
  push(field, { kind: "recat", index, aisle, page: 1 });
  return true;
}

/**
 * Chez toi, la bulle change d'endroit (D-162, modifie D-069) : l'endroit est celui du produit, alors toutes ses
 * bulles chez toi le suivent. Refusé pour un mot qui n'est pas encore un produit. Renvoie faux sinon.
 */
export function placeTo(field: Field, index: number, place: PlaceId): boolean {
  "worklet";
  const b = field.bubbles[index];
  if (!b || !isAlive(b) || b.state !== "have" || b.place === place)
    return false;
  const product = b.catalogKey;
  if (!product || findPool(field, 0, place) < 0) return false;
  field.bubbles.forEach((c) => {
    if (!isAlive(c) || c.state !== "have" || c.catalogKey !== product) return;
    c.place = place;
    c.jiggle = 1;
  });
  push(field, { kind: "placed", index, place });
  return true;
}

/** Déposer sur un autre tas : au magasin, la bulle change de rayon ; chez toi, son produit change d'endroit. */
export function recatBubble(
  field: Field,
  index: number,
  x: number,
  y: number,
): boolean {
  "worklet";
  const b = field.bubbles[index]!;
  const page = pageOf(b.state);
  const own = groupOf(b);
  for (let i = 0; i < field.pools.length; i++) {
    const p = field.pools[i]!;
    if (p.page !== page || p.group === own) continue;
    if (
      Math.hypot(x - p.x, y - p.y) <
      Math.max(GESTURES.recatRadiusMin, p.radius + GESTURES.recatRadiusPad)
    )
      return page === 0
        ? placeTo(field, index, p.group as PlaceId)
        : recatTo(field, index, p.group as AisleId);
  }
  return false;
}

/**
 * Bulle lâchée après un glissé, à sa position actuelle, avec la vitesse du doigt (px/ms). Dans l'ordre : déposée sur
 * l'agent, déposée sur un autre tas (lâchée lentement : un lancer qui finit au-dessus d'un tas reste un lancer),
 * lancée vers l'agent, lancée sur le côté ; sinon elle rentre dans son tas.
 */
export function releaseBubble(
  field: Field,
  index: number,
  vx: number,
  vy: number,
  originX: number,
  originY: number,
): Release {
  "worklet";
  const b = field.bubbles[index]!;
  b.dragged = false;
  if (inAgent(field, b.x, b.y)) {
    sendToYou(field, index, 0, 0, originX, originY);
    return "toYou";
  }
  const dropped = Math.hypot(vx, vy) <= GESTURES.flickSpeed;
  if (dropped && recatBubble(field, index, b.x, b.y)) return "recat";
  if (aimsAtAgent(field, b.x, b.y, vx, vy)) {
    sendToYou(field, index, vx, vy, originX, originY);
    return "toYou";
  }
  if (throwBubble(field, index, vx, vy, originX, originY)) {
    push(field, { kind: "thrown", index });
    return "thrown";
  }
  return "none";
}

/**
 * Tout le panier se range d'un coup. Plus appelé en changeant de page (D-027) : gardé pour l'intention « j'ai fini
 * mes courses » de la Phase 4.
 */
export function stowTaken(field: Field): number {
  "worklet";
  let count = 0;
  field.bubbles.forEach((b) => {
    if (!isAlive(b) || b.state !== "taken") return;
    count++;
    stowBubble(b);
  });
  if (count) push(field, { kind: "stowed", count });
  return count;
}

/** Changer de page ne range rien (D-027) : les bulles du panier attendent qu'on les amène vers soi. */
export function goToPage(field: Field, page: Page): void {
  "worklet";
  if (page === field.page) return;
  field.page = page;
  push(field, { kind: "page", page });
}

/** Un glissé parti du vide : gauche-droite = pages, vers le bas = revenir. Null tant que l'axe n'est pas clair. */
export function voidDrag(dx: number, dy: number): "pager" | "pull" | null {
  "worklet";
  if (
    Math.abs(dx) > GESTURES.axisLock &&
    Math.abs(dx) > Math.abs(dy) * GESTURES.axisRatio
  )
    return "pager";
  if (dy > GESTURES.axisLock && dy > Math.abs(dx) * GESTURES.axisRatio)
    return "pull";
  return null;
}
