import { DEVICE_MOTION } from "@/design/tokens";
import {
  type Acceleration,
  createStillness,
  feedStillness,
  joltOf,
} from "../stillness";

const STEP = DEVICE_MOTION.intervalMs;
const FLAT: Acceleration = { x: 0, y: 0, z: 1 };

/** Bruit pseudo-aléatoire déterministe, d'amplitude ± `amplitude` g. */
function noisy(base: Acceleration, amplitude: number, i: number): Acceleration {
  const n = (k: number) =>
    (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
  return {
    x: base.x + n(1) * amplitude,
    y: base.y + n(2) * amplitude,
    z: base.z + n(3) * amplitude,
  };
}

function run(samples: Acceleration[]): boolean[] {
  const state = createStillness();
  return samples.map((s, i) => feedStillness(state, s, i * STEP));
}

describe("feedStillness", () => {
  it("stays asleep when the phone lies on the table", () => {
    const awake = run(
      Array.from({ length: 300 }, (_, i) => noisy(FLAT, 0.005, i)),
    );
    expect(awake.some(Boolean)).toBe(false);
  });

  it("ignores the small tremor of a hand holding the phone still", () => {
    const awake = run(
      Array.from({ length: 300 }, (_, i) =>
        noisy({ x: 0, y: 0.7, z: 0.7 }, 0.02, i),
      ),
    );
    expect(awake.some(Boolean)).toBe(false);
  });

  it("wakes up when the phone is tilted", () => {
    const tilt = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 9) * (Math.PI / 6);
      return { x: Math.sin(a), y: 0, z: Math.cos(a) };
    });
    const awake = run([...Array.from({ length: 20 }, () => FLAT), ...tilt]);
    expect(awake[awake.length - 1]).toBe(true);
  });

  it("falls asleep again a few seconds after the last movement", () => {
    const still = Array.from({ length: 20 }, () => FLAT);
    const bump = [{ x: 0.3, y: 0, z: 1 }];
    const after = Array.from(
      { length: DEVICE_MOTION.holdMs / STEP + 10 },
      () => FLAT,
    );
    const awake = run([...still, ...bump, ...after]);
    expect([awake[20], awake[awake.length - 1]]).toEqual([true, false]);
  });
});

describe("joltOf", () => {
  it("pushes the content against the phone's acceleration, in screen axes", () => {
    // Le téléphone accélère vers la droite et vers le haut : le contenu part à gauche et vers le bas.
    expect(joltOf({ x: 0.4, y: 0.3, z: 0 })).toEqual({ x: -0.4, y: 0.3 });
  });

  it("ignores the noise of a phone held still", () => {
    expect(joltOf({ x: 0.01, y: -0.02, z: 0.01 })).toEqual({ x: 0, y: 0 });
  });
});
