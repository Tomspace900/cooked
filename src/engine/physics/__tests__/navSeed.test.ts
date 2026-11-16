import { GESTURES, MOTION, NAV_SEED, PHYSICS } from "@/design/tokens";
import { createField, isSettled, stepField } from "../field";
import {
  closeNavPortal,
  createNavSeed,
  dragNavSeed,
  hitNavSeed,
  isNavSeedAtRest,
  type NavSeed,
  releaseNavSeed,
  stepNavSeed,
} from "../navSeed";

function run(seed: NavSeed, ms: number, calm = false) {
  for (let t = 0; t < ms; t += PHYSICS.frameMs)
    stepNavSeed(seed, PHYSICS.frameMs, calm);
}

describe("navigation dot (D-057), shared by the dish and home", () => {
  it("is touched within 48 dp of its place", () => {
    expect(hitNavSeed(NAV_SEED.x + 20, NAV_SEED.y + 10, 24)).toBe(true);
    expect(hitNavSeed(NAV_SEED.x - 60, NAV_SEED.y, 24)).toBe(false);
  });

  it("springs back when pulled short, and opens the portal where it is when pulled far", () => {
    const seed = createNavSeed();
    expect(dragNavSeed(seed, -50, 30)).toBe(true);
    expect(dragNavSeed(seed, -60, 40)).toBe(false);
    expect(releaseNavSeed(seed, false)).toBe(false);
    run(seed, 2000);
    expect(isNavSeedAtRest(seed)).toBe(true);

    dragNavSeed(seed, -GESTURES.navSeedOpen, 40);
    expect(releaseNavSeed(seed, false)).toBe(true);
    expect(seed).toMatchObject({
      open: true,
      portalX: NAV_SEED.x - GESTURES.navSeedOpen,
      portalY: NAV_SEED.y + 40,
    });
  });

  it("opens on a touch, grows in 560 ms (at once in reduced motion), and closes on the way back", () => {
    const seed = createNavSeed();
    expect(releaseNavSeed(seed, true)).toBe(true);
    expect(releaseNavSeed(seed, true)).toBe(false);
    run(seed, MOTION.dur.portal / 2);
    expect(seed.portal).toBeGreaterThan(0.4);
    expect(isNavSeedAtRest(seed)).toBe(false);
    run(seed, MOTION.dur.portal);
    expect(seed.portal).toBe(1);
    closeNavPortal(seed);
    expect(seed).toMatchObject({ open: false, portal: 0, dx: 0, dy: 0 });
    releaseNavSeed(seed, true);
    run(seed, PHYSICS.frameMs, true);
    expect(seed.portal).toBe(1);
  });

  it("keeps the field awake while the portal opens", () => {
    const field = createField([]);
    releaseNavSeed(field.seed, true);
    const energy = stepField(field, PHYSICS.frameMs);
    expect(isSettled(field, energy)).toBe(false);
  });
});
