import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import type { Locale } from "@/i18n/translate";
import { startSession } from "../logic/cookSession";
import {
  cookedIngredients,
  defaultLeftovers,
  END_GESTURES,
  endA11y,
  endIngredients,
} from "../logic/ending";

const T0 = 1_000_000_000_000;
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;

describe("the end screen (D-133)", () => {
  it("keeps meals minus one by default, and draws the main ingredients by name only", () => {
    const session = startSession(dish, 2, T0);
    expect(defaultLeftovers(session)).toBe(1);
    expect(defaultLeftovers(startSession(dish, 1, T0))).toBe(0);
    const drops = endIngredients(session, CATALOG, "fr");
    expect(drops.map((d) => d.product)).toEqual(["rice", "chicken"]);
    expect(drops.every((d) => !/\d/.test(d.label))).toBe(true);
  });

  it("sends the quantities for the number of meals cooked", () => {
    const amounts = cookedIngredients(startSession(dish, 4, T0));
    expect(amounts.find((a) => a.product === "rice")?.amount).toBe("300 g");
  });

  it("gives the core finish and back, the bubble a portion count, in both languages", () => {
    const names = (Object.values(END_GESTURES.core) as string[]).sort();
    (["fr", "en"] as Locale[]).forEach((locale) => {
      const a11y = endA11y(locale, "Poulet miel-soja", 1);
      expect(a11y.core.actions.map((a) => a.name).sort()).toEqual(names);
      a11y.core.actions.forEach((a) => {
        expect(a.label.trim()).not.toBe("");
      });
      expect(a11y.bubble.value).toMatch(/^1 portion/);
    });
    expect(endA11y("fr", "Curry", 2).bubble.value).toBe("2 portions à garder");
  });
});
