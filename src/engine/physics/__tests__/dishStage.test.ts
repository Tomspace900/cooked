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
/** Une goutte d'ingrédient accrochée à gauche du noyau (son arc vit dans `dishScene`). */
const DROP = { x: 113, y: 428 };
const MOOD = { x: DISH.moods[0]!.x, y: HEIGHT - DISH.moods[0]!.fromBottom };
const scene: SceneBlob[] = [
  { key: "a", role: "core", ...DISH.core, ...look },
  { key: "b", role: "satellite", ...DISH.satellites[0]!, ...look },
  { key: "mood:lazy", role: "mood", ...MOOD, r: DISH.moodR, ...look },
  { key: "drop:eggs", role: "drop", ...DROP, r: DISH.dropR, ...look },
];

function settled() {
  const stage = createStage(HEIGHT);
  setScene(stage, scene);
  run(stage, 3000);
  stage.events.length = 0;
  return stage;
}

function run(
  stage: ReturnType<typeof createStage>,
  ms: number,
  from = 0,
  dt = 16,
) {
  Array.from({ length: Math.ceil(ms / dt) }).forEach((_, i) => {
    stepStage(stage, dt, from + i * dt);
  });
}

function tap(stage: ReturnType<typeof createStage>, x: number, y: number) {
  beginTouch(stage, x, y, 0, 24);
  endTouch(stage, x, y, 100);
}

