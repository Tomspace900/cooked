import { recipe } from "../../__tests__/fixtures";
import { matchRecipes } from "../recipeSearch";

const recipes = [
  recipe("quiche", ["eggs"], { title: "Quiche lorraine", short: "Quiche" }),
  recipe("tiramisuSpeculoos", ["eggs"], {
    title: "Tiramisu aux spéculoos",
    short: "Tiramisu spéculoos",
  }),
  recipe("tiramisu", ["eggs"], { title: "Tiramisu", short: "Tiramisu" }),
  recipe("strawberryTiramisu", ["eggs"], {
    title: "Tiramisu aux fraises",
    short: "Tiramisu fraises",
  }),
  recipe("pasta", ["eggs"], { title: "Pâtes au chorizo", short: "Pâtes" }),
  recipe("tomatoPasta", ["eggs"], {
    title: "Pâtes, tomates rôties",
    short: "Pâtes tomates",
  }),
];
const named = (query: string) =>
  matchRecipes(query, recipes).named.map((r) => r.key);
const mentioned = (query: string) =>
  matchRecipes(query, recipes).mentioned.map((r) => r.key);

describe("matchRecipes (D-106)", () => {
  it("names the whole family from the start of its name, the exact title first", () => {
    expect(named("tira")).toEqual([
      "tiramisuSpeculoos",
      "tiramisu",
      "strawberryTiramisu",
    ]);
    expect(named("tiramisu")).toEqual([
      "tiramisu",
      "tiramisuSpeculoos",
      "strawberryTiramisu",
    ]);
  });

  it("only mentions a recipe that holds the word further in, without accents or case", () => {
    expect(named("LORR")).toEqual([]);
    expect(mentioned("LORR")).toEqual(["quiche"]);
    expect(mentioned("speculoos")).toEqual(["tiramisuSpeculoos"]);
    expect(mentioned("tomates")).toEqual(["tomatoPasta"]);
    expect(named("pates")).toEqual(["pasta", "tomatoPasta"]);
  });

  it("finds nothing for an empty or unknown entry", () => {
    expect(matchRecipes("  ", recipes)).toEqual({ named: [], mentioned: [] });
    expect(matchRecipes("lait", recipes)).toEqual({ named: [], mentioned: [] });
  });
});
