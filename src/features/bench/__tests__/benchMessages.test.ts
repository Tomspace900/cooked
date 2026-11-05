import type { BubbleSnapshot } from "@/engine/useField";
import { buildDemoItems } from "@/features/fridge/logic/demoSeed";
import { itemNames, toFieldItem } from "@/features/fridge/logic/fieldItems";
import type { Locale } from "@/i18n/translate";
import {
  fridgeWhisper,
  noticeText,
  storeWhisper,
  whenLabel,
} from "../benchMessages";
import { BENCH_ITEMS } from "../data/benchItems";

// Mercredi 4 novembre 2026.
const WEDNESDAY = new Date(2026, 10, 4);

/** La démo du `dev`, avec les clés du banc pour identifiants, comme si elle était jouée ce mercredi. */
function demo(locale: Locale) {
  const keys = BENCH_ITEMS.map((b) => b.key);
  let next = 0;
  const items = buildDemoItems(
    locale,
    WEDNESDAY.getTime(),
    () => keys[next++]!,
  );
  const byKey = new Map(
    items.map((item) => [item.clientId, { ...item, updatedAt: 0 }]),
  );
  return {
    items: [...byKey.values()],
    names: itemNames((key) => byKey.get(key), locale),
  };
}

const snapshot = (): BubbleSnapshot[] =>
  demo("fr").items.map((item, index) => ({
    ...toFieldItem(item, WEDNESDAY.getTime()),
    index,
    x: 0,
    y: 0,
    r: 28,
  }));
const fr = demo("fr").names;
const en = demo("en").names;
const bubble = (key: string) => snapshot().find((b) => b.key === key)!;

describe("whenLabel", () => {
  it("says tomorrow, then a weekday, then a number of days", () => {
    expect([1, 3, 9].map((d) => whenLabel("fr", d, WEDNESDAY))).toEqual([
      "demain",
      "samedi",
      "dans 9 j",
    ]);
  });
});

describe("fridgeWhisper", () => {
  it("names what to finish soon, the most urgent first, then the almost empty reserves", () => {
    expect(fridgeWhisper("fr", snapshot(), WEDNESDAY, fr)).toBe(
      "À finir vite : poulet demain, crème vendredi et steak vendredi. Presque plus de soja et penne.",
    );
  });
});

describe("storeWhisper", () => {
  it("counts what is left to grab", () => {
    expect(storeWhisper("en", snapshot())).toBe("20 to grab, in aisle order.");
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
    ).toBe("Blancs de poulet · à finir demain. Coché au magasin le 31/10.");
  });
  it("says where a bought item went, with an estimated date (D-027, D-031)", () => {
    const bought = [
      { ...bubble("onions"), state: "have" as const, daysLeft: 6 },
      { ...bubble("rice"), state: "have" as const, daysLeft: 300 },
      bubble("laundry"),
    ].map((b) =>
      noticeText("fr", { kind: "bought", bubble: b }, WEDNESDAY, fr),
    );
    expect(bought).toEqual([
      "Oignons : au frigo. À finir mardi, estimé.",
      "Riz : rangé au placard.",
      "Lessive : acheté.",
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
    ).toBe("Rice: finished, back on your list. Touch its shadow to undo.");
  });
});
