import { DISH, GESTURES, GOO_SPRING, PHYSICS } from "@/design/tokens";

/**
 * Matière du plat : le noyau, ses satellites, les gouttes du frigo et les humeurs. Chaque goutte est tenue à sa
 * place par un ressort ; une nouvelle scène (deck changé) déplace les gouttes de même clé, fait naître les
 * nouvelles et rétrécir celles qui partent.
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
  dragged: boolean;
  /** Humeur qui entre dans le noyau : temps restant (ms), 0 sinon. */
  absorbing: number;
  /** Déphasage de la respiration (morph), stable par goutte. */
  phase: number;
};

type PointerMode = "none" | "blob" | "seed" | "breath" | "void";

/** Le point du frigo : son écart à sa place, tiré par le doigt, et le ressort qui le ramène. */
export type DishSeed = {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  dragged: boolean;
};

export type DishPointer = {
  mode: PointerMode;
  key: string;
  startX: number;
  startY: number;
  downAt: number;
  moved: boolean;
  held: boolean;
};

export type DishEvent =
  | { kind: "lift"; key: string }
  | { kind: "holdStart" }
  /** Toucher ou tirer vers le bas le noyau (D-056). */
  | { kind: "coreTap"; key: string }
  /** Maintenir le noyau : la variante (D-051). */
  | { kind: "coreHold"; key: string }
  | { kind: "pushed"; key: string; dir: -1 | 1 }
  | { kind: "promote"; key: string }
  | { kind: "mood"; key: string }
  | { kind: "drop"; key: string }
  | { kind: "breath" }
  | { kind: "seedLift" }
  /** Toucher le point, ou le tirer au-delà de 90 px : le portail s'ouvre là où il est (D-057). */
  | { kind: "portal"; x: number; y: number };

export type DishStage = {
  blobs: StageBlob[];
  pointer: DishPointer;
  /** Anneau du maintien sur le noyau (0..1), 0 sans maintien. */
  hold: number;
  events: DishEvent[];
  seed: DishSeed;
  /** Le portail est ouvert : plus aucun geste jusqu'au retour sur le plat. */
  locked: boolean;
  /** Hauteur visible, en px du cadre (le souffle est en bas). */
  height: number;
  /** Mouvement réduit : les ressorts arrivent sans osciller. */
  calm: boolean;
};

const FADE_PER_FRAME = 0.08;
const GONE_RADIUS = 0.5;
const SETTLED_SPEED = 0.02;
const SETTLED_GAP = 0.3;
const SEED = 2.39996;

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
    },
    hold: 0,
    events: [],
    seed: { dx: 0, dy: 0, vx: 0, vy: 0, dragged: false },
    locked: false,
    height,
    calm: false,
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
      absorbing: 0,
      phase: (i * SEED) % (Math.PI * 2),
    });
  });
}

function springAxis(
  current: number,
  velocity: number,
  target: number,
  s: number,
  calm: boolean,
): [number, number] {
  "worklet";
  if (calm) return [target, 0];
  const { stiffness, damping } = DISH.spring;
  const v = (velocity + (target - current) * stiffness * s) * damping ** s;
  return [current + v * s, v];
}

const NO_JOLT = { x: 0, y: 0 };

