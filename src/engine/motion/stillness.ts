import { DEVICE_MOTION } from "@/design/tokens";

/** Échantillon de l'accéléromètre, en g, dans les axes du téléphone (x vers la droite, y vers le haut). */
export type Acceleration = { x: number; y: number; z: number };

export type Stillness = {
  /** Gravité estimée par lissage : ce qui reste quand le téléphone ne bouge pas. */
  gravity: Acceleration | null;
  /** Accélération propre du téléphone au dernier échantillon (sans la gravité). */
  linear: Acceleration;
  lastAt: number;
  /** Instant (ms) jusqu'auquel la matière reste éveillée après le dernier mouvement. */
  awakeUntil: number;
};

const LERP_PERIOD_MS = 100;

export function createStillness(): Stillness {
  return {
    gravity: null,
    linear: { x: 0, y: 0, z: 0 },
    lastAt: 0,
    awakeUntil: 0,
  };
}

/**
 * Intègre un échantillon et dit si le téléphone « bouge » : l'écart entre l'accélération et la gravité lissée
 * dépasse le seuil (une marche, une inclinaison, une secousse). Le bruit d'un téléphone posé ou tenu immobile
 * reste sous le seuil. Le réveil dure `holdMs` après le dernier mouvement. Le lissage est corrigé selon
 * l'intervalle réel entre deux échantillons (10 ou 60 Hz). Mute `state`.
 */
export function feedStillness(
  state: Stillness,
  sample: Acceleration,
  now: number,
): boolean {
  const g = state.gravity;
  if (!g) {
    state.gravity = { ...sample };
    state.lastAt = now;
    return now < state.awakeUntil;
  }
  const dt = Math.max(1, now - state.lastAt);
  state.lastAt = now;
  state.linear = { x: sample.x - g.x, y: sample.y - g.y, z: sample.z - g.z };
  const deviation = Math.hypot(state.linear.x, state.linear.y, state.linear.z);
  const lerp = 1 - (1 - DEVICE_MOTION.gravityLerp) ** (dt / LERP_PERIOD_MS);
  g.x += (sample.x - g.x) * lerp;
  g.y += (sample.y - g.y) * lerp;
  g.z += (sample.z - g.z) * lerp;
  if (deviation > DEVICE_MOTION.wakeG)
    state.awakeUntil = now + DEVICE_MOTION.holdMs;
  return now < state.awakeUntil;
}

/**
 * Secousse ressentie par la matière, dans le repère de l'écran (x vers la droite, y vers le bas), en g.
 * Par inertie, le contenu part à l'opposé de l'accélération du téléphone. Petite zone morte contre le bruit.
 */
export function joltOf(linear: Acceleration): { x: number; y: number } {
  const x = -linear.x;
  const y = linear.y;
  const size = Math.hypot(x, y);
  if (size < DEVICE_MOTION.joltDeadzone) return { x: 0, y: 0 };
  const k = Math.min(size, DEVICE_MOTION.joltMax) / size;
  return { x: x * k, y: y * k };
}
