import type { Locale } from "@/i18n/translate";
import {
  type A11yElement,
  agentA11y,
  coreA11y,
  DISH_GESTURES,
  dropA11y,
  hourA11y,
  mealsA11y,
  moodA11y,
  satelliteA11y,
} from "../dishA11y";
import { COOKING } from "../logic/__tests__/assemblyFixture";
import { rankDishes } from "../logic/deck";
import { CATALOG, item, NOW, recipe, STAPLES } from "./fixtures";

const LOCALES: Locale[] = ["fr", "en"];
const fit = rankDishes(
  [recipe("a", ["eggs"])],
  [item("eggs", 10)],
  NOW,
  "evening",
  STAPLES,
)[0]!;

/** Un exemple de chaque élément de matière du plat, dans une langue. */
function elements(
  locale: Locale,
): Record<keyof typeof DISH_GESTURES, A11yElement[]> {
  return {
    core: [coreA11y(locale, fit, "Tu as tout.")],
    leftoverCore: [coreA11y(locale, fit, "Au frigo depuis hier", false, true)],
    agent: [agentA11y(locale)],
    hour: [hourA11y(locale, "19:45", false), hourA11y(locale, "12:30", true)],
    satellite: [satelliteA11y(locale, fit)],
    mood: [moodA11y(locale, "lazy", fit)],
    meals: [
      mealsA11y(locale, 2, false, false),
      mealsA11y(locale, 4, true, false),
    ],
    assemblyDrop: [
      dropA11y(
        locale,
        { kind: "missing", catalogKey: "rice", listed: null },
        COOKING,
        true,
      ),
      dropA11y(
        locale,
        {
          kind: "present",
          catalogKey: "eggs",
          item: item("eggs", 3),
          orange: false,
        },
        COOKING,
        true,
      ),
    ],
    drop: [
      dropA11y(
        locale,
        {
          kind: "present",
          catalogKey: "eggs",
          item: item("eggs", 10),
          orange: false,
        },
        CATALOG,
      ),
      dropA11y(
        locale,
        {
          kind: "present",
          catalogKey: "eggs",
          item: item("eggs", 1),
          orange: true,
        },
        CATALOG,
      ),
      dropA11y(
        locale,
        { kind: "missing", catalogKey: "leeks", listed: null },
        CATALOG,
      ),
      dropA11y(
        locale,
        {
          kind: "missing",
          catalogKey: "leeks",
          listed: item("leeks", 0, {
            state: "buy",
            why: { source: "recipe", at: NOW },
          }),
        },
        CATALOG,
      ),
      dropA11y(
        locale,
        {
          kind: "missing",
          catalogKey: "leeks",
          listed: item("leeks", 0, {
            state: "buy",
            why: { source: "told", at: NOW },
          }),
        },
        CATALOG,
      ),
    ],
  };
}

describe("dish accessibility (D-059)", () => {
  it("gives every gesture of every dish element its named action", () => {
    LOCALES.forEach((locale) => {
      const all = elements(locale);
      (Object.keys(DISH_GESTURES) as (keyof typeof DISH_GESTURES)[]).forEach(
        (kind) => {
          const needed = Object.values(DISH_GESTURES[kind]);
          all[kind].forEach((element) => {
            const names = element.actions.map((a) => a.name);
            expect(needed.filter((name) => !names.includes(name))).toEqual([]);
          });
        },
      );
    });
  });

  it("labels every element and action in French and English, without an em dash", () => {
    const texts = LOCALES.flatMap((locale) =>
      Object.values(elements(locale))
        .flat()
        .flatMap((e) => [e.label, ...e.actions.map((a) => a.label)]),
    );
    expect(
      texts.filter((t) => !t.trim() || t.includes("—") || t.includes("{")),
    ).toEqual([]);
  });

  it("replaces a side of an assembly, removes a topping, and adds to the core (D-147)", () => {
    const [rice, egg] = elements("fr").assemblyDrop;
    expect(rice!.actions.at(-1)?.label).toBe("remplacer");
    expect(egg!.actions.at(-1)?.label).toBe("enlever");
    const assembled = rankDishes(
      [{ ...recipe("x", ["steak"]), key: "assembly:steak.panFried" }],
      [],
      NOW,
      "evening",
      STAPLES,
    )[0]!;
    expect(
      coreA11y("en", assembled, "").actions.find((a) => a.name === "variant")
        ?.label,
    ).toBe("add a side");
  });

  it("reads the meals bubble as adjustable, a plain text while cooking (D-132)", () => {
    expect(mealsA11y("fr", 2, false, false)).toMatchObject({
      label: "Nombre de repas",
      value: "2 repas",
    });
    expect(mealsA11y("en", 1, true, true)).toEqual({
      label: "Number of portions",
      value: "1 portion",
      actions: [],
    });
  });
});
