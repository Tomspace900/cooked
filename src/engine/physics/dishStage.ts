import { DISH, GESTURES, GOO_SPRING, MOTION, PHYSICS } from "@/design/tokens";
import {
  closeNavPortal,
  createNavSeed,
  dragNavSeed,
  hitNavSeed,
  type NavSeed,
  openCookPortal,
  openNavPortal,
  releaseNavSeed,
  stepNavSeed,
} from "./navSeed";

/**
 * Matière du plat : le noyau, ses satellites, les gouttes du frigo et les humeurs. Un seul modèle pour toutes : chaque
 * goutte a une cible (sa place, le doigt qui la tient, le centre du noyau qui l'aspire ou l'avale, sa sortie) et un
 * ressort l'y emmène ; les contacts entre gouttes n'agissent que sur les vitesses. Une nouvelle scène (deck changé)
 * déplace les gouttes de même clé, fait naître les nouvelles et rétrécir celles qui partent.
 *
 * Exception d'architecture : comme `field.ts`, ces fonctions MUTENT la scène sur le thread UI à chaque image ;
 * elles ne lisent ni horloge ni hasard (le temps est passé en paramètre) : même scène + mêmes entrées = même
 * résultat (testé dans __tests__/dishStage.test.ts).
 */

export type BlobRole = "core" | "satellite" | "mood" | "drop";

/** Un dégradé radial du remplissage, comme les couleurs d'une recette (centre et arrêts entre 0 et 1). */
export type BlobGradient = {
  x: number;
  y: number;
  stops: readonly { color: string; at: number }[];
};

/**
 * Une goutte d'ingrédient en verre, comme les bulles de chez toi : couleur du produit, niveau du liquide, à finir
 * vite (liseré orange et braise).
 */
export type BlobGlass = { color: string; fill: number; urgent: boolean };

/** Ce que l'écran demande pour une goutte : sa place, sa taille, son aspect. */
export type SceneBlob = {
  key: string;
  role: BlobRole;
  x: number;
  y: number;
  r: number;
  gradients: readonly BlobGradient[];
  /** Couleur du halo derrière la goutte. */
  glow: string;
  /** Goutte d'ingrédient : dessinée en verre (`gradients` et `glow` ne servent plus). */
  glass?: BlobGlass;
  /** Goutte d'un assemblage : lancée, elle part et l'écran la remplace (D-147). */
  throwable?: boolean;
};

export type StageBlob = SceneBlob & {
  /** Place et taille actuelles (la scène donne la cible). */
  cx: number;
  cy: number;
  cr: number;
  vx: number;
  vy: number;
  vr: number;
  /** 0..1 : s'efface en partant. */
  alpha: number;
  leaving: boolean;
  /** Tenue : sa cible est le doigt (`fx`, `fy`). */
  dragged: boolean;
  fx: number;
  fy: number;
  /**
   * Son passage dans le noyau : `through`, elle y est entrée (aspirée sous le doigt, ou lâchée sans effet) et le
   * traverse sans le heurter jusqu'à en être sortie ; `swallow`, il l'avale (humeur lâchée dedans).
   */
  entry: "none" | "through" | "swallow";
  /** Déphasage de la respiration (morph), stable par goutte. */
  phase: number;
};

type PointerMode = "none" | "blob" | "seed" | "agent" | "void" | "ghost";

export type DishPointer = {
  mode: PointerMode;
  key: string;
  startX: number;
  startY: number;
  downAt: number;
  moved: boolean;
  held: boolean;
  /** Vitesse lissée du doigt (px du cadre par ms), pour un lancer. */
  lastX: number;
  lastY: number;
  lastAt: number;
  vx: number;
  vy: number;
};

export type DishEvent =
  | { kind: "lift"; key: string }
  /** Une humeur ou un satellite tenu entre dans le noyau, qui l'aspire. */
  | { kind: "enter" }
  | { kind: "holdStart" }
  /** Toucher ou tirer vers le bas le noyau (D-056). */
  | { kind: "coreTap"; key: string }
  /** Le noyau tiré vers l'agent (D-122) ; sur des restes, « mangé » (D-135). */
  | { kind: "corePull"; key: string }
  /** Maintenir le noyau : la variante (D-051). */
  | { kind: "coreHold"; key: string }
  | { kind: "pushed"; key: string; dir: -1 | 1 }
  | { kind: "promote"; key: string }
  | { kind: "mood"; key: string }
  | { kind: "drop"; key: string }
  /** Une goutte d'assemblage lancée (D-147) : l'écran la remplace ; son ombre reste 5 s. */
  | { kind: "dropThrown"; key: string }
  /** L'ombre touchée : la goutte lancée revient. */
  | { kind: "ghost" }
  | { kind: "agent" }
  | { kind: "seedLift" }
  /** Toucher le point, ou le tirer au-delà de 90 px : le portail s'ouvre là où il est (D-057, `navSeed`). */
  | { kind: "portal" }
  /** Un changement de plat refusé : un minuteur tourne (D-122). */
  | { kind: "refused" };

