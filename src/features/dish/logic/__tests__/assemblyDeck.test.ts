import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import { item, NOW, recipe, STAPLES } from "../../__tests__/fixtures";
import { composeAssembly, proposedAssemblies, type Stock } from "../assembly";
import { dealDeck, moodChoices, pushKeyOf, rankDishes } from "../deck";
import { familyMoods } from "../family";
import { COOKING } from "./assemblyFixture";

/** Un poisson pané chez toi : absent du catalogue de départ, il emprunte l'item d'un steak. */
const fish = (days: number) => ({
  ...item("steak", days),
  clientId: `fishFingers-${days}`,
  catalogKey: "fishFingers",
});
const staples = new Set([...STAPLES, "rice"]);
const stockOf = (items: ReturnType<typeof item>[]): Stock => ({
  items,
  now: NOW,
  staples,
  urgentDays: 2,
});
const deckOf = (
  items: ReturnType<typeof item>[],
  recipes: ReturnType<typeof recipe>[] = [],
) => {
  const assemblies = proposedAssemblies(COOKING, stockOf(items)).map((a) =>
    composeAssembly(a, COOKING, "fr"),
  );
  return rankDishes(
    [...recipes, ...assemblies],
    items,
    NOW,
    "evening",
    staples,
  );
};

describe("assemblies in the deck (D-139)", () => {
  it("brings fish fingers to finish to the center, with their assembly", () => {
    const ranked = deckOf([fish(1)]);
    expect(ranked[0]!.recipe.key).toBe(
      "assembly:fishFingers.panFried+rice.cooker",
    );
    expect(ranked[0]!.recipe.title).toBe("Poisson pané, riz");
  });

  it("gives zucchini to finish a base, missing if none is at home: a pale drop", () => {
    const ranked = deckOf([item("zucchini", 1)]);
    const fit = ranked[0]!;
    expect(fit.recipe.key).toContain("zucchini.panFried");
    expect(fit.missing).toEqual(["fishFingers"]);
  });

  it("proposes one around a present base even when nothing urges, behind a recipe of equal rank", () => {
    const ranked = deckOf([item("steak", 6)], [recipe("burger", ["steak"])]);
    expect(ranked.map((f) => f.recipe.key)).toEqual([
      "burger",
      "assembly:steak.panFried+rice.cooker",
    ]);
  });

  it("never proposes two assemblies of the same base", () => {
    const keys = proposedAssemblies(
      COOKING,
      stockOf([item("steak", 1), item("potatoes", 1), item("zucchini", 1)]),
    ).map((a) => a.base.product);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("pushes the base of an assembly, not just this combination", () => {
    const key = "assembly:steak.panFried+rice.cooker";
    expect(pushKeyOf(key)).toBe("assembly:steak");
    const ranked = deckOf([item("steak", 6)]);
    expect(dealDeck(ranked, ["assembly:steak"]).renewed).toBe(true);
  });
});

describe("moods look in the family first (D-138, D-145)", () => {
  it("Léger on fish fingers and rice adds zucchini", () => {
    const items = [fish(1), item("zucchini", 5)];
    const ranked = deckOf(items);
    const family = familyMoods(
      ranked[0],
      ranked,
      COOKING,
      stockOf(items),
      "fr",
    );
    const light = moodChoices(ranked, [], family).find(
      (m) => m.mood === "light",
    );
    expect(light?.fit.recipe.title).toBe("Poisson pané, riz et courgettes");
  });

  it("Gourmand takes the mash, and an egg only when its preparation is marked indulgent (D-156)", () => {
    const items = [item("steak", 1), item("eggs", 9), item("potatoes", 9)];
    const ranked = deckOf(items);
    const gourmand = (catalog: typeof COOKING) =>
      familyMoods(ranked[0], ranked, catalog, stockOf(items), "fr").indulgent
        ?.recipe.title;
    expect(gourmand(COOKING) ?? "").not.toContain("œufs");
    const richEggs = COOKING.map((p) =>
      p.key === "eggs"
        ? {
            ...p,
            preps: p.preps?.map((prep) => ({
              ...prep,
              moods: ["indulgent" as const],
            })),
          }
        : p,
    );
    expect(gourmand(richEggs)).toBe("Steak, purée et œufs");
  });

  it("Léger on the tiramisu brings the strawberry tiramisu", () => {
    const tiramisu = recipe("tiramisu", ["eggs"], {
      variantKeys: ["strawberryTiramisu"],
    });
    const strawberry = recipe("strawberryTiramisu", ["eggs"], {
      moods: ["light"],
    });
    const lighter = recipe("salad", ["eggs"], { moods: ["light"] });
    const items = [item("eggs", 9)];
    const ranked = rankDishes(
      [lighter, tiramisu, strawberry],
      items,
      NOW,
      "evening",
      staples,
    );
    const core = ranked.find((f) => f.recipe.key === "tiramisu")!;
    const family = familyMoods(core, ranked, CATALOG, stockOf(items), "fr");
    expect(family.light?.recipe.key).toBe("strawberryTiramisu");
  });
});
