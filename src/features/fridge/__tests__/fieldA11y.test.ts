import { AISLES, PLACES } from "@/design/tokens";
import type { FieldItem } from "@/engine/physics/field";
import type { Locale } from "@/i18n/translate";
import { bubbleA11yActions, FIELD_GESTURES } from "../fieldA11y";

const LOCALES: Locale[] = ["fr", "en"];
type Bubble = Pick<FieldItem, "state" | "aisle" | "place" | "catalogKey">;
const HOME: Bubble[] = [
  { state: "have", aisle: "dairy", place: "fridge", catalogKey: "milk" },
];
const STORE: Bubble[] = [
  { state: "buy", aisle: "produce", place: "fridge", catalogKey: "lemons" },
  { state: "taken", aisle: "household", place: "household" },
];

/** Les noms d'actions d'une bulle ; « recat » et « place » couvrent toutes leurs cibles. */
const names = (locale: Locale, b: Bubble) =>
  bubbleA11yActions(locale, b).map((a) => a.name.replace(/:.*$/, ""));

describe("field accessibility (D-059)", () => {
  it("gives every gesture of a bubble its named action, at home and at the store", () => {
    LOCALES.forEach((locale) => {
      const missing = [
        ...HOME.map((b) => [b, FIELD_GESTURES.home] as const),
        ...STORE.map((b) => [b, FIELD_GESTURES.store] as const),
      ].flatMap(([b, gestures]) =>
        Object.values(gestures).filter(
          (name) => !names(locale, b).includes(name),
        ),
      );
      expect(missing).toEqual([]);
    });
  });

  it("offers every other aisle at the store and every other place at home (D-162)", () => {
    const count = (b: Bubble, prefix: string) =>
      bubbleA11yActions("fr", b).filter((a) => a.name.startsWith(prefix))
        .length;
    expect([
      count(HOME[0]!, "recat:"),
      count(HOME[0]!, "place:"),
      count(STORE[0]!, "recat:"),
      count(STORE[0]!, "place:"),
    ]).toEqual([0, PLACES.length - 1, AISLES.length - 1, 0]);
  });

  it("offers no place change for a word that is not a product yet", () => {
    const word: Bubble = { ...HOME[0]!, catalogKey: undefined };
    expect(
      bubbleA11yActions("fr", word).filter((a) => a.name.startsWith("place:")),
    ).toEqual([]);
  });

  it("labels every action in French and English, without an em dash", () => {
    const labels = LOCALES.flatMap((locale) =>
      [...HOME, ...STORE].flatMap((b) =>
        bubbleA11yActions(locale, b).map((a) => a.label),
      ),
    );
    expect(
      labels.filter((t) => !t.trim() || t.includes("—") || t.includes("{")),
    ).toEqual([]);
  });
});