export type DishStage = {
  blobs: StageBlob[];
  pointer: DishPointer;
  /** Anneau du maintien sur le noyau (0..1), 0 sans maintien. */
  hold: number;
  events: DishEvent[];
  /** Le point de chez toi ; portail ouvert = plus aucun geste jusqu'au retour sur le plat. */
  seed: NavSeed;
  /** Hauteur visible, en px du cadre (l'agent est en bas). */
  height: number;
  /** Mouvement réduit : les ressorts arrivent sans osciller. */
  calm: boolean;
  /** Un minuteur tourne : pousser le plat, faire entrer une humeur ou un satellite est refusé (D-122). */
  locked: boolean;
  /** L'ombre d'une goutte lancée (D-147), à sa place, 5 s ; `at` en ms epoch. */
  ghost: { x: number; y: number; at: number } | null;
};

const FADE_PER_FRAME = 0.08;
const GONE_RADIUS = 0.5;
const SETTLED_SPEED = 0.02;
const SETTLED_GAP = 0.3;
const SEED = 2.39996;
/** Lissage de la vitesse du doigt : la part gardée de l'ancienne à chaque mouvement. */
const VELOCITY_KEEP = 0.4;
/** Une goutte lancée file dans sa direction, sur cette durée (ms) de sa vitesse. */
const THROW_REACH = 420;
const FRAME_MS = 16;

export function createStage(height: number): DishStage {
  return {
    blobs: [],
    pointer: {
      mode: "none",
      key: "",
      startX: 0,
      startY: 0,
      downAt: 0,
      moved: false,
      held: false,
      lastX: 0,
      lastY: 0,
      lastAt: 0,
      vx: 0,
      vy: 0,
    },
    hold: 0,
    events: [],
    seed: createNavSeed(),
    height,
    calm: false,
    locked: false,
    ghost: null,
  };
}

/** Taille de naissance : une variante naît déjà grande au centre, le reste pousse depuis rien. */
function bornRadius(blob: SceneBlob): number {
  "worklet";
  return blob.role === "core" ? blob.r * DISH.bornScale : 0;
}

/**
 * Pose une nouvelle scène : les gouttes de même clé vont à leur nouvelle place, les nouvelles naissent, les
 * absentes rétrécissent sur place et s'effacent. Une goutte qui part déjà (plat poussé) garde sa trajectoire.
 */
export function setScene(stage: DishStage, scene: readonly SceneBlob[]): void {
  "worklet";
  const keys = scene.map((b) => b.key);
  stage.blobs.forEach((blob) => {
    if (!keys.includes(blob.key) && !blob.leaving) {
      blob.leaving = true;
      blob.r = 0;
      blob.x = blob.cx;
      blob.y = blob.cy;
    }
  });
  scene.forEach((next, i) => {
    const blob = stage.blobs.find((b) => b.key === next.key && !b.leaving);
    if (blob) {
      blob.role = next.role;
      blob.x = next.x;
      blob.y = next.y;
      blob.r = next.r;
      blob.gradients = next.gradients;
      blob.glow = next.glow;
      blob.glass = next.glass;
      blob.throwable = next.throwable;
      return;
    }
    stage.blobs.push({
      ...next,
      cx: next.x,
      cy: next.y,
      cr: bornRadius(next),
      vx: 0,
      vy: 0,
      vr: 0,
      alpha: 1,
      leaving: false,
      dragged: false,
      fx: next.x,
      fy: next.y,
      entry: "none",
      phase: (i * SEED) % (Math.PI * 2),
    });
  });
}

