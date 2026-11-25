import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { COOKING } from "@/features/dish/logic/__tests__/assemblyFixture";
import { composeAssembly } from "@/features/dish/logic/assembly";
import { goToStep, startSession, startTimer } from "../logic/cookSession";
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

  it("gives two assembly parts on the same station two lanes (D-140)", () => {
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
    expect(score.lanes.map((l) => l.key)).toEqual([
      "pan:zucchini",
      "pan:fishFingers",
    ]);
  });
});
