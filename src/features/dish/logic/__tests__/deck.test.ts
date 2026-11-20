import { item, NOW, recipe, STAPLES } from "../../__tests__/fixtures";
import {
  arrangeDeck,
  dealDeck,
  hangingDrops,
  momentStamp,
  moodChoices,
  nextVariant,
  pushedNow,
  rankDishes,
  swapToVariant,
  withPushed,
} from "../deck";

const keys = (fits: { recipe: { key: string } }[]) =>
  fits.map((fit) => fit.recipe.key);

describe("rankDishes", () => {
  it("puts first a dish that saves an orange product, the most urgent first", () => {
    const recipes = [
      recipe("calm", ["zucchini", "eggs"], { moments: ["evening"] }),
      recipe("cream", ["thickCream"]),
      recipe("chicken", ["chicken", "rice"]),
    ];
    const items = [
      item("zucchini", 6),
      item("eggs", 10),
      item("thickCream", 2),
      item("chicken", 1),
      item("rice", 300, { isReserve: true }),
    ];
    expect(keys(rankDishes(recipes, items, NOW, "evening", STAPLES))).toEqual([
      "chicken",
      "cream",
      "calm",
    ]);
  });

  it("puts first, at equal urgency, the dish with the fewest missing ingredients, then the one marked for the moment", () => {
    const recipes = [
      recipe("twoMissing", ["leeks", "mushrooms", "eggs"]),
      recipe("oneMissing", ["leeks", "eggs"]),
      recipe("oneMissingNow", ["mushrooms", "eggs"], { moments: ["evening"] }),
    ];
    expect(
      keys(rankDishes(recipes, [item("eggs", 10)], NOW, "evening", STAPLES)),
    ).toEqual(["oneMissingNow", "oneMissing", "twoMissing"]);
  });

  it("never counts a staple as missing (oil, salt, spices, D-064)", () => {
    const [fit] = rankDishes(
      [recipe("a", ["eggs", "oil", "salt"])],
      [item("eggs", 10)],
      NOW,
      "evening",
      STAPLES,
    );
    expect(fit!.missing).toEqual([]);
  });

  it("ignores items that are not in the fridge or were removed", () => {
    const [fit] = rankDishes(
      [recipe("a", ["eggs", "leeks"])],
      [item("eggs", 1, { state: "buy" }), item("leeks", 1, { removedAt: NOW })],
      NOW,
      "evening",
      STAPLES,
    );
    expect(fit!.missing).toEqual(["eggs", "leeks"]);
    expect(fit!.saves).toBeNull();
  });
});

describe("dealDeck", () => {
  const items = [item("eggs", 10), item("rice", 300)];
  const ranked = rankDishes(
    [
      recipe("a", ["eggs"]),
      recipe("b", ["rice"]),
      recipe("c", ["eggs", "rice", "leeks"]),
      recipe("d", ["eggs", "leeks", "mushrooms"]),
      recipe("e", ["leeks", "mushrooms", "zucchini"]),
    ],
    items,
    NOW,
    "evening",
    STAPLES,
  );

  it("serves up to three dishes missing at most two ingredients", () => {
    expect(keys(dealDeck(ranked, []).deck)).toEqual(["a", "b", "c"]);
  });

  it("leaves out a dish missing three ingredients", () => {
    expect(keys(dealDeck(ranked, ["a", "b", "c", "d"]).deck)).toEqual(["e"]);
    expect(keys(dealDeck(ranked, ["a", "b"]).deck)).toEqual(["c", "d"]);
  });

  it("serves the best ranked dish alone when none is eligible", () => {
    const far = rankDishes(
      [
        recipe("x", ["leeks", "mushrooms", "zucchini"]),
        recipe("y", ["leeks", "mushrooms", "zucchini", "eggs"]),
      ],
      [],
      NOW,
      "evening",
      STAPLES,
    );
    expect(keys(dealDeck(far, []).deck)).toEqual(["x"]);
  });

  it("serves no core when the base is empty", () => {
    expect(dealDeck([], [])).toEqual({ deck: [], renewed: false });
  });

  it("deals a fresh batch when the whole base has been pushed", () => {
    const all = dealDeck(ranked, ["a", "b", "c", "d", "e"]);
    expect(all.renewed).toBe(true);
    expect(keys(all.deck)).toEqual(["a", "b", "c"]);
    expect(dealDeck(ranked, ["a"]).renewed).toBe(false);
  });
});