/** Ressort vers une cible, sur un axe (rayon compris) : `spring` au repos, `grab` sous le doigt. */
function springAxis(
  current: number,
  velocity: number,
  target: number,
  s: number,
  calm: boolean,
  spring: { stiffness: number; damping: number },
): [number, number] {
  "worklet";
  if (calm) return [target, 0];
  const v =
    (velocity + (target - current) * spring.stiffness * s) *
    spring.damping ** s;
  return [current + v * s, v];
}

const NO_JOLT = { x: 0, y: 0 };

function coreOf(stage: DishStage): StageBlob | undefined {
  "worklet";
  return stage.blobs.find((b) => b.role === "core" && !b.leaving);
}

/** Une humeur ou un satellite peut entrer dans le noyau : l'humeur y est avalée, le satellite devient le plat. */
function canEnter(blob: StageBlob): boolean {
  "worklet";
  return blob.role === "mood" || blob.role === "satellite";
}

/** Le doigt qui tient cette goutte est dans le noyau : il l'aspire. */
function fingerInCore(blob: StageBlob, core: StageBlob | undefined): boolean {
  "worklet";
  return (
    !!core &&
    blob.dragged &&
    canEnter(blob) &&
    Math.hypot(blob.fx - core.cx, blob.fy - core.cy) < core.cr
  );
}

function overlaps(a: StageBlob, b: StageBlob): boolean {
  "worklet";
  return Math.hypot(b.cx - a.cx, b.cy - a.cy) < a.cr + b.cr;
}

/**
 * Deux gouttes se heurtent, sauf une goutte d'ingrédient et le noyau où elle est accrochée (D-049), et le noyau et
 * une goutte qui y passe.
 */
function touches(a: StageBlob, b: StageBlob): boolean {
  "worklet";
  const core = a.role === "core" ? a : b.role === "core" ? b : null;
  if (!core) return true;
  const other = core === a ? b : a;
  return other.role !== "drop" && other.entry === "none";
}

/**
 * Une humeur entre dans le noyau, qui l'avale (son rayon donne un coup) : elle y rétrécit jusqu'à rien, et l'écran
 * change de plat à ce moment (`mood`).
 */
export function absorbMood(stage: DishStage, key: string): void {
  "worklet";
  const blob = stage.blobs.find((b) => b.key === key);
  if (!blob || blob.entry === "swallow") return;
  blob.dragged = false;
  blob.entry = "swallow";
  const core = coreOf(stage);
  if (core && !stage.calm) core.vr += DISH.gulpKick;
}

/**
 * Contacts : deux gouttes qui se chevauchent se repoussent, d'autant plus qu'elles se chevauchent (jusqu'à `reach`),
 * la plus grosse bouge moins (masse ∝ r²), et le choc les creuse un peu toutes les deux (leur rayon). Seules les
 * vitesses changent : les ressorts font le reste, pour toutes les gouttes, tenues ou non.
 */
function collide(stage: DishStage, s: number): void {
  "worklet";
  const { stiffness, reach, dent } = DISH.contact;
  const solid = stage.blobs.filter(
    (b) => !b.leaving && b.entry !== "swallow" && b.cr > GONE_RADIUS,
  );
  solid.forEach((a, i) => {
    solid.slice(i + 1).forEach((b) => {
      if (!touches(a, b)) return;
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const d = Math.hypot(dx, dy);
      const overlap = a.cr + b.cr - d;
      if (overlap <= 0 || d < 0.01) return;
      const force = Math.min(overlap, reach) * stiffness * s;
      const ma = a.cr * a.cr;
      const mb = b.cr * b.cr;
      const fa = (force * mb) / (ma + mb);
      const fb = (force * ma) / (ma + mb);
      a.vx -= (dx / d) * fa;
      a.vy -= (dy / d) * fa;
      b.vx += (dx / d) * fb;
      b.vy += (dy / d) * fb;
      a.vr -= fa * dent;
      b.vr -= fb * dent;
    });
  });
}

/**
 * Une image : entrées dans le noyau, contacts, secousse du téléphone (les petites gouttes ballottent plus, D-024),
 * un ressort vers sa cible pour chaque goutte, fin de l'avalement, gouttes parties retirées, anneau du maintien.
 * Renvoie l'énergie.
 */
