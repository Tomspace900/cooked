import { recipe } from "../../__tests__/fixtures";
import { matchRecipes } from "../recipeSearch";

const recipes = [
  recipe("quiche", ["eggs"], { title: "Quiche lorraine", short: "Quiche" }),
  recipe("tiramisuSpeculoos", ["eggs"], {
    title: "Tiramisu aux spéculoos",
    short: "Tiramisu",
  }),
  recipe("tiramisu", ["eggs"], { title: "Tiramisu", short: "Tiramisu" }),
  recipe("pasta", ["eggs"], { title: "Pâtes au chorizo", short: "Pâtes" }),
];
const keys = (query: string) => matchRecipes(query, recipes).map((r) => r.key);

describe("matchRecipes (D-105)", () => {
  it("puts the exact title first, then the titles that start with it", () => {
    expect(keys("tiramisu")).toEqual(["tiramisu", "tiramisuSpeculoos"]);
  });

  it("finds a word of the title, without accents or case", () => {
    expect(keys("LORR")).toEqual(["quiche"]);
    expect(keys("speculoos")).toEqual(["tiramisuSpeculoos"]);
    expect(keys("pates")).toEqual(["pasta"]);
  });

  it("finds nothing for an empty or unknown entry", () => {
    expect(keys("  ")).toEqual([]);
    expect(keys("lait")).toEqual([]);
  });
});
