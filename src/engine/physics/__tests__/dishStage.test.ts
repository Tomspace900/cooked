import { DISH, GESTURES, NAV_SEED } from "@/design/tokens";
import {
  beginTouch,
  createStage,
  endTouch,
  moveTouch,
  type SceneBlob,
  setScene,
  stepStage,
  unlockStage,
} from "../dishStage";

const look = { gradients: [], glow: "#FFFFFF" };
const HEIGHT = 870;
const MOOD = { x: DISH.moods[0]!.x, y: HEIGHT - DISH.moods[0]!.fromBottom };
const scene: SceneBlob[] = [
  { key: "a", role: "core", ...DISH.core, ...look },
  { key: "b", role: "satellite", ...DISH.satellites[0]!, ...look },
  { key: "mood:lazy", role: "mood", ...MOOD, r: DISH.moodR, ...look },
  { key: "drop:eggs", role: "drop", ...DISH.drops[0]!, r: DISH.dropR, ...look },
];

function settled() {
  const stage = createStage(HEIGHT);
  setScene(stage, scene);
  run(stage, 3000);
  stage.events.length = 0;
  return stage;
}

function run(stage: ReturnType<typeof createStage>, ms: number, from = 0) {
  Array.from({ length: Math.ceil(ms / 16) }, (_, i) =>
    stepStage(stage, 16, from + i * 16),
  );
}

function tap(stage: ReturnType<typeof createStage>, x: number, y: number) {
  beginTouch(stage, x, y, 0, 24);
  endTouch(stage, x, y, 100);
}

describe("dish stage", () => {
  it("grows new blobs to their place", () => {
    const stage = settled();
    const core = stage.blobs.find((b) => b.key === "a")!;
    expect(Math.round(core.cr)).toBe(DISH.core.r);
    expect(Math.round(core.cx)).toBe(DISH.core.x);
  });

  it("moves a blob with the same key to its new place, and lets the others leave", () => {
    const stage = settled();
    setScene(stage, [{ ...scene[1]!, role: "core", ...DISH.core }]);
    run(stage, 3000);
    expect(stage.blobs.map((b) => `${b.key}:${b.role}`)).toEqual(["b:core"]);
    expect(Math.round(stage.blobs[0]!.cx)).toBe(DISH.core.x);
  });

  it("answers a touch on each blob", () => {
    const stage = settled();
    tap(stage, DISH.core.x, DISH.core.y);
    tap(stage, DISH.satellites[0]!.x, DISH.satellites[0]!.y);
    tap(stage, DISH.drops[0]!.x, DISH.drops[0]!.y);
    tap(stage, DISH.core.x, 860);
    expect(stage.events.map((e) => e.kind)).toEqual([
      "coreTap",
      "promote",
      "drop",
      "breath",
    ]);
  });

  it("brings a mood into the core before changing the dish", () => {
    const stage = settled();
    tap(stage, MOOD.x, MOOD.y);
    expect(stage.events).toEqual([]);
    run(stage, DISH.absorbMs + 50);
    expect(stage.events).toEqual([{ kind: "mood", key: "mood:lazy" }]);
  });

  it("asks for the variant when the core is held, with a ring first", () => {
    const stage = settled();
    beginTouch(stage, DISH.core.x, DISH.core.y, 0, 24);
    run(stage, GESTURES.holdCore + 40);
    endTouch(stage, DISH.core.x, DISH.core.y, GESTURES.holdCore + 40);
    expect(stage.events.map((e) => e.kind)).toEqual(["holdStart", "coreHold"]);
  });

  it("pushes the core aside beyond 105 px, otherwise brings it back", () => {
    const stage = settled();
    beginTouch(stage, DISH.core.x, DISH.core.y, 0, 24);
    moveTouch(stage, DISH.core.x - 60, DISH.core.y);
    endTouch(stage, DISH.core.x - 60, DISH.core.y, 300);
    beginTouch(stage, DISH.core.x, DISH.core.y, 400, 24);
    moveTouch(stage, DISH.core.x + 130, DISH.core.y);
    endTouch(stage, DISH.core.x + 130, DISH.core.y, 700);
    expect(stage.events.filter((e) => e.kind === "pushed")).toEqual([
      { kind: "pushed", key: "a", dir: 1 },
    ]);
    expect(stage.blobs.find((b) => b.key === "a")!.leaving).toBe(true);
  });

  it("promotes a satellite dropped near the core", () => {
    const stage = settled();
    const sat = DISH.satellites[0]!;
    beginTouch(stage, sat.x, sat.y, 0, 24);
    moveTouch(stage, DISH.core.x - 40, DISH.core.y - 60);
    endTouch(stage, DISH.core.x - 40, DISH.core.y - 60, 500);
    expect(stage.events.at(-1)).toEqual({ kind: "promote", key: "b" });
  });

  it("opens the portal when the fridge dot is touched, then ignores touches until unlocked", () => {
    const stage = settled();
    tap(stage, NAV_SEED.x, NAV_SEED.y);
    tap(stage, DISH.core.x, DISH.core.y);
    expect(stage.events).toEqual([{ kind: "portal" }]);
    expect(stage.seed).toMatchObject({
      open: true,
      portalX: NAV_SEED.x,
      portalY: NAV_SEED.y,
    });
    unlockStage(stage);
    tap(stage, DISH.core.x, DISH.core.y);
    expect(stage.events.at(-1)?.kind).toBe("coreTap");
  });

  it("opens the portal when the dot is pulled beyond 90 px, otherwise springs it back", () => {
    const stage = settled();
    const { x, y } = NAV_SEED;
    beginTouch(stage, x, y, 0, 24);
    moveTouch(stage, x - 60, y + 40);
    endTouch(stage, x - 60, y + 40, 300);
    run(stage, 2000);
    expect(Math.abs(stage.seed.dx)).toBeLessThan(0.5);
    expect(stage.events.map((e) => e.kind)).toEqual(["seedLift"]);
    beginTouch(stage, x, y, 3000, 24);
    moveTouch(stage, x - 90, y + 60);
    endTouch(stage, x - 90, y + 60, 3300);
    expect(stage.events.at(-1)).toEqual({ kind: "portal" });
    expect(stage.seed).toMatchObject({ portalX: x - 90, portalY: y + 60 });
    run(stage, 1000);
    expect(stage.seed.portal).toBe(1);
  });
});