export function stepStage(
  stage: DishStage,
  dtMs: number,
  now: number,
  jolt: { x: number; y: number } = NO_JOLT,
): number {
  "worklet";
  const s = Math.min(dtMs, PHYSICS.frameMs * 4) / PHYSICS.frameMs;
  let energy = 0;
  const core = coreOf(stage);
  stage.blobs.forEach((blob) => {
    if (blob.entry !== "none" || !fingerInCore(blob, core)) return;
    blob.entry = "through";
    stage.events.push({ kind: "enter" });
    // Le noyau l'aspire d'une première gorgée.
    if (core && !stage.calm) core.vr += DISH.gulpKick;
  });
  if (!stage.calm) collide(stage, s);
  stage.blobs.forEach((blob) => {
    if (!blob.dragged && !stage.calm && blob.r > 0) {
      const reach = Math.min(3, GOO_SPRING.refRadius / blob.r);
      blob.vx += jolt.x * GOO_SPRING.gain * reach * s;
      blob.vy += jolt.y * GOO_SPRING.gain * reach * s;
    }
    // Plus de noyau pour l'avaler (plat poussé) : elle rentre chez elle.
    if (blob.entry === "swallow" && !core) blob.entry = "none";
    // La cible : le centre du noyau qui l'avale ou l'aspire, le doigt qui la tient, sinon sa place. Une goutte
    // d'ingrédient est accrochée au noyau (D-049) : sa place suit le noyau qu'on tire, elle ne le traverse pas.
    const swallow = blob.entry === "swallow";
    const sucked = swallow || fingerInCore(blob, core);
    const hung = blob.role === "drop" && core;
    const px = hung ? blob.x + core.cx - core.x : blob.x;
    const py = hung ? blob.y + core.cy - core.y : blob.y;
    const tx = sucked && core ? core.cx : blob.dragged ? blob.fx : px;
    const ty = sucked && core ? core.cy : blob.dragged ? blob.fy : py;
    const tr = swallow ? 0 : sucked ? blob.r * DISH.suckScale : blob.r;
    const spring = blob.dragged ? DISH.grab : DISH.spring;
    [blob.cx, blob.vx] = springAxis(
      blob.cx,
      blob.vx,
      tx,
      s,
      stage.calm,
      spring,
    );
    [blob.cy, blob.vy] = springAxis(
      blob.cy,
      blob.vy,
      ty,
      s,
      stage.calm,
      spring,
    );
    [blob.cr, blob.vr] = springAxis(
      blob.cr,
      blob.vr,
      tr,
      s,
      stage.calm,
      spring,
    );
    if (swallow && blob.cr < GONE_RADIUS && !blob.leaving) {
      // Avalée : le plat change, et elle renaît à sa place, depuis rien.
      stage.events.push({ kind: "mood", key: blob.key });
      blob.entry = "none";
      blob.cx = blob.x;
      blob.cy = blob.y;
      blob.cr = 0;
      blob.vx = 0;
      blob.vy = 0;
      blob.vr = 0;
    }
    // Sortie du noyau qu'elle traversait (ou devenue le noyau) : elle heurte de nouveau.
    if (
      blob.entry === "through" &&
      !blob.dragged &&
      (!core || core === blob || !overlaps(blob, core))
    )
      blob.entry = "none";
    if (blob.leaving) blob.alpha = Math.max(0, blob.alpha - FADE_PER_FRAME * s);
    energy +=
      Math.abs(blob.vx) +
      Math.abs(blob.vy) +
      Math.abs(blob.vr) +
      (blob.leaving || blob.entry !== "none" ? 1 : 0) +
      (Math.abs(blob.cx - blob.x) > SETTLED_GAP ? 1 : 0) +
      (Math.abs(blob.cy - blob.y) > SETTLED_GAP ? 1 : 0) +
      (Math.abs(blob.cr - blob.r) > SETTLED_GAP ? 1 : 0);
  });
  energy += stepNavSeed(stage.seed, dtMs, stage.calm);

  const gone = (b: StageBlob) =>
    b.leaving && (b.alpha <= 0 || b.cr < GONE_RADIUS);
  if (stage.blobs.some(gone)) stage.blobs = stage.blobs.filter((b) => !gone(b));

  const p = stage.pointer;
  const touched = stage.blobs.find((b) => b.key === p.key);
  if (p.mode === "blob" && touched?.role === "core" && !p.moved && !p.held) {
    const elapsed = now - p.downAt;
    const progress =
      (elapsed - GESTURES.holdRingDelay) /
      (GESTURES.holdCore - GESTURES.holdRingDelay);
    if (elapsed >= GESTURES.holdCore) {
      p.held = true;
      stage.hold = 0;
      stage.events.push({ kind: "coreHold", key: p.key });
    } else if (progress > 0) {
      if (stage.hold === 0) stage.events.push({ kind: "holdStart" });
      stage.hold = progress;
    }
  }
  return energy + (stage.hold > 0 ? 1 : 0);
}

