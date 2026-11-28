import { item, NOW, recipe, STAPLES } from "../../__tests__/fixtures";
import { ideaWait, itemsNeedingIdea } from "../ideas";
import { COOKING } from "./assemblyFixture";

const needing = (
  items: ReturnType<typeof item>[],
  recipes: ReturnType<typeof recipe>[] = [],
) =>
  itemsNeedingIdea(items, recipes, COOKING, NOW, STAPLES, 2).map(
    (i) => i.catalogKey,
  );

describe("itemsNeedingIdea (D-142)", () => {
  it("asks an idea for zucchini to finish that no recipe finishes", () => {
    expect(needing([item("zucchini", 1)])).toEqual(["zucchini"]);
  });

  it("asks nothing when a recipe finishes it, even missing two ingredients", () => {
    const quiche = recipe("zucchiniQuiche", ["zucchini", "eggs", "pastry"]);
    expect(needing([item("zucchini", 1)], [quiche])).toEqual([]);
  });

  it("does not count assemblies, asks once, and only for what must be finished", () => {
    const assembly = recipe("assembly:steak.panFried+zucchini.panFried", [
      "steak",
      "zucchini",
    ]);
    expect(needing([item("zucchini", 1)], [assembly])).toEqual(["zucchini"]);
    expect(needing([item("zucchini", 1, { ideaAskedAt: NOW })])).toEqual([]);
    expect(needing([item("zucchini", 6)])).toEqual([]);
  });
});

describe("ideaWait (bilan de la Phase 4)", () => {
  const GAP = 15 * 60_000;
  it("lets the first idea go, then waits a quarter of an hour after the last one", () => {
    expect(ideaWait([item("zucchini", 1)], NOW, GAP)).toBe(0);
    const asked = [
      item("zucchini", 1, { ideaAskedAt: NOW - 20 * 60_000 }),
      item("eggs", 1, { ideaAskedAt: NOW - 5 * 60_000 }),
    ];
    expect(ideaWait(asked, NOW, GAP)).toBe(10 * 60_000);
    expect(ideaWait(asked, NOW + 10 * 60_000, GAP)).toBe(0);
  });
});
