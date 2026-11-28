import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import type { Locale } from "@/i18n/translate";
import {
  COOK_GESTURE_ACTIONS,
  type CookActionName,
  cookA11y,
} from "../cookA11y";
import { cookGestureOf, startsOnSystemEdge } from "../logic/cookGestures";
import { goToStep, startSession, startTimer } from "../logic/cookSession";
import { cookView } from "../logic/cookView";

const T0 = new Date(2026, 10, 24, 19, 45).getTime();
const LOCALES: Locale[] = ["fr", "en"];
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;
const fresh = startSession(dish, 4, T0);
const running = startTimer(fresh, T0)!;

describe("cookA11y (D-059, D-123)", () => {
  it("gives every cooking gesture its named action across the timer states", () => {
    const names = new Set<CookActionName>(
      [fresh, running, goToStep(running, 2, T0)].flatMap((session) =>
        cookA11y(
          "fr",
          cookView(session, T0, "fr", CATALOG),
          session.current,
        ).actions.map((a) => a.name),
      ),
    );
    expect([...names].sort()).toEqual(
      (Object.keys(COOK_GESTURE_ACTIONS) as CookActionName[]).sort(),
    );
  });

  it("offers start on a ready timer, +1 min and stop on a running one", () => {
    const names = (session: typeof fresh) =>
      cookA11y(
        "en",
        cookView(session, T0, "en", CATALOG),
        session.current,
      ).actions.map((a) => a.name);
    expect(names(fresh)).toEqual(["next", "startTimer", "exit"]);
    expect(names(running)).toEqual(["next", "addMinute", "stopTimer", "exit"]);
  });

  it("labels every action in French and English, without an em dash", () => {
    LOCALES.forEach((locale) => {
      [fresh, running].forEach((session) => {
        const a11y = cookA11y(
          locale,
          cookView(session, T0, locale, CATALOG),
          session.current,
        );
        a11y.actions.forEach((a) => {
          expect(a.label.trim()).not.toBe("");
          expect(a.label).not.toContain("—");
        });
        expect(a11y.label).not.toContain("{");
      });
    });
  });
});

describe("cookGestureOf (D-123)", () => {
  it("reads ← next, → previous, ↑ +1 min, ↓ exit and a tap, with the mockup thresholds", () => {
    expect(cookGestureOf(-80, 10)).toBe("next");
    expect(cookGestureOf(80, -10)).toBe("previous");
    expect(cookGestureOf(5, -90)).toBe("addMinute");
    expect(cookGestureOf(-10, 130)).toBe("exit");
    expect(cookGestureOf(3, 4)).toBe("tap");
    expect(cookGestureOf(-40, 30)).toBe("none");
  });

  it("leaves the system edges to Android (back, home)", () => {
    const edge = { side: 28, bottom: 60 };
    expect(startsOnSystemEdge(10, 400, 400, 900, edge)).toBe(true);
    expect(startsOnSystemEdge(390, 400, 400, 900, edge)).toBe(true);
    expect(startsOnSystemEdge(200, 880, 400, 900, edge)).toBe(true);
    expect(startsOnSystemEdge(200, 400, 400, 900, edge)).toBe(false);
  });
});

describe("cookView", () => {
  it("shows the step, ready time, scaled ingredients and an empty timer bubble", () => {
    const view = cookView(fresh, T0, "fr", CATALOG);
    expect(view.eyebrow).toBe("Étape 1/6 · prêt vers 20:06");
    expect(view.delay).toBeNull();
    expect(view.timer).toEqual({ kind: "ready", text: "20:00" });
    expect(view.stepTimer).toMatchObject({ left: "20:00", level: 0 });
    expect(view.liquid).toBeNull();
    // Le nombre et son unité ne se séparent pas en fin de ligne.
    expect(view.ingredients[0]).toMatch(/· 300\u00A0g$/);
  });

  it("counts a running timer down in its bubble and in the page liquid", () => {
    const view = cookView(running, T0 + 60_000, "fr", CATALOG);
    expect(view.timer).toMatchObject({ kind: "running", text: "19:00" });
    expect(view.stepTimer?.left).toBe("19:00");
    expect(view.stepTimer?.level).toBeCloseTo(19 / 20);
    expect(view.liquid?.level).toBeCloseTo(19 / 20);
  });

  it("fills the page with the liquid of the step on screen only", () => {
    const elsewhere = goToStep(running, 1, T0);
    const view = cookView(elsewhere, T0 + 60_000, "fr", CATALOG);
    expect(view.pills.map((p) => p.tag)).toEqual(["riz"]);
    expect(view.liquid).toBeNull();
  });

  it("says when a later step starts, and nothing when it is time (D-154)", () => {
    // Le poulet est prévu à 19:50 : ouvert à 19:46, il dit « dans 4 min ».
    const ahead = goToStep(running, 2, T0 + 60_000);
    expect(cookView(ahead, T0 + 60_000, "fr", CATALOG).startsIn).toBe(
      "dans 4\u00A0min",
    );
    expect(cookView(fresh, T0, "fr", CATALOG).startsIn).toBeNull();
  });

  it("shows other active timers as bubbles", () => {
    const last = goToStep(running, dish.steps.length - 1, T0);
    const view = cookView(last, T0, "en", CATALOG);
    expect(view.pills.map((p) => p.text)).toEqual(["riz · 20:00"]);
  });
});