export function isStageSettled(stage: DishStage, energy: number): boolean {
  "worklet";
  const ghosting =
    stage.ghost !== null && Date.now() - stage.ghost.at < MOTION.dur.ghost;
  return stage.pointer.mode === "none" && energy < SETTLED_SPEED && !ghosting;
}

/** La goutte sous le doigt : la plus petite d'abord (gouttes, humeurs, satellites, puis le noyau). */
export function hitBlob(
  stage: DishStage,
  x: number,
  y: number,
  minRadius: number,
): StageBlob | null {
  "worklet";
  let best: StageBlob | null = null;
  stage.blobs.forEach((b) => {
    if (b.leaving || b.entry === "swallow") return;
    const reach = Math.max(b.cr, minRadius);
    if (Math.hypot(x - b.cx, y - b.cy) > reach) return;
    if (!best || b.r < best.r) best = b;
  });
  return best;
}

/** L'agent, en bas : la même zone qu'au frigo (D-026). */
export function inDishAgent(stage: DishStage, x: number, y: number): boolean {
  "worklet";
  return (
    y >= stage.height - GESTURES.agentDropHeight &&
    Math.abs(x - DISH.core.x) <= GESTURES.agentHalfWidth
  );
}

export function beginTouch(
  stage: DishStage,
  x: number,
  y: number,
  now: number,
  minRadius: number,
): void {
  "worklet";
  const p = stage.pointer;
  p.startX = x;
  p.startY = y;
  p.downAt = now;
  p.moved = false;
  p.held = false;
  p.key = "";
  p.lastX = x;
  p.lastY = y;
  p.lastAt = now;
  p.vx = 0;
  p.vy = 0;
  if (stage.seed.open) {
    p.mode = "none";
    return;
  }
  if (hitNavSeed(x, y, minRadius)) {
    p.mode = "seed";
    return;
  }
  const g = stage.ghost;
  if (
    g &&
    now - g.at < MOTION.dur.ghost &&
    Math.hypot(x - g.x, y - g.y) < Math.max(GESTURES.ghostSize / 2, minRadius)
  ) {
    p.mode = "ghost";
    return;
  }
  const blob = hitBlob(stage, x, y, minRadius);
  if (blob) {
    p.mode = "blob";
    p.key = blob.key;
    return;
  }
  p.mode = inDishAgent(stage, x, y) ? "agent" : "void";
}

export function moveTouch(
  stage: DishStage,
  x: number,
  y: number,
  /** Sans heure (tests), une image après le dernier mouvement. */
  now?: number,
): void {
  "worklet";
  const p = stage.pointer;
  const at = now ?? p.lastAt + FRAME_MS;
  const dt = at - p.lastAt;
  if (dt > 0) {
    p.vx = p.vx * VELOCITY_KEEP + ((x - p.lastX) / dt) * (1 - VELOCITY_KEEP);
    p.vy = p.vy * VELOCITY_KEEP + ((y - p.lastY) / dt) * (1 - VELOCITY_KEEP);
    p.lastX = x;
    p.lastY = y;
    p.lastAt = at;
  }
  const dx = x - p.startX;
  const dy = y - p.startY;
  if (!p.moved && Math.hypot(dx, dy) > GESTURES.dragStart) {
    p.moved = true;
    stage.hold = 0;
    if (p.mode === "blob" && !p.held)
      stage.events.push({ kind: "lift", key: p.key });
  }
  if (p.mode === "seed" && p.moved) {
    if (dragNavSeed(stage.seed, dx, dy))
      stage.events.push({ kind: "seedLift" });
    return;
  }
  if (p.mode !== "blob" || !p.moved || p.held) return;
  const blob = stage.blobs.find((b) => b.key === p.key);
  if (!blob || blob.entry === "swallow") return;
  blob.dragged = true;
  blob.fx = blob.x + dx;
  blob.fy = blob.y + (blob.role === "core" ? dy * DISH.coreDragY : dy);
}

