import { itemsOf } from "@/data/itemView";
import type { BubbleSnapshot } from "@/engine/useField";
import { buildDemoRows } from "@/features/fridge/logic/demoSeed";
import { itemNames, toFieldItem } from "@/features/fridge/logic/fieldItems";
import type { Locale } from "@/i18n/translate";
import { fridgeWhisper, noticeText, whenLabel } from "../fieldMessages";
import { CATALOG } from "./catalogFixture";

// Mercredi 4 novembre 2026.
const WEDNESDAY = new Date(2026, 10, 4);

/** La démo du `dev`, comme si elle était jouée ce mercredi : une bulle par partie de ligne. */
function demo(locale: Locale) {
  const items = itemsOf(buildDemoRows(WEDNESDAY.getTime()), CATALOG);
  return {
    items,
    names: itemNames(
      (catalogKey, part) =>
        items.find((i) => i.key === `${catalogKey}:${part}`),
      locale,
      CATALOG,
      () => undefined,
    ),
  };
}

const snapshot = (): BubbleSnapshot[] =>
  demo("fr").items.map((item, index) => ({
    ...toFieldItem(item, WEDNESDAY.getTime(), CATALOG),
    index,
    x: 0,
    y: 0,
    r: 28,
  }));
const fr = demo("fr").names;
const en = demo("en").names;
/** La bulle d'un produit : chez toi, sinon sur la liste. */
const bubble = (catalogKey: string) =>
  snapshot().find((b) => b.key === `${catalogKey}:home`) ??
  snapshot().find((b) => b.key === `${catalogKey}:list`)!;

describe("whenLabel", () => {
  it("says tomorrow, then a weekday, then around a date (D-097)", () => {
    expect([
      ...[1, 3, 9].map((d) => whenLabel("fr", d, WEDNESDAY)),
      whenLabel("en", 30, WEDNESDAY),
    ]).toEqual(["demain", "samedi", "vers le 13/11", "around 04/12"]);
  });
});

describe("fridgeWhisper", () => {
  it("names what to finish soon, the most urgent first, then the almost empty reserves not already on the list", () => {
    // Les pâtes sont presque vides, mais déjà à prendre au magasin : le bandeau n'en parle pas (handoff/docs/06).
    expect(fridgeWhisper("fr", snapshot(), WEDNESDAY, fr)).toBe(
      "À finir vite : poulet demain, crème vendredi et steak vendredi. Presque plus de soja.",
    );
    expect(fridgeWhisper("en", snapshot(), WEDNESDAY, en)).toBe(
      "Finish soon: chicken tomorrow, cream Friday and beef Friday. Almost out of soy.",
    );
  });

  it("says nothing when nothing presses", () => {
    const calm = snapshot().filter((b) => b.state !== "have");
    expect(fridgeWhisper("fr", calm, WEDNESDAY, fr)).toBeNull();
  });

  it("says one thing at a time, without an em dash, in both languages", () => {
    const texts = (["fr", "en"] as const).map((locale) =>
      fridgeWhisper(locale, snapshot(), WEDNESDAY, locale === "fr" ? fr : en),
    );
    expect(
      texts.filter((t) => !t || t.includes("—") || t.includes("\n")),
    ).toEqual([]);
  });
});

describe("noticeText", () => {
  it("says where the copilot knows a fridge item from", () => {
    expect(
      noticeText(
        "fr",
        { kind: "info", bubble: bubble("chicken") },
        WEDNESDAY,
        fr,
      ),
    ).toBe("Blancs de poulet · à finir demain. Coché au magasin le 01/11.");
  });
  it("says where at home a bought item went, with an estimated date (D-027, D-031, D-069)", () => {
    const bought = [
      { ...bubble("onions"), state: "have" as const, daysLeft: 6 },
      { ...bubble("rice"), state: "have" as const, daysLeft: 300 },
      { ...bubble("laundry"), state: "have" as const, daysLeft: 999 },
    ].map((b) =>
      noticeText("fr", { kind: "bought", bubble: b }, WEDNESDAY, fr),
    );
    expect(bought).toEqual([
      "Oignons → corbeille. À finir mardi.",
      "Riz → placard.",
      "Lessive → ménage & salle de bain.",
    ]);
  });

  it("says a finished reserve is back on the list", () => {
    expect(
      noticeText(
        "en",
        { kind: "emptied", bubble: bubble("rice") },
        WEDNESDAY,
        en,
      ),
    ).toBe("Rice: finished, back on your list.");
  });
});