describe("pushed dishes", () => {
  const evening = momentStamp(new Date(2026, 10, 13, 19, 45));

  it("stay pushed until the next moment", () => {
    const stored = withPushed(null, evening, "a");
    expect(
      pushedNow(stored, momentStamp(new Date(2026, 10, 13, 22, 0))),
    ).toEqual(["a"]);
    expect(
      pushedNow(stored, momentStamp(new Date(2026, 10, 13, 23, 30))),
    ).toEqual([]);
  });

  it("keep one night across midnight", () => {
    expect(momentStamp(new Date(2026, 10, 14, 1, 0))).toBe(
      momentStamp(new Date(2026, 10, 13, 23, 30)),
    );
    expect(momentStamp(new Date(2026, 10, 13, 23, 30))).toBe(
      "2026-11-13:night",
    );
  });

  it("are not counted twice", () => {
    const stored = withPushed(withPushed(null, evening, "a"), evening, "a");
    expect(stored.keys).toEqual(["a"]);
  });
});

describe("moodChoices", () => {
  const ranked = rankDishes(
    [
      recipe("lazyFar", ["leeks", "mushrooms", "zucchini"], {
        moods: ["lazy"],
      }),
      recipe("lazyNear", ["eggs", "leeks"], { moods: ["lazy"] }),
      recipe("lazyBest", ["eggs"], { moods: ["lazy", "indulgent"] }),
    ],
    [item("eggs", 10)],
    NOW,
    "evening",
    STAPLES,
  );

  it("brings the best ranked dish of each mood, and hides a mood without a recipe", () => {
    expect(
      moodChoices(ranked, []).map((c) => `${c.mood}:${c.fit.recipe.key}`),
    ).toEqual(["lazy:lazyBest", "indulgent:lazyBest"]);
  });

  it("skips pushed dishes, then falls back on the best of the mood", () => {
    expect(
      moodChoices(ranked, ["lazyBest"]).map((c) => c.fit.recipe.key),
    ).toEqual(["lazyNear", "lazyBest"]);
  });
});