/**
 * Une image : ressorts, secousse du téléphone (les petites gouttes ballottent plus, D-024), humeur absorbée,
 * gouttes parties retirées, anneau du maintien. Renvoie l'énergie.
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
  const core = stage.blobs.find((b) => b.role === "core" && !b.leaving);
  stage.blobs.forEach((blob) => {
    if (blob.absorbing > 0) {
      blob.absorbing -= dtMs;
      if (blob.absorbing <= 0) {
        blob.absorbing = 0;
        stage.events.push({ kind: "mood", key: blob.key });
        // Elle renaît à sa place, depuis rien.
        blob.cx = blob.x;
        blob.cy = blob.y;
        blob.cr = 0;
        blob.vx = 0;
        blob.vy = 0;
        blob.vr = 0;
      }
    }
    if (!blob.dragged && !stage.calm && blob.r > 0) {
      const reach = Math.min(3, GOO_SPRING.refRadius / blob.r);
      blob.vx += jolt.x * GOO_SPRING.gain * reach * s;
      blob.vy += jolt.y * GOO_SPRING.gain * reach * s;
    }
    if (!blob.dragged) {
      const tx = blob.absorbing > 0 && core ? core.cx : blob.x;
      const ty = blob.absorbing > 0 && core ? core.cy : blob.y;
      const tr = blob.absorbing > 0 ? blob.r * DISH.absorbScale : blob.r;
      [blob.cx, blob.vx] = springAxis(blob.cx, blob.vx, tx, s, stage.calm);
      [blob.cy, blob.vy] = springAxis(blob.cy, blob.vy, ty, s, stage.calm);
      [blob.cr, blob.vr] = springAxis(blob.cr, blob.vr, tr, s, stage.calm);
    }
    if (blob.leaving) blob.alpha = Math.max(0, blob.alpha - FADE_PER_FRAME * s);
    energy +=
      Math.abs(blob.vx) +
      Math.abs(blob.vy) +
      Math.abs(blob.vr) +
      (blob.leaving ? 1 : 0) +
      (blob.absorbing > 0 ? 1 : 0) +
      (Math.abs(blob.cx - blob.x) > SETTLED_GAP ? 1 : 0) +
      (Math.abs(blob.cr - blob.r) > SETTLED_GAP ? 1 : 0);
  });
  const seed = stage.seed;
  if (!seed.dragged) {
    [seed.dx, seed.vx] = springAxis(seed.dx, seed.vx, 0, s, stage.calm);
    [seed.dy, seed.vy] = springAxis(seed.dy, seed.vy, 0, s, stage.calm);
    energy += Math.abs(seed.vx) + Math.abs(seed.vy);
  }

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
  return stage.pointer.mode === "none" && energy < SETTLED_SPEED;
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
    if (b.leaving || b.absorbing > 0) return;
    const reach = Math.max(b.cr, minRadius);
    if (Math.hypot(x - b.cx, y - b.cy) > reach) return;
    if (!best || b.r < best.r) best = b;
  });
  return best;
}

/** Le souffle, en bas : la même zone qu'au frigo (D-026). */
export function inDishBreath(stage: DishStage, x: number, y: number): boolean {
  "worklet";
  return (
    y >= stage.height - GESTURES.breathDropHeight &&
    Math.abs(x - DISH.core.x) <= GESTURES.breathHalfWidth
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
  if (stage.locked) {
    p.mode = "none";
    return;
  }
  const seed = DISH.seed;
  if (Math.hypot(x - seed.x, y - seed.y) <= Math.max(seed.hit, minRadius)) {
    p.mode = "seed";
    return;
  }
  const blob = hitBlob(stage, x, y, minRadius);
  if (blob) {
    p.mode = "blob";
    p.key = blob.key;
    return;
  }
  p.key = "";
  p.mode = inDishBreath(stage, x, y) ? "breath" : "void";
}

export function moveTouch(stage: DishStage, x: number, y: number): void {
  "worklet";
  const p = stage.pointer;
  const dx = x - p.startX;
  const dy = y - p.startY;
  if (!p.moved && Math.hypot(dx, dy) > GESTURES.dragStart) {
    p.moved = true;
    stage.hold = 0;
    if (p.mode === "blob" && !p.held)
      stage.events.push({ kind: "lift", key: p.key });
  }
  if (p.mode === "seed" && p.moved) {
    if (!stage.seed.dragged) stage.events.push({ kind: "seedLift" });
    stage.seed.dragged = true;
    stage.seed.dx = dx;
    stage.seed.dy = dy;
    stage.seed.vx = 0;
    stage.seed.vy = 0;
    return;
  }
  if (p.mode !== "blob" || !p.moved || p.held) return;
  const blob = stage.blobs.find((b) => b.key === p.key);
  if (!blob || blob.role === "drop") return;
  blob.dragged = true;
  blob.cx = blob.x + dx;
  blob.cy = blob.y + (blob.role === "core" ? dy * DISH.coreDragY : dy);
  blob.vx = 0;
  blob.vy = 0;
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
  const core = stage.blobs.find((b) => b.role === "core" && !b.leaving);
  if (core && !stage.calm) core.vr += DISH.shiverKick;
}

/** Une humeur entre dans le noyau : l'écran change de plat quand elle y est (`mood`). */
export function absorbMood(stage: DishStage, key: string): void {
  "worklet";
  const blob = stage.blobs.find((b) => b.key === key);
  if (!blob) return;
  blob.dragged = false;
  if (stage.calm) {
    stage.events.push({ kind: "mood", key });
    return;
  }
  blob.absorbing = DISH.absorbMs;
}

/** Ouvre le portail vers le frigo là où est le point ; les gestes se taisent jusqu'au retour (`unlock`). */
export function openPortal(stage: DishStage, x: number, y: number): void {
  "worklet";
  if (stage.locked) return;
  stage.locked = true;
  stage.events.push({ kind: "portal", x, y });
}

/** De retour sur le plat : le point est à sa place, les gestes reprennent. */
export function unlockStage(stage: DishStage): void {
  "worklet";
  stage.locked = false;
  stage.seed.dx = 0;
  stage.seed.dy = 0;
  stage.seed.vx = 0;
  stage.seed.vy = 0;
  stage.seed.dragged = false;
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
    stage.seed.dragged = false;
    if (tap || Math.hypot(dx, dy) > GESTURES.navSeedOpen) {
      openPortal(
        stage,
        DISH.seed.x + stage.seed.dx,
        DISH.seed.y + stage.seed.dy,
      );
    }
    return;
  }
  if (mode === "breath") {
    if (tap) stage.events.push({ kind: "breath" });
    return;
  }
  if (mode !== "blob" || p.held) return;
  const blob = stage.blobs.find((b) => b.key === p.key);
  if (!blob) return;
  blob.dragged = false;
  const core = DISH.core;
  if (blob.role === "core") {
    if (Math.abs(dx) > GESTURES.coreDismissX) {
      pushCore(stage, blob.key, dx > 0 ? 1 : -1);
      return;
    }
    if (tap || dy > GESTURES.coreOpenY)
      stage.events.push({ kind: "coreTap", key: blob.key });
    return;
  }
  const near = (snap: number) =>
    Math.hypot(blob.cx - core.x, blob.cy - core.y) < snap;
  if (blob.role === "satellite") {
    if (tap || near(GESTURES.satelliteSnap))
      stage.events.push({ kind: "promote", key: blob.key });
    return;
  }
  if (blob.role === "mood") {
    if (tap || near(GESTURES.moodSnap)) absorbMood(stage, blob.key);
    return;
  }
  if (tap) stage.events.push({ kind: "drop", key: blob.key });
}
