import type { BubbleSnapshot } from "@/engine/useField";
import {
  fridgeWhisper,
  noticeText,
  storeWhisper,
  whenLabel,
} from "../benchMessages";
import { BENCH_ITEMS } from "../data/benchItems";

// Mercredi 4 novembre 2026.
const WEDNESDAY = new Date(2026, 10, 4);

const snapshot = (): BubbleSnapshot[] =>
  BENCH_ITEMS.map((item, index) => ({ ...item, index, x: 0, y: 0, r: 28 }));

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
    expect(fridgeWhisper("fr", snapshot(), WEDNESDAY)).toBe(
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
    const chicken = BENCH_ITEMS.find((i) => i.key === "chicken")!;
    expect(noticeText("fr", { kind: "info", bubble: chicken }, WEDNESDAY)).toBe(
      "Blancs de poulet · à finir demain. Coché au magasin le 31/10.",
    );
  });
  it("says where a bought item went, with an estimated date (D-027, D-031)", () => {
    const item = (key: string) => BENCH_ITEMS.find((i) => i.key === key)!;
    const bought = [
      { ...item("onions"), state: "have" as const, daysLeft: 6 },
      { ...item("rice"), state: "have" as const, daysLeft: 300 },
      item("laundry"),
    ].map((bubble) => noticeText("fr", { kind: "bought", bubble }, WEDNESDAY));
    expect(bought).toEqual([
      "Oignons : au frigo. À finir mardi, estimé.",
      "Riz : rangé au placard.",
      "Lessive : acheté.",
    ]);
  });

  it("says a finished reserve is back on the list", () => {
    const rice = BENCH_ITEMS.find((i) => i.key === "rice")!;
    expect(noticeText("en", { kind: "emptied", bubble: rice }, WEDNESDAY)).toBe(
      "Rice: finished, back on your list. Touch its shadow to undo.",
    );
  });
});
