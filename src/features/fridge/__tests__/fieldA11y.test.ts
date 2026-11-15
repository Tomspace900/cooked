import { AISLES } from "@/design/tokens";
import type { FieldItem } from "@/engine/physics/field";
import type { Locale } from "@/i18n/translate";
import { bubbleA11yActions, FIELD_GESTURES } from "../fieldA11y";

const LOCALES: Locale[] = ["fr", "en"];
const HOME: Pick<FieldItem, "state" | "aisle">[] = [
  { state: "have", aisle: "dairy" },
];
const STORE: Pick<FieldItem, "state" | "aisle">[] = [
  { state: "buy", aisle: "produce" },
  { state: "taken", aisle: "household" },
];

/** Les noms d'actions d'une bulle ; « recat » couvre toutes les cibles « recat:<rayon> ». */
const names = (locale: Locale, b: Pick<FieldItem, "state" | "aisle">) =>
  bubbleA11yActions(locale, b).map((a) =>
    a.name.startsWith("recat:") ? "recat" : a.name,
  );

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

  it("offers every other aisle at the store and never a place change at home (D-069)", () => {
    const recat = (b: Pick<FieldItem, "state" | "aisle">) =>
      bubbleA11yActions("fr", b).filter((a) => a.name.startsWith("recat:"))
        .length;
    expect([recat(HOME[0]!), recat(STORE[0]!)]).toEqual([0, AISLES.length - 1]);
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
