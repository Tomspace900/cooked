import { item, NOW, recipe, STAPLES } from "../../__tests__/fixtures";
import { itemsNeedingIdea } from "../ideas";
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
