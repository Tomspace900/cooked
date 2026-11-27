import { GESTURES, MOTION, NAV_SEED, PHYSICS } from "@/design/tokens";

/**
 * Le point de navigation en haut à droite (D-057), partagé par le plat et chez toi : le même geste, la même
 * physique et le même portail dans les deux sens. Toucher le point, ou le tirer au-delà de
 * `GESTURES.navSeedOpen`, ouvre le portail là où il est ; tiré moins loin, il revient à sa place.
 *
 * Exception d'architecture : comme le champ et le plat, l'état est muté en place par des worklets.
 */
export type NavSeed = {
  /** Écart à sa place, tiré par le doigt, et vitesse du ressort qui le ramène. */
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  dragged: boolean;
  /** Le portail est ouvert : plus aucun geste jusqu'au retour sur l'écran (`closeNavPortal`). */
  open: boolean;
  /** Ouverture du portail, de 0 à 1 en `MOTION.dur.portal` (linéaire ; la courbe est appliquée au dessin). */
  portal: number;
  /** Centre du portail : là où était le point quand il s'est ouvert. */
  portalX: number;
  portalY: number;
  /**
   * Vers où il s'ouvre : chez toi par le point, ou la cuisine par le noyau du plat (Thomas, 2026-11-27 : « la même
   * chose quand je clique sur le repas »). Il part alors du bord du noyau, à la couleur du plat.
   */
  target: "place" | "cook";
  /** Son rayon de départ, dans le cadre 390. */
  portalFrom: number;
};

export function createNavSeed(): NavSeed {
  return {
    dx: 0,
    dy: 0,
    vx: 0,
    vy: 0,
    dragged: false,
    open: false,
    portal: 0,
    portalX: NAV_SEED.x,
    portalY: NAV_SEED.y,
    target: "place",
    portalFrom: NAV_SEED.portal.r * NAV_SEED.portal.from,
  };
}

/** Le doigt touche le point (zone d'au moins 48 dp). */
export function hitNavSeed(x: number, y: number, minRadius: number): boolean {
  "worklet";
  return (
    Math.hypot(x - NAV_SEED.x, y - NAV_SEED.y) <=
    Math.max(NAV_SEED.hit, minRadius)
  );
}

/** Le doigt tire le point de (dx, dy) depuis où il l'a pris. Renvoie vrai quand il vient de le soulever. */
export function dragNavSeed(seed: NavSeed, dx: number, dy: number): boolean {
  "worklet";
  const lifted = !seed.dragged;
  seed.dragged = true;
  seed.dx = dx;
  seed.dy = dy;
  seed.vx = 0;
  seed.vy = 0;
  return lifted;
}

/** Ouvre le portail là où est le point. Renvoie faux s'il était déjà ouvert. */
export function openNavPortal(seed: NavSeed): boolean {
  "worklet";
  if (seed.open) return false;
  seed.open = true;
  seed.dragged = false;
  seed.portal = 0;
  seed.portalX = NAV_SEED.x + seed.dx;
  seed.portalY = NAV_SEED.y + seed.dy;
  seed.target = "place";
  seed.portalFrom = NAV_SEED.portal.r * NAV_SEED.portal.from;
  return true;
}

/** Ouvre le portail vers la cuisine depuis un disque (le noyau du plat). Renvoie faux s'il était déjà ouvert. */
export function openCookPortal(
  seed: NavSeed,
  x: number,
  y: number,
  r: number,
): boolean {
  "worklet";
  if (seed.open) return false;
  seed.open = true;
  seed.dragged = false;
  seed.portal = 0;
  seed.portalX = x;
  seed.portalY = y;
  seed.target = "cook";
  seed.portalFrom = r;
  return true;
}

/** Le doigt lâche le point : touché ou tiré assez loin, le portail s'ouvre (renvoie vrai) ; sinon il revient. */
export function releaseNavSeed(seed: NavSeed, tap: boolean): boolean {
  "worklet";
  seed.dragged = false;
  if (tap || Math.hypot(seed.dx, seed.dy) > GESTURES.navSeedOpen)
    return openNavPortal(seed);
  return false;
}

/** De retour sur l'écran : le portail se referme, le point est à sa place. */
export function closeNavPortal(seed: NavSeed): void {
  "worklet";
  seed.open = false;
  seed.portal = 0;
  seed.dx = 0;
  seed.dy = 0;
  seed.vx = 0;
  seed.vy = 0;
  seed.dragged = false;
}

function springBack(
  current: number,
  velocity: number,
  s: number,
  calm: boolean,
): [number, number] {
  "worklet";
  if (calm) return [0, 0];
  const { stiffness, damping } = NAV_SEED.spring;
  const v = (velocity - current * stiffness * s) * damping ** s;
  return [current + v * s, v];
}

/**
 * Avance le point de `dtMs` : le ressort le ramène à sa place, le portail s'ouvre (d'un coup en mouvement réduit).
 * Renvoie son énergie, pour que la matière ne se mette pas en pause pendant qu'il bouge.
 */
export function stepNavSeed(
  seed: NavSeed,
  dtMs: number,
  calm: boolean,
): number {
  "worklet";
  if (seed.open) {
    seed.portal = calm
      ? 1
      : Math.min(1, seed.portal + dtMs / MOTION.dur.portal);
    return seed.portal < 1 ? 1 : 0;
  }
  if (seed.dragged) return 0;
  const s = Math.min(dtMs, PHYSICS.frameMs * 4) / PHYSICS.frameMs;
  [seed.dx, seed.vx] = springBack(seed.dx, seed.vx, s, calm);
  [seed.dy, seed.vy] = springBack(seed.dy, seed.vy, s, calm);
  return Math.abs(seed.vx) + Math.abs(seed.vy);
}

/** Le point est posé à sa place, portail fermé ou fini d'ouvrir : rien à redessiner pour lui. */
export function isNavSeedAtRest(seed: NavSeed): boolean {
  "worklet";
  if (seed.open) return seed.portal >= 1;
  return !seed.dragged && Math.abs(seed.dx) < 0.5 && Math.abs(seed.dy) < 0.5;
}
