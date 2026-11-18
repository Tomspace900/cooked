import { AGENT_THINK, MOTION } from "@/design/tokens";

/** Géométrie de l'agent (px du cadre 390), partagée avec `AgentCanvas`. */
export const AGENT = {
  x: 195,
  belowBottom: 61,
  rx: 220,
  ry: 140,
  focusY: 0.26,
  reach: 1.25,
  swellX: 0.06,
  swellY: 0.12,
  /** Réaction à une bulle (gonflement du champ, D-026) : l'agent s'élargit un peu et monte beaucoup. */
  reactX: 0.12,
  reactY: 0.4,
} as const;
const TAU = Math.PI * 2;

/** L'agent à un instant : ses demi-axes, son foyer de lumière et ses tourbillons (repère du cadre 390). */
export type AgentPose = {
  rx: number;
  ry: number;
  /** Centre de l'ovale (sous le bas de l'écran). */
  by: number;
  fx: number;
  fy: number;
  eddies: { x: number; y: number; r: number; alpha: number }[];
  /** La voix pendant l'écoute (0..1) : le bord ondule (`agentOutline`). */
  vol: number;
  clock: number;
};

/**
 * La pose de l'agent, partagée par le champ et le plat (maquette 03, D-091) : au repos il respire en 5,5 s ;
 * quand il réfléchit (`think` vers 1), son souffle passe à 1,3 s, son foyer tournoie et deux tourbillons de
 * lumière tournent en lui. `react` : son gonflement (saisie, bulle reçue). En mouvement réduit, rien ne bouge.
 */
export function agentPose(
  clock: number,
  height: number,
  think: number,
  react: number,
  calm: boolean,
  /** Le niveau de la voix pendant l'écoute (0..1, maquette 03). */
  vol = 0,
): AgentPose {
  "worklet";
  const rest = calm
    ? 0
    : (Math.sin((clock / MOTION.loops.breathe) * TAU) + 1) / 2;
  const fast = calm
    ? 0
    : ((Math.sin((clock / AGENT_THINK.breathe) * TAU) + 1) / 2) *
      AGENT_THINK.breatheAmp;
  const swell = rest * (1 - think) + fast * think;
  const rx = AGENT.rx * (1 + AGENT.swellX * swell + AGENT.reactX * react);
  const ry = AGENT.ry * (1 + AGENT.swellY * swell + AGENT.reactY * react);
  const by = height + AGENT.belowBottom;
  const top = by - ry;
  const w = calm ? 0 : clock * AGENT_THINK.swirl.speed;
  const fx = AGENT.x + Math.sin(w) * AGENT_THINK.swirl.x * think;
  const fy =
    top + ry * 2 * AGENT.focusY + Math.cos(w) * AGENT_THINK.swirl.y * think;
  const e = calm ? 0 : clock * AGENT_THINK.eddyOrbit.speed;
  const eddies =
    think > 0.01
      ? AGENT_THINK.eddies.map((eddy) => ({
          x: AGENT.x + AGENT_THINK.eddyOrbit.x * Math.cos(e + eddy.phase),
          y: top + eddy.dy + AGENT_THINK.eddyOrbit.y * Math.sin(e + eddy.phase),
          r: eddy.r,
          alpha: AGENT_THINK.eddyAlpha * think,
        }))
      : [];
  return { rx, ry, by, fx, fy, eddies, vol: calm ? 0 : vol, clock };
}