/** Le plat poussé part sur le côté ; l'écran le retire du deck. */
export function pushCore(stage: DishStage, key: string, dir: -1 | 1): void {
  "worklet";
  const blob = stage.blobs.find((b) => b.key === key);
  if (!blob) return;
  blob.leaving = true;
  blob.dragged = false;
  blob.x = DISH.core.x + dir * DISH.pushX;
  blob.y = DISH.pushY;
  blob.r = blob.r * DISH.pushScale;
  stage.events.push({ kind: "pushed", key, dir });
}

/** Le noyau frémit (toucher, variante absente). */
export function shiverCore(stage: DishStage): void {
  "worklet";
  const core = coreOf(stage);
  if (core && !stage.calm) core.vr += DISH.shiverKick;
}

/** Ouvre le portail vers chez toi là où est le point ; les gestes se taisent jusqu'au retour (`unlock`). */
export function openPortal(stage: DishStage): void {
  "worklet";
  if (openNavPortal(stage.seed)) stage.events.push({ kind: "portal" });
}

/**
 * La cuisine s'ouvre : le noyau éclate vers toi, comme le point vers chez toi (Thomas, 2026-11-27) ; les gestes se
 * taisent jusqu'au retour (`unlock`).
 */
export function openCooking(stage: DishStage): void {
  "worklet";
  const core = coreOf(stage);
  if (core) openCookPortal(stage.seed, core.cx, core.cy, core.cr);
}

/** De retour sur le plat : le point est à sa place, les gestes reprennent. */
export function unlockStage(stage: DishStage): void {
  "worklet";
  closeNavPortal(stage.seed);
}

export function endTouch(
  stage: DishStage,
  x: number,
  y: number,
  now: number,
): void {
  "worklet";
  const p = stage.pointer;
  const mode = p.mode;
  p.mode = "none";
  stage.hold = 0;
  const dx = x - p.startX;
  const dy = y - p.startY;
  const tap = !p.moved && now - p.downAt < GESTURES.tapMaxMs;
  if (mode === "seed") {
    if (releaseNavSeed(stage.seed, tap)) stage.events.push({ kind: "portal" });
    return;
  }
  if (mode === "agent") {
    if (tap) stage.events.push({ kind: "agent" });
    return;
  }
  if (mode === "ghost") {
    if (tap) {
      stage.ghost = null;
      stage.events.push({ kind: "ghost" });
    }
    return;
  }
  if (mode !== "blob" || p.held) return;
  const blob = stage.blobs.find((b) => b.key === p.key);
  if (!blob) return;
  // Lâchée dans le noyau : l'humeur y est avalée, le satellite devient le plat. Ailleurs, elle rentre chez elle.
  const inCore = fingerInCore(blob, coreOf(stage));
  blob.dragged = false;
  if (blob.role === "core") {
    if (Math.abs(dx) > GESTURES.coreDismissX) {
      if (stage.locked) {
        shiverCore(stage);
        stage.events.push({ kind: "refused" });
        return;
      }
      pushCore(stage, blob.key, dx > 0 ? 1 : -1);
      return;
    }
    if (tap) stage.events.push({ kind: "coreTap", key: blob.key });
    else if (dy > GESTURES.coreOpenY)
      stage.events.push({ kind: "corePull", key: blob.key });
    return;
  }
  if ((blob.role === "satellite" || blob.role === "mood") && stage.locked) {
    if (tap || inCore) {
      shiverCore(stage);
      stage.events.push({ kind: "refused" });
    }
    return;
  }
  if (blob.role === "satellite") {
    if (tap || inCore) stage.events.push({ kind: "promote", key: blob.key });
    return;
  }
  if (blob.role === "mood") {
    if (tap || inCore) absorbMood(stage, blob.key);
    return;
  }
  if (tap) {
    stage.events.push({ kind: "drop", key: blob.key });
    return;
  }
  // Lancée vers le haut ou le côté, au-delà du seuil de vitesse : elle part (D-138, D-147). Tirée lentement, ou
  // lâchée sur l'agent, elle revient à sa place.
  const speed = Math.hypot(p.vx, p.vy);
  if (
    blob.throwable &&
    !stage.locked &&
    speed > GESTURES.flickSpeed &&
    p.vy < Math.abs(p.vx) &&
    !inDishAgent(stage, x, y)
  ) {
    stage.ghost = { x: blob.x, y: blob.y, at: now };
    blob.leaving = true;
    blob.x = blob.cx + p.vx * THROW_REACH;
    blob.y = blob.cy + p.vy * THROW_REACH;
    stage.events.push({ kind: "dropThrown", key: blob.key });
  }
}