describe("nextVariant", () => {
  const rank = (recipes: ReturnType<typeof recipe>[]) =>
    rankDishes(recipes, [item("eggs", 10)], NOW, "evening", STAPLES);
  const at = (ranked: ReturnType<typeof rank>, key: string) =>
    ranked.find((f) => f.recipe.key === key)!;

  it("finds the variant from the old single field, or none", () => {
    const ranked = rank([
      recipe("a", ["eggs"], { variantKey: "a2" }),
      recipe("a2", ["eggs", "leeks"], { variantKey: "a" }),
      recipe("b", ["eggs"]),
    ]);
    expect(nextVariant(ranked, at(ranked, "a"), null, [])?.fit.recipe.key).toBe(
      "a2",
    );
    expect(nextVariant(ranked, at(ranked, "b"), null, [])).toBeNull();
  });

  it("holds both ways, even written on one side only", () => {
    const ranked = rank([
      recipe("tiramisu", ["eggs"]),
      recipe("speculoos", ["eggs"], { variantKeys: ["tiramisu"] }),
    ]);
    expect(
      nextVariant(ranked, at(ranked, "tiramisu"), null, [])?.fit.recipe.key,
    ).toBe("speculoos");
    expect(
      nextVariant(ranked, at(ranked, "speculoos"), null, [])?.fit.recipe.key,
    ).toBe("tiramisu");
  });

  it("goes through the variants, the most doable first, then back to the start", () => {
    const ranked = rank([
      recipe("a", ["eggs"], { variantKeys: ["far", "near"] }),
      recipe("far", ["eggs", "leeks", "ham"]),
      recipe("near", ["eggs", "leeks"]),
      // Variante d'une variante : hors du cycle de « a ».
      recipe("other", ["eggs"], { variantKeys: ["near"] }),
    ]);
    const seen: string[] = [];
    let core = at(ranked, "a");
    let origin: string | null = null;
    [1, 2, 3].forEach(() => {
      const next = nextVariant(ranked, core, origin, [])!;
      seen.push(next.fit.recipe.key);
      core = next.fit;
      origin = next.origin;
    });
    expect(seen).toEqual(["near", "far", "a"]);
  });

  it("starts again from the core when it left the family", () => {
    const ranked = rank([
      recipe("a", ["eggs"], { variantKeys: ["a2"] }),
      recipe("a2", ["eggs"]),
      recipe("b", ["eggs"], { variantKeys: ["b2"] }),
      recipe("b2", ["eggs"]),
    ]);
    expect(nextVariant(ranked, at(ranked, "b"), "a", [])).toEqual({
      fit: at(ranked, "b2"),
      origin: "b",
    });
  });

  it("skips a pushed dish, never the core", () => {
    const ranked = rank([
      recipe("a", ["eggs"], { variantKeys: ["a2", "a3"] }),
      recipe("a2", ["eggs"]),
      recipe("a3", ["eggs"]),
    ]);
    expect(
      nextVariant(ranked, at(ranked, "a"), null, ["a2"])?.fit.recipe.key,
    ).toBe("a3");
    expect(nextVariant(ranked, at(ranked, "a3"), "a", ["a", "a2"])).toBeNull();
    expect(nextVariant(ranked, at(ranked, "a"), null, ["a2", "a3"])).toBeNull();
  });

  it("ignores a variant that does not exist any more", () => {
    const ranked = rank([recipe("a", ["eggs"], { variantKeys: ["gone"] })]);
    expect(nextVariant(ranked, at(ranked, "a"), null, [])).toBeNull();
  });

  it("puts the variant in the core's place, without a duplicate", () => {
    const ranked = rank([
      recipe("a", ["eggs"], { variantKey: "a2" }),
      recipe("a2", ["eggs", "leeks"], { variantKey: "a" }),
      recipe("b", ["eggs"]),
    ]);
    const deck = dealDeck(ranked, []).deck;
    expect(keys(deck)).toEqual(["a", "b", "a2"]);
    expect(
      keys(swapToVariant(deck, nextVariant(ranked, deck[0]!, null, [])!.fit)),
    ).toEqual(["a2", "b"]);
  });
});

describe("hangingDrops", () => {
  it("hangs one drop per main ingredient: orange first, then missing, then present", () => {
    const items = [
      item("eggs", 10),
      item("thickCream", 2),
      item("chicken", 1),
      item("leeks", 0, { state: "buy", source: "recipe" }),
    ];
    const [fit] = rankDishes(
      [recipe("a", ["eggs", "leeks", "thickCream", "chicken", "mushrooms"])],
      items,
      NOW,
      "evening",
      STAPLES,
    );
    const drops = hangingDrops(fit!, items, NOW);
    expect(
      drops.map((d) =>
        d.kind === "present"
          ? `${d.catalogKey}:${d.orange ? "orange" : "present"}`
          : `${d.catalogKey}:${d.listed ? "listed" : "missing"}`,
      ),
    ).toEqual([
      "chicken:orange",
      "thickCream:orange",
      "leeks:listed",
      "mushrooms:missing",
      "eggs:present",
    ]);
  });
});

describe("arrangeDeck", () => {
  const ranked = rankDishes(
    [
      recipe("a", ["eggs"]),
      recipe("b", ["eggs"]),
      recipe("c", ["eggs"]),
      recipe("d", ["eggs"]),
    ],
    [item("eggs", 10)],
    NOW,
    "evening",
    STAPLES,
  );
  const dealt = dealDeck(ranked, []).deck;

  it("serves the dealt deck without a choice", () => {
    expect(keys(arrangeDeck(ranked, dealt, null, []))).toEqual(["a", "b", "c"]);
  });

  it("puts the chosen dishes first, then fills from the deal, without pushed dishes", () => {
    expect(keys(arrangeDeck(ranked, dealt, ["d", "a"], []))).toEqual([
      "d",
      "a",
      "b",
    ]);
    expect(
      keys(
        arrangeDeck(ranked, dealDeck(ranked, ["d"]).deck, ["d", "a"], ["d"]),
      ),
    ).toEqual(["a", "b", "c"]);
  });
});
