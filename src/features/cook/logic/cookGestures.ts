import { GESTURES } from "@/design/tokens";

/**
 * Les gestes de la cuisine (D-123), sur tout l'écran : ← étape suivante, → précédente, ↑ +1 min, ↓ sortir,
 * toucher = lancer le minuteur. Le maintien (arrêter) se décide pendant le geste, pas à la fin. Déplacements en px
 * du cadre 390, comme la maquette.
 */
export type CookGesture =
  | "next"
  | "previous"
  | "addMinute"
  | "exit"
  | "tap"
  | "none";

export function cookGestureOf(dx: number, dy: number): CookGesture {
  const horizontal = Math.abs(dx) > Math.abs(dy);
  if (dy > GESTURES.cookExitY && dy > Math.abs(dx)) return "exit";
  if (dy < GESTURES.cookPlusMinuteY && -dy > Math.abs(dx)) return "addMinute";
  if (dx < -GESTURES.cookStepX && horizontal) return "next";
  if (dx > GESTURES.cookStepX && horizontal) return "previous";
  if (Math.hypot(dx, dy) < GESTURES.axisLock) return "tap";
  return "none";
}

/** Un geste qui part d'un bord est au système (retour, accueil, D-123) : la cuisine ne le prend pas. Tout en dp. */
export function startsOnSystemEdge(
  x: number,
  y: number,
  width: number,
  height: number,
  edge: { side: number; bottom: number },
): boolean {
  return x < edge.side || x > width - edge.side || y > height - edge.bottom;
}