describe("dish stage", () => {
  it("pushes a blob aside when a held one runs into it, then brings it back", () => {
    const stage = settled();
    const drop = stage.blobs.find((b) => b.key === "drop:eggs")!;
    const mood = stage.blobs.find((b) => b.key === "mood:lazy")!;
    const slot = DROP;
    beginTouch(stage, MOOD.x, MOOD.y, 0, 24);
    moveTouch(stage, slot.x + 10, slot.y + 20);
    run(stage, 400);
    expect(Math.hypot(drop.cx - slot.x, drop.cy - slot.y)).toBeGreaterThan(5);
    // Elle résiste un peu sous le doigt, sans le quitter.
    expect(
      Math.hypot(mood.cx - (slot.x + 10), mood.cy - (slot.y + 20)),
    ).toBeLessThan(DISH.contact.reach + 6);
    moveTouch(stage, MOOD.x, MOOD.y);
    endTouch(stage, MOOD.x, MOOD.y, 400);
    run(stage, 3000, 400);
    expect(Math.round(drop.cx)).toBe(slot.x);
    expect(Math.round(drop.cy)).toBe(slot.y);
  });

  it.each([16, 64])(
    "keeps a mood held against the core's edge calm, and lets it glide home on release (%i ms frames)",
    (dt) => {
      const stage = settled();
      const mood = stage.blobs.find((b) => b.key === "mood:lazy")!;
      const finger = { x: DISH.core.x, y: DISH.core.y + DISH.core.r + 20 };
      beginTouch(stage, MOOD.x, MOOD.y, 0, 24);
      moveTouch(stage, finger.x, finger.y);
      run(stage, 1000, 0, dt);
      // Tenue contre le bord : rien ne s'accumule.
      expect(Math.hypot(mood.vx, mood.vy)).toBeLessThan(5);
      expect(Math.abs(mood.cr - DISH.moodR)).toBeLessThan(0.3 * DISH.moodR);
      expect(stage.events).not.toContainEqual({ kind: "enter" });
      endTouch(stage, finger.x, finger.y, 1000);
      let last = { x: mood.cx, y: mood.cy };
      Array.from({ length: Math.ceil(3000 / dt) }).forEach((_, i) => {
        stepStage(stage, dt, 1000 + i * dt);
        expect(mood.cr).toBeGreaterThan(0.5 * DISH.moodR);
        // Pas de bond : au plus 50 px par image à 60 Hz.
        expect(Math.hypot(mood.cx - last.x, mood.cy - last.y)).toBeLessThan(
          (50 * dt) / 16,
        );
        last = { x: mood.cx, y: mood.cy };
      });
      expect(Math.round(mood.cx)).toBe(MOOD.x);
      expect(Math.round(mood.cy)).toBe(MOOD.y);
      expect(stage.events).not.toContainEqual({
        kind: "mood",
        key: "mood:lazy",
      });
    },
  );

  it("lets the core wiggle less than a satellite it runs into", () => {
    const stage = settled();
    const core = stage.blobs.find((b) => b.key === "a")!;
    const sat = stage.blobs.find((b) => b.key === "b")!;
    // Le satellite tenu heurte le noyau sans que le doigt y entre.
    beginTouch(stage, sat.x, sat.y, 0, 24);
    moveTouch(stage, DISH.core.x - DISH.core.r - 10, DISH.core.y);
    run(stage, 300);
    const coreMoved = Math.hypot(core.cx - DISH.core.x, core.cy - DISH.core.y);
    expect(coreMoved).toBeGreaterThan(0.5);
    expect(coreMoved).toBeLessThan(
      Math.hypot(sat.cx - sat.fx, sat.cy - sat.fy) + 1,
    );
    expect(core.cr).not.toBeCloseTo(DISH.core.r, 1);
    endTouch(stage, DISH.core.x - DISH.core.r - 10, DISH.core.y, 300);
    run(stage, 3000, 300);
    expect(Math.round(core.cx)).toBe(DISH.core.x);
    expect(Math.round(core.cr)).toBe(DISH.core.r);
  });

  it("lets an ingredient drop be pulled, then springs it back without tapping it", () => {
    const stage = settled();
    const drop = stage.blobs.find((b) => b.key === "drop:eggs")!;
    beginTouch(stage, DROP.x, DROP.y, 0, 24);
    moveTouch(stage, DROP.x - 60, DROP.y + 80);
    run(stage, 400);
    expect(Math.hypot(drop.cx - DROP.x, drop.cy - DROP.y)).toBeGreaterThan(60);
    endTouch(stage, DROP.x - 60, DROP.y + 80, 400);
    run(stage, 3000, 400);
    expect(Math.round(drop.cx)).toBe(DROP.x);
    expect(Math.round(drop.cy)).toBe(DROP.y);
    expect(stage.events.map((e) => e.kind)).toEqual(["lift"]);
  });

  it("keeps the ingredient drops hanging on the core: they follow it when it is pulled, then come back", () => {
    const stage = settled();
    const core = stage.blobs.find((b) => b.key === "a")!;
    const drop = stage.blobs.find((b) => b.key === "drop:eggs")!;
    expect(Math.round(drop.cx)).toBe(DROP.x);
    expect(Math.round(drop.cy)).toBe(DROP.y);
    beginTouch(stage, DISH.core.x, DISH.core.y, 0, 24);
    moveTouch(stage, DISH.core.x + 60, DISH.core.y + 60);
    run(stage, 1500);
    // La goutte garde sa place par rapport au noyau tiré, à un pixel près.
    expect(Math.abs(drop.cx - core.cx - (DROP.x - DISH.core.x))).toBeLessThan(
      1,
    );
    expect(Math.abs(drop.cy - core.cy - (DROP.y - DISH.core.y))).toBeLessThan(
      1,
    );
    endTouch(stage, DISH.core.x + 60, DISH.core.y + 60, 1500);
    run(stage, 3000, 1500);
    expect(Math.round(drop.cx)).toBe(DROP.x);
    expect(Math.round(drop.cy)).toBe(DROP.y);
  });

  it("sucks a held mood in with a gulp, lets it out again, and applies nothing until released inside", () => {
    const stage = settled();
    const core = stage.blobs.find((b) => b.key === "a")!;
    const mood = stage.blobs.find((b) => b.key === "mood:lazy")!;
    beginTouch(stage, MOOD.x, MOOD.y, 0, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y + 40);
    run(stage, 32);
    expect(stage.events.filter((e) => e.kind === "enter")).toHaveLength(1);
    expect(core.cr).toBeGreaterThan(DISH.core.r);
    run(stage, 1500, 32);
    expect(mood.cr).toBeCloseTo(DISH.moodR * DISH.suckScale, 0);
    expect(Math.round(mood.cx)).toBe(Math.round(core.cx));
    // Ressortie avant le lâcher : elle revient sous le doigt et reprend sa taille.
    moveTouch(stage, MOOD.x, MOOD.y - 200);
    run(stage, 1500, 1532);
    expect(Math.round(mood.cr)).toBe(DISH.moodR);
    expect(Math.round(mood.cx)).toBe(MOOD.x);
    endTouch(stage, MOOD.x, MOOD.y - 200, 3032);
    run(stage, 3000, 3032);
    expect(stage.events).not.toContainEqual({ kind: "mood", key: "mood:lazy" });
    expect(stage.events.filter((e) => e.kind === "enter")).toHaveLength(1);
  });

  it("swallows a mood released inside, then lets it grow back at its place", () => {
    const stage = settled();
    const mood = stage.blobs.find((b) => b.key === "mood:lazy")!;
    beginTouch(stage, MOOD.x, MOOD.y, 0, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y);
    run(stage, 300);
    endTouch(stage, DISH.core.x, DISH.core.y, 300);
    expect(stage.events).not.toContainEqual({ kind: "mood", key: "mood:lazy" });
    run(stage, 3000, 300);
    expect(stage.events).toContainEqual({ kind: "mood", key: "mood:lazy" });
    expect(Math.round(mood.cx)).toBe(MOOD.x);
    expect(Math.round(mood.cr)).toBe(DISH.moodR);
  });

  it("sucks a held satellite in the same way, promoted only on release inside", () => {
    const stage = settled();
    const sat = DISH.satellites[0]!;
    beginTouch(stage, sat.x, sat.y, 0, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y);
    run(stage, 300);
    moveTouch(stage, sat.x, sat.y + 10);
    endTouch(stage, sat.x, sat.y + 10, 300);
    expect(stage.events).not.toContainEqual({ kind: "promote", key: "b" });
    run(stage, 3000, 300);
    beginTouch(stage, sat.x, sat.y, 4000, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y);
    run(stage, 300, 4000);
    endTouch(stage, DISH.core.x, DISH.core.y, 4300);
    expect(stage.events.at(-1)).toEqual({ kind: "promote", key: "b" });
  });

  it("keeps a satellite released inside the core passing through it until it becomes the core", () => {
    const stage = settled();
    const sat = stage.blobs.find((b) => b.key === "b")!;
    beginTouch(stage, sat.x, sat.y, 0, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y);
    run(stage, 600);
    endTouch(stage, DISH.core.x, DISH.core.y, 600);
    // Les quelques images avant la nouvelle scène : le noyau ne l'éjecte pas.
    run(stage, 48, 600);
    expect(Math.hypot(sat.cx - DISH.core.x, sat.cy - DISH.core.y)).toBeLessThan(
      DISH.core.r,
    );
    setScene(stage, [
      { ...scene[1]!, role: "core", ...DISH.core },
      { ...scene[0]!, role: "satellite", ...DISH.satellites[0]! },
    ]);
    run(stage, 3000, 648);
    expect(sat.entry).toBe("none");
    expect(Math.round(sat.cr)).toBe(DISH.core.r);
  });

  it("lets a mood go home when the core it was entering is pushed away", () => {
    const stage = settled();
    const mood = stage.blobs.find((b) => b.key === "mood:lazy")!;
    tap(stage, MOOD.x, MOOD.y);
    run(stage, 100);
    setScene(
      stage,
      scene.filter((b) => b.role !== "core"),
    );
    run(stage, 3000, 100);
    expect(mood.entry).toBe("none");
    expect(Math.round(mood.cx)).toBe(MOOD.x);
    expect(stage.events).not.toContainEqual({ kind: "mood", key: "mood:lazy" });
  });

  it("swallows a tapped mood at once in reduced motion", () => {
    const stage = settled();
    stage.calm = true;
    tap(stage, MOOD.x, MOOD.y);
    run(stage, 32);
    expect(stage.events).toContainEqual({ kind: "mood", key: "mood:lazy" });
  });

  it("gives the same result for the same scene and touches", () => {
    const play = () => {
      const stage = settled();
      beginTouch(stage, MOOD.x, MOOD.y, 0, 24);
      moveTouch(stage, DISH.core.x + 100, DISH.core.y + 90);
      run(stage, 500);
      endTouch(stage, DISH.core.x + 100, DISH.core.y + 90, 500);
      run(stage, 200, 500);
      return stage.blobs.map((b) => [b.cx, b.cy, b.cr, b.vx, b.vy, b.vr]);
    };
    expect(play()).toEqual(play());
  });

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
    tap(stage, DROP.x, DROP.y);
    tap(stage, DISH.core.x, 860);
    expect(stage.events.map((e) => e.kind)).toEqual([
      "coreTap",
      "promote",
      "drop",
      "agent",
    ]);
  });

  it("tells a core pulled toward the agent from a touch (D-122, D-135)", () => {
    const stage = settled();
    beginTouch(stage, DISH.core.x, DISH.core.y, 0, 24);
    moveTouch(stage, DISH.core.x, DISH.core.y + 80);
    moveTouch(stage, DISH.core.x, DISH.core.y + 160);
    endTouch(stage, DISH.core.x, DISH.core.y + 160, 300);
    expect(stage.events.at(-1)?.kind).toBe("corePull");
  });

  it("brings a tapped mood into the core before changing the dish", () => {
    const stage = settled();
    tap(stage, MOOD.x, MOOD.y);
    expect(stage.events).toEqual([]);
    run(stage, 3000);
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

  describe("an assembly drop thrown (D-147)", () => {
    const throwable = () => {
      const stage = settled();
      stage.blobs.find((b) => b.key === "drop:eggs")!.throwable = true;
      return stage;
    };
    const fling = (
      stage: ReturnType<typeof createStage>,
      to: { x: number; y: number },
      ms: number,
    ) => {
      beginTouch(stage, DROP.x, DROP.y, 0, 24);
      moveTouch(stage, (DROP.x + to.x) / 2, (DROP.y + to.y) / 2, ms / 2);
      moveTouch(stage, to.x, to.y, ms);
      endTouch(stage, to.x, to.y, ms);
    };

    it("leaves when flung up or aside, and leaves its ghost", () => {
      const stage = throwable();
      fling(stage, { x: DROP.x - 30, y: DROP.y - 140 }, 120);
      expect(stage.events).toContainEqual({
        kind: "dropThrown",
        key: "drop:eggs",
      });
      expect(stage.ghost).toMatchObject({ x: DROP.x, y: DROP.y });
      tap(stage, DROP.x, DROP.y);
      expect(stage.events).toContainEqual({ kind: "ghost" });
    });

    it("comes back when pulled slowly, or dropped on the agent", () => {
      const slow = throwable();
      fling(slow, { x: DROP.x - 30, y: DROP.y - 140 }, 2000);
      expect(slow.events.some((e) => e.kind === "dropThrown")).toBe(false);
      const agent = throwable();
      fling(agent, { x: DISH.core.x, y: HEIGHT - 20 }, 120);
      expect(agent.events.some((e) => e.kind === "dropThrown")).toBe(false);
    });

    it("stays on a recipe", () => {
      const stage = settled();
      fling(stage, { x: DROP.x - 30, y: DROP.y - 140 }, 120);
      expect(stage.events.some((e) => e.kind === "dropThrown")).toBe(false);
    });
  });
});
