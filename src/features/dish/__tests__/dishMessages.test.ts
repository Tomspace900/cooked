import type { Locale } from "@/i18n/translate";
import {
  type DishNotice,
  dishNoticeText,
  dishReason,
  dishWhisper,
  dropTap,
} from "../dishMessages";
import { type HangingDrop, rankDishes } from "../logic/deck";
import { CATALOG, item, NOW, recipe, STAPLES, TODAY } from "./fixtures";

const LOCALES: Locale[] = ["fr", "en"];

function fitOf(uses: string[], items = [item("eggs", 10)]) {
  return rankDishes([recipe("a", uses)], items, NOW, "evening", STAPLES)[0]!;
}

describe("dishReason", () => {
  it("says which orange products the dish saves, in both languages", () => {
    const fit = fitOf(
      ["chicken", "eggs"],
      [item("chicken", 1), item("eggs", 10)],
    );
    expect(LOCALES.map((l) => dishReason(l, fit, NOW, TODAY, CATALOG))).toEqual(
      [
        "À finir vite : blancs de poulet demain.",
        "Finish soon: chicken breasts tomorrow.",
      ],
    );
  });

  it("says what is missing, or that everything is there", () => {
    expect(
      LOCALES.map((l) =>
        dishReason(
          l,
          fitOf(["eggs", "leeks", "mushrooms"]),
          NOW,
          TODAY,
          CATALOG,
        ),
      ),
    ).toEqual([
      "Il te manque : poireaux et champignons.",
      "You’re missing: leeks and mushrooms.",
    ]);
    expect(dishReason("fr", fitOf(["eggs"]), NOW, TODAY, CATALOG)).toBe(
      "Tu as tout ce qu’il faut.",
    );
  });

  it("says both when the dish saves a product and misses another", () => {
    const fit = fitOf(["chicken", "leeks"], [item("chicken", 0)]);
    expect(dishReason("fr", fit, NOW, TODAY, CATALOG)).toBe(
      "À finir vite : blancs de poulet aujourd’hui. Il te manque : poireaux.",
    );
  });
});

describe("dishWhisper", () => {
  it("speaks of the moment, and counts the dishes at midday and in the evening", () => {
    expect([
      dishWhisper("fr", "evening", 2),
      dishWhisper("en", "midday", 3),
      dishWhisper("fr", "night", 1),
      dishWhisper("en", "evening", 1),
    ]).toEqual([
      "Ce soir, deux évidences.",
      "Three ideas for lunch.",
      "Tard. Quelque chose de doux, vite.",
      "Tonight, an easy one.",
    ]);
  });

  it("says warmly that there is no recipe yet", () => {
    expect(LOCALES.map((l) => dishWhisper(l, "evening", 0))).toEqual([
      "Je n’ai pas encore de recettes. Elles arrivent bientôt, promis.",
      "I don’t have any recipes yet. They’re coming soon, promise.",
    ]);
  });
});

describe("dishNoticeText", () => {
  it("answers every dish gesture in both languages, without an em dash", () => {
    const notices: DishNotice[] = [
      { kind: "shiver" },
      { kind: "noVariant" },
      { kind: "variant", recipe: recipe("b", ["eggs"]) },
      { kind: "mood", mood: "indulgent" },
      { kind: "moodSame", mood: "lazy" },
      { kind: "newBatch" },
      { kind: "breath" },
    ];
    const texts = LOCALES.flatMap((l) =>
      notices.map((n) => dishNoticeText(l, n)),
    );
    expect(texts.every((t) => t.length > 0 && !t.includes("—"))).toBe(true);
    expect(dishNoticeText("en", { kind: "mood", mood: "indulgent" })).toBe(
      "Indulgent: I’m changing the dish.",
    );
  });
});

describe("dropTap", () => {
  const ctx = {
    locale: "fr" as Locale,
    now: NOW,
    today: TODAY,
    recipe: recipe("a", ["leeks"], { short: "Riz-poireaux" }),
    newId: () => "new",
    catalog: CATALOG,
  };

  it("says where the copilot knows a present product from", () => {
    const drop: HangingDrop = {
      kind: "present",
      catalogKey: "chicken",
      item: item("chicken", 1),
      orange: true,
    };
    expect(dropTap(drop, ctx)).toEqual({
      message: "Blancs de poulet · à finir demain. Coché au magasin le 10/11.",
      write: null,
    });
  });

  it("adds a missing ingredient to the list, for this dish", () => {
    const { message, write } = dropTap(
      { kind: "missing", catalogKey: "leeks", listed: null },
      ctx,
    );
    expect(message).toBe(
      "Poireaux : ajouté aux courses, rayon fruits & légumes.",
    );
    expect(write).toMatchObject({
      kind: "create",
      item: {
        clientId: "new",
        catalogKey: "leeks",
        state: "buy",
        source: "recipe",
        why: "Pour riz-poireaux",
      },
    });
  });

  it("takes it off the list on a second touch, but leaves an item listed for another reason", () => {
    const fromDish = item("leeks", 0, { state: "buy", source: "recipe" });
    expect(
      dropTap({ kind: "missing", catalogKey: "leeks", listed: fromDish }, ctx),
    ).toEqual({
      message: "Poireaux : retiré des courses.",
      write: {
        kind: "update",
        clientId: fromDish.clientId,
        patch: { removedAt: NOW },
      },
    });
    const typed = item("leeks", 0, { state: "buy", source: "told" });
    expect(
      dropTap({ kind: "missing", catalogKey: "leeks", listed: typed }, ctx),
    ).toEqual({ message: "Poireaux : déjà sur ta liste.", write: null });
  });
});
