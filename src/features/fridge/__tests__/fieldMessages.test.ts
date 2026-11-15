import type { BubbleSnapshot } from "@/engine/useField";
import { buildDemoItems } from "@/features/fridge/logic/demoSeed";
import { itemNames, toFieldItem } from "@/features/fridge/logic/fieldItems";
import type { Locale } from "@/i18n/translate";
import { DEMO_ITEMS } from "../data/demoItems";
import {
  fridgeWhisper,
  noticeText,
  storeWhisper,
  whenLabel,
} from "../fieldMessages";
import { CATALOG } from "./catalogFixture";

// Mercredi 4 novembre 2026.
const WEDNESDAY = new Date(2026, 10, 4);

/** La démo du `dev`, avec ses clés pour identifiants, comme si elle était jouée ce mercredi. */
function demo(locale: Locale) {
  const keys = DEMO_ITEMS.map((b) => b.key);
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
    names: itemNames((key) => byKey.get(key), locale, CATALOG),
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
  it("names what to finish soon, the most urgent first, then the almost empty reserves not already on the list", () => {
    // Les pâtes sont presque vides, mais déjà à prendre au magasin : le bandeau n'en parle pas (handoff/docs/06).
    expect(fridgeWhisper("fr", snapshot(), WEDNESDAY, fr)).toBe(
      "À finir vite : poulet demain, crème vendredi et steak vendredi. Presque plus de soja.",
    );
    expect(fridgeWhisper("en", snapshot(), WEDNESDAY, en)).toBe(
      "Finish soon: chicken tomorrow, cream Friday and beef Friday. Almost out of soy.",
    );
  });

  it("stays calm when nothing presses", () => {
    const calm = snapshot().filter((b) => b.state !== "have");
    expect(fridgeWhisper("fr", calm, WEDNESDAY, fr)).toBe(
      "Rien ne presse chez toi.",
    );
  });
});

describe("storeWhisper", () => {
  it("counts what is left to grab", () => {
    expect(storeWhisper("en", snapshot())).toBe("20 to grab, in aisle order.");
  });

  it("counts the cart too, then says everything is in it (D-027)", () => {
    const list = snapshot().filter((b) => b.state !== "have");
    const someTaken = list.map((b, i) =>
      i < 3 ? { ...b, state: "taken" as const } : b,
    );
    const allTaken = list.map((b) => ({ ...b, state: "taken" as const }));
    expect([
      storeWhisper("fr", someTaken),
      storeWhisper("fr", allTaken),
      storeWhisper("en", allTaken),
      storeWhisper("fr", []),
    ]).toEqual([
      "17 à prendre, 3 dans ton panier.",
      "Tout est dans ton panier. Amène-les vers toi pour ranger.",
      "Everything’s in your cart. Bring them to you to put them away.",
      "Liste vide. Touche le souffle pour ajouter.",
    ]);
  });

  it("says one thing at a time, without an em dash, in both languages", () => {
    const texts = (["fr", "en"] as const).flatMap((locale) => [
      fridgeWhisper(locale, snapshot(), WEDNESDAY, locale === "fr" ? fr : en),
      storeWhisper(locale, snapshot()),
    ]);
    expect(texts.filter((t) => t.includes("—") || t.includes("\n"))).toEqual(
      [],
    );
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
    ).toBe("Rice: finished, back on your list. Touch its shadow to undo.");
  });
});
