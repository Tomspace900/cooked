import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { COOKING } from "@/features/dish/logic/__tests__/assemblyFixture";
import { composeAssembly } from "@/features/dish/logic/assembly";
import {
  goToStep,
  startSession,
  startTimer,
  stopTimer,
} from "../logic/cookSession";
import { scoreOf } from "../logic/score";

const T0 = new Date(2026, 10, 24, 19, 45).getTime();
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;

describe("scoreOf (D-121, D-129)", () => {
  it("draws one lane per station, you first, and a bar per step", () => {
    const score = scoreOf(startSession(dish, 2, T0), T0, "fr");
    expect(score.lanes.map((l) => l.label)).toEqual([
      "toi",
      "rice cooker",
      "poêle",
    ]);
    expect(score.lanes.flatMap((l) => l.bars)).toHaveLength(dish.steps.length);
    expect(score.start).toBe("19:45");
    expect(score.ready).toBe("20:06");
    expect(score.now).toBe(0);
  });

  it("fills a running timer's bar and moves the play head", () => {
    const running = startTimer(startSession(dish, 2, T0), T0)!;
    const later = goToStep(running, 1, T0 + 10 * 60_000);
    const score = scoreOf(later, T0 + 10 * 60_000, "en");
    const rice = score.lanes.find((l) => l.key === "riceCooker")!.bars[0]!;
    expect(rice.progress).toBeCloseTo(0.5);
    expect(rice.tense).toBe("past");
    expect(score.now).toBeGreaterThan(0.3);
  });

  it("empties a stopped timer's bar, and fills the step on screen with the time spent on it (D-153, D-154)", () => {
    const stopped = stopTimer(startTimer(startSession(dish, 2, T0), T0)!, T0)!;
    const bars = (s: typeof stopped, at: number) =>
      scoreOf(s, at, "fr").lanes.flatMap((l) => l.bars);
    expect(bars(stopped, T0).find((b) => b.step === 0)!.progress).toBe(0);
    // Couper (4 min, sans minuteur), ouvert à T0 + 1 min : à moitié 2 min plus tard.
    const cutting = goToStep(stopped, 1, T0 + 60_000);
    const cut = bars(cutting, T0 + 60_000 + 120_000).find((b) => b.step === 1)!;
    expect(cut.tense).toBe("current");
    expect(cut.progress).toBeCloseTo(0.5);
  });

  it("keeps the bars still between two gestures, only the play head moves (D-155)", () => {
    // En retard : l'étape à l'écran et la suite glissaient d'une seconde à l'autre.
    const late = goToStep(startSession(dish, 2, T0), 1, T0 + 20 * 60_000);
    const at = (ms: number) => scoreOf(late, ms, "fr");
    const first = at(T0 + 20 * 60_000);
    const later = at(T0 + 21 * 60_000);
    const bars = (s: typeof first) =>
      s.lanes.flatMap((l) => l.bars.map((b) => [b.step, b.x, b.width]));
    expect(bars(later)).toEqual(bars(first));
    expect(later.now).toBeGreaterThan(first.now);
  });

  it("gives two assembly parts on the same station one lane (D-158)", () => {
    const fish = composeAssembly(
      {
        base: { product: "fishFingers", prep: "panFried" },
        sides: [{ product: "zucchini", prep: "panFried" }],
        topping: null,
      },
      COOKING,
      "fr",
    );
    const { updatedAt, ...cooked } = fish;
    const score = scoreOf(startSession(cooked, 1, T0), T0, "fr");
    expect(score.lanes.map((l) => l.key)).toEqual(["pan"]);
    expect(score.lanes[0]!.bars).toHaveLength(cooked.steps.length);
  });
});
