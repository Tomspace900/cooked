import type { Locale } from "@/i18n/translate";
import {
  NAV_SEED_GESTURES,
  type NavDestination,
  navSeedA11y,
} from "../navSeedA11y";

const LOCALES: Locale[] = ["fr", "en"];
const DESTINATIONS: NavDestination[] = ["home", "dish"];

describe("navigation dot accessibility (D-059)", () => {
  it("gives every gesture of the dot its named action, in both directions", () => {
    const needed = Object.values(NAV_SEED_GESTURES);
    LOCALES.forEach((locale) => {
      DESTINATIONS.forEach((to) => {
        const names = navSeedA11y(locale, to).actions.map((a) => a.name);
        expect(needed.filter((name) => !names.includes(name))).toEqual([]);
      });
    });
  });

  it("names where it leads, in French and English", () => {
    expect(
      LOCALES.flatMap((locale) =>
        DESTINATIONS.map((to) => navSeedA11y(locale, to).label),
      ),
    ).toEqual([
      "Aller chez toi",
      "Revenir au plat",
      "Go home",
      "Back to the dish",
    ]);
  });
});
