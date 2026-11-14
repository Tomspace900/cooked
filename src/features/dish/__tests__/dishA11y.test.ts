import type { Locale } from "@/i18n/translate";
import {
  type A11yElement,
  breathA11y,
  coreA11y,
  DISH_GESTURES,
  dropA11y,
  moodA11y,
  satelliteA11y,
  seedA11y,
} from "../dishA11y";
import { rankDishes } from "../logic/deck";
import { item, NOW, recipe } from "./fixtures";

const LOCALES: Locale[] = ["fr", "en"];
const fit = rankDishes(
  [recipe("a", ["eggs"])],
  [item("eggs", 10)],
  NOW,
  "evening",
)[0]!;

/** Un exemple de chaque élément de matière du plat, dans une langue. */
function elements(
  locale: Locale,
): Record<keyof typeof DISH_GESTURES, A11yElement[]> {
  return {
    core: [coreA11y(locale, fit, "Tu as tout.")],
    breath: [breathA11y(locale)],
    seed: [seedA11y(locale)],
    satellite: [satelliteA11y(locale, fit)],
    mood: [moodA11y(locale, "lazy", fit)],
    drop: [
      dropA11y(locale, {
        kind: "present",
        catalogKey: "eggs",
        item: item("eggs", 10),
        orange: false,
      }),
      dropA11y(locale, {
        kind: "present",
        catalogKey: "eggs",
        item: item("eggs", 1),
        orange: true,
      }),
      dropA11y(locale, { kind: "missing", catalogKey: "leeks", listed: null }),
      dropA11y(locale, {
        kind: "missing",
        catalogKey: "leeks",
        listed: item("leeks", 0, { state: "buy", source: "recipe" }),
      }),
      dropA11y(locale, {
        kind: "missing",
        catalogKey: "leeks",
        listed: item("leeks", 0, { state: "buy", source: "told" }),
      }),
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
});
