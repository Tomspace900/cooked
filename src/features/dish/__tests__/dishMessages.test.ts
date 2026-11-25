import type { Locale } from "@/i18n/translate";
import {
  type DishNotice,
  dishNoticeText,
  dishReason,
  dishWhisper,
  dropTap,
  leftoverSince,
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
  it("stays silent when there are dishes: they speak for themselves", () => {
    expect(LOCALES.map((l) => dishWhisper(l, 2))).toEqual([null, null]);
  });

  it("says warmly that there is no recipe yet", () => {
    expect(LOCALES.map((l) => dishWhisper(l, 0))).toEqual([
      "Je n’ai pas encore de recettes.",
      "I don’t have any recipes yet.",
    ]);
  });
});

describe("dishNoticeText", () => {
  it("answers every dish gesture in both languages, without an em dash", () => {
    const notices: DishNotice[] = [
      { kind: "noVariant" },
      { kind: "variant", recipe: recipe("b", ["eggs"]) },
      { kind: "mood", mood: "indulgent" },
      { kind: "moodSame", mood: "lazy" },
      { kind: "newBatch" },
      { kind: "agent" },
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

describe("leftoverSince (D-135)", () => {
  const DAY = 86_400_000;
  it("says how long the leftovers have been in the fridge", () => {
    const cooked = NOW - 2 * DAY;
    expect(leftoverSince("fr", { expiresAt: cooked + 3 * DAY }, 3, NOW)).toBe(
      "Au frigo depuis 2 jours",
    );
    expect(leftoverSince("en", { expiresAt: NOW + 2 * DAY }, 3, NOW)).toBe(
      "In the fridge since yesterday",
    );
    expect(leftoverSince("fr", {}, 3, NOW)).toBe("");
  });
});
