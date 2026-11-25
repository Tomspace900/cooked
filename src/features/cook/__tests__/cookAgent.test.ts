import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { COOKING } from "@/features/dish/logic/__tests__/assemblyFixture";
import { composeAssembly } from "@/features/dish/logic/assembly";
import {
  cookingContext,
  correctedSteps,
  runCookCommand,
} from "../logic/cookAgent";
import { startSession, startTimer, timerOf } from "../logic/cookSession";
import { timerEnd } from "../logic/schedule";

const T0 = 1_000_000_000_000;
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;
const fresh = startSession(dish, 2, T0);
const session = (o: ReturnType<typeof runCookCommand>) => {
  if (o.kind !== "session") throw new Error(o.kind);
  return o.session;
};

describe("runCookCommand (D-128)", () => {
  it("runs next, « lance le riz », +1 min and stop like the gestures", () => {
    const second = session(runCookCommand(fresh, "next", null, T0));
    expect(second.current).toBe(1);
    const rice = session(runCookCommand(second, "startTimer", "riz", T0));
    expect(rice.current).toBe(0);
    expect(timerOf(rice, 0)).toBeDefined();
    const longer = session(runCookCommand(rice, "addMinute", "riz", T0));
    expect(timerEnd(timerOf(longer, 0)!)).toBe(
      T0 + (dish.steps[0]!.timerSec + 60) * 1000,
    );
    expect(
      timerOf(session(runCookCommand(longer, "stopTimer", null, T0)), 0)
        ?.stoppedAt,
    ).toBe(T0);
  });

  it("refuses what cannot be done, exits, and finishes through the end screen (D-133)", () => {
    expect(runCookCommand(fresh, "stopTimer", null, T0).kind).toBe("refused");
    expect(runCookCommand(fresh, "exit", null, T0).kind).toBe("exit");
    const ending = session(runCookCommand(fresh, "finish", null, T0));
    expect(ending.ending).toBe(true);
    expect(runCookCommand(ending, "finish", null, T0).kind).toBe("finish");
  });
});

describe("the cooking context and corrections (D-127, D-128, D-140)", () => {
  it("sends the step and the timers with each sentence", () => {
    const context = cookingContext(startTimer(fresh, T0)!, T0 + 60_000);
    expect(context).toMatchObject({
      recipe: "honeySoyChicken",
      step: 1,
      steps: dish.steps.length,
      timers: [{ tag: "riz", left: "19:00", step: 1 }],
      ending: false,
    });
  });

  it("takes a corrected recipe, and a corrected prep in an assembly", () => {
    const longer = {
      ...dish,
      steps: dish.steps.map((s, i) => (i === 0 ? { ...s, timerSec: 1500 } : s)),
      updatedAt: 1,
    };
    expect(correctedSteps(fresh, [longer], COOKING, "fr")?.[0]?.timerSec).toBe(
      1500,
    );
    expect(
      correctedSteps(fresh, [{ ...dish, updatedAt: 1 }], COOKING, "fr"),
    ).toBeNull();
    const assembly = {
      base: { product: "steak", prep: "panFried" },
      sides: [],
      topping: null,
    };
    const { updatedAt, ...steak } = composeAssembly(assembly, COOKING, "fr");
    const cooking = startSession(steak, 1, T0);
    const corrected = COOKING.map((p) =>
      p.key === "steak"
        ? {
            ...p,
            preps: p.preps!.map((prep) => ({
              ...prep,
              steps: prep.steps.map((st) => ({ ...st, timerSec: 420 })),
            })),
          }
        : p,
    );
    expect(correctedSteps(cooking, [], corrected, "fr")?.[0]?.timerSec).toBe(
      420,
    );
    expect(correctedSteps(cooking, [], COOKING, "fr")).toBeNull();
  });
});
