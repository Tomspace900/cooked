import { DISH, GOO_SPRING, MOTION } from "@/design/tokens";
import type { StageBlob } from "@/engine/physics/dishStage";

const TAU = Math.PI * 2;
const PERIOD_SPREAD = 4000;

/** Où et comment se dessine une goutte à cet instant : flottement et respiration en plus de sa place. */
export type BlobPose = {
  x: number;
  y: number;
  r: number;
  stretch: number;
  /** Étirement dans le sens où la goutte ballotte (D-024), et sa direction en degrés. */
  slosh: number;
  heading: number;
};

const DEG = 180 / Math.PI;
const STILL = 0.05;

/** Partagé par la toile et les libellés, pour que le texte flotte avec sa goutte. */
export function blobPose(
  blob: StageBlob,
  clock: number,
  calm: boolean,
): BlobPose {
  "worklet";
  const period = MOTION.loops.morphMin + ((blob.phase * 1000) % PERIOD_SPREAD);
  const wave = calm ? 0 : Math.sin((clock / period) * TAU + blob.phase);
  const speed = blob.dragged ? 0 : Math.hypot(blob.vx, blob.vy);
  return {
    x: blob.cx,
    y: blob.cy + wave * DISH.bob[blob.role],
    r: Math.max(0, blob.cr),
    stretch: DISH.morph * wave,
    slosh:
      speed > STILL
        ? Math.min(GOO_SPRING.stretchMax, speed * GOO_SPRING.stretchPerSpeed)
        : 0,
    heading: Math.atan2(blob.vy, blob.vx) * DEG,
  };
}
