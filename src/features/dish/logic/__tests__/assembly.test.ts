import type { Product } from "@/data/products";
import { ASSEMBLY } from "@/design/tokens";
import { item, NOW, STAPLES } from "../../__tests__/fixtures";
import {
  type Assembly,
  addPart,
  assemblyKey,
  composeAssembly,
  defaultAssembly,
  leftoverDishOf,
  parseAssemblyKey,
  replacePart,
  type Stock,
} from "../assembly";
import { scaleQuantity } from "../ingredients";
import { COOKING } from "./assemblyFixture";

const product = (key: string) => COOKING.find((p) => p.key === key)!;
const stockWith = (items: ReturnType<typeof item>[]): Stock => ({
  items,
  now: NOW,
  staples: new Set([...STAPLES, "rice"]),
  urgentDays: 2,
});
const fishRice: Assembly = {
  base: { product: "fishFingers", prep: "panFried" },
  sides: [{ product: "rice", prep: "cooker" }],
  topping: null,
};

describe("composeAssembly (D-137, D-144)", () => {
  it("gives a stable key, a title in both languages, and Flemme plus the moods of its preps", () => {
    const withMash: Assembly = {
      ...fishRice,
      sides: [
        { product: "zucchini", prep: "panFried" },
        { product: "potatoes", prep: "mashed" },
      ],
    };
    const fr = composeAssembly(withMash, COOKING, "fr");
    expect(fr.key).toBe(
      "assembly:fishFingers.panFried+potatoes.mashed+zucchini.panFried",
    );
    expect(fr.title).toBe("Poisson pané, courgettes et purée");
    expect(composeAssembly(withMash, COOKING, "en").title).toBe(
      "Poisson pané, courgettes and purée",
    );
    expect(fr.moods.sort()).toEqual(["indulgent", "lazy", "light"]);
    expect(fr.scalable).toBe(true);
    expect(parseAssemblyKey(fr.key, COOKING)).toEqual({
      base: withMash.base,
      sides: [
        { product: "potatoes", prep: "mashed" },
        { product: "zucchini", prep: "panFried" },
      ],
      topping: null,
    });
  });

  it("keeps one colour, the base's (D-163)", () => {
    const recipe = composeAssembly(
      {
        ...fishRice,
        sides: [...fishRice.sides, { product: "zucchini", prep: "panFried" }],
      },
      COOKING,
      "fr",
    );
    const colours = new Set(
      recipe.colors.gradients
        .flatMap((g) => g.stops.map((stop) => stop.color))
        .filter((color) => color !== ASSEMBLY.light),
    );
    expect([...colours]).toEqual([
      COOKING.find((p) => p.key === "fishFingers")!.color,
    ]);
    expect(recipe.colors.aura2).toBe(recipe.colors.aura);
  });

  it("scales the quantities for 2 meals, never the times", () => {
    const recipe = composeAssembly(fishRice, COOKING, "fr");
    const fish = recipe.ingredients.find(
      (i) => i.catalogKey === "fishFingers",
    )!;
    expect(scaleQuantity(fish.quantity!, fish.unit, recipe.meals, 2)).toBe(2);
    expect(recipe.steps.map((s) => s.timerSec)).toEqual([1200, 480]);
  });

  it("interleaves the steps so everything is ready together (D-140)", () => {
    const recipe = composeAssembly(
      {
        ...fishRice,
        sides: [...fishRice.sides, { product: "zucchini", prep: "panFried" }],
      },
      COOKING,
      "fr",
    );
    const at = (tag: string) =>
      recipe.steps.find((s) => s.timerTag === tag)!.plannedStartSec;
    expect(at("Riz")).toBe(0);
    expect(at("Courgettes")).toBe(1260 - 660);
    expect(at("Poisson pané")).toBe(1260 - 540);
    expect(recipe.steps[0]!.timerTag).toBe("Riz");
  });
});

describe("defaultAssembly (D-137, D-145)", () => {
  it("takes the most doable starch, a vegetable or a topping only when they must be finished (D-145, D-156)", () => {
    const calm = defaultAssembly(
      product("fishFingers"),
      COOKING,
      stockWith([]),
    );
    expect(calm).toEqual({
      base: { product: "fishFingers", prep: "panFried" },
      sides: [{ product: "rice", prep: "cooker" }],
      topping: null,
    });
    const urgent = defaultAssembly(
      product("steak"),
      COOKING,
      stockWith([item("potatoes", 1), item("zucchini", 1), item("eggs", 1)]),
    );
    expect(urgent?.sides).toEqual([
      { product: "potatoes", prep: "mashed" },
      { product: "zucchini", prep: "panFried" },
    ]);
    expect(urgent?.topping).toEqual({ product: "eggs", prep: "fried" });
    // Des œufs qui tiennent encore ne s'invitent pas : maintenir le noyau, la voix ou une humeur les ajoutent.
    const calmEggs = defaultAssembly(
      product("steak"),
      COOKING,
      stockWith([item("eggs", 20)]),
    );
    expect(calmEggs?.topping).toBeNull();
  });

  it("puts a ready leftover first, in place of the default starch: steak and zucchini (D-174)", () => {
    const leftover = (key: string, role: "starch" | "vegetable"): Product => ({
      ...product(role === "starch" ? "potatoes" : "zucchini"),
      key,
      role,
      leftover: true,
      preps: [{ ...product("zucchini").preps![0]!, key: "reheat" }],
    });
    const catalog = [
      ...COOKING,
      leftover("cookedZucchiniLeftover", "vegetable"),
      leftover("sauteedPotatoesLeftover", "starch"),
    ];
    const zucchini = defaultAssembly(
      product("steak"),
      catalog,
      stockWith([
        item("steak", 2),
        item("zucchini", 4, { catalogKey: "cookedZucchiniLeftover" }),
      ]),
    );
    expect(zucchini).toEqual({
      base: { product: "steak", prep: "panFried" },
      sides: [{ product: "cookedZucchiniLeftover", prep: "reheat" }],
      topping: null,
    });
    const potatoes = defaultAssembly(
      product("steak"),
      catalog,
      stockWith([
        item("steak", 2),
        item("potatoes", 4, { catalogKey: "sauteedPotatoesLeftover" }),
      ]),
    );
    expect(potatoes?.sides).toEqual([
      { product: "sauteedPotatoesLeftover", prep: "reheat" },
    ]);
  });
});

describe("replacePart (D-147)", () => {
  it("replaces rice by another starch or prep, keeping the rest", () => {
    const next = replacePart(
      fishRice,
      "rice",
      COOKING,
      stockWith([item("potatoes", 5)]),
    );
    expect(next?.sides).toEqual([{ product: "potatoes", prep: "mashed" }]);
    const again = replacePart(
      next!,
      "potatoes",
      COOKING,
      stockWith([item("potatoes", 5)]),
    );
    expect(again?.sides).toEqual([{ product: "potatoes", prep: "sauteed" }]);
  });

  it("replaces the base by one whose pairings cover the kept sides; a topping just leaves", () => {
    const steak = replacePart(fishRice, "fishFingers", COOKING, stockWith([]));
    expect(steak?.base).toEqual({ product: "steak", prep: "panFried" });
    const withEgg: Assembly = {
      base: { product: "steak", prep: "panFried" },
      sides: [],
      topping: { product: "eggs", prep: "fried" },
    };
    expect(
      replacePart(withEgg, "eggs", COOKING, stockWith([]))?.topping,
    ).toBeNull();
    expect(assemblyKey(withEgg)).toBe("assembly:steak.panFried+eggs.fried");
  });
});

describe("addPart (D-147)", () => {
  it("adds what must be finished first, then what is at home; nothing to buy", () => {
    const stock = stockWith([item("zucchini", 1), item("eggs", 9)]);
    const steakRice: Assembly = {
      base: { product: "steak", prep: "panFried" },
      sides: [{ product: "rice", prep: "cooker" }],
      topping: null,
    };
    const one = addPart(steakRice, COOKING, stock)!;
    expect(one.sides.at(-1)).toEqual({ product: "zucchini", prep: "panFried" });
    const two = addPart(one, COOKING, stock)!;
    expect(two.topping).toEqual({ product: "eggs", prep: "fried" });
    expect(addPart(two, COOKING, stock)).toBeNull();
  });
});

describe("leftoverDishOf (D-141)", () => {
  it("reads a whole-dish leftover as an assembly of its base alone", () => {
    const curry = {
      ...product("steak"),
      key: "curryLeftover",
      leftover: true,
      pairsWith: undefined,
    };
    const catalog = [...COOKING, curry];
    expect(
      leftoverDishOf("assembly:curryLeftover.panFried", catalog)?.key,
    ).toBe("curryLeftover");
    expect(
      leftoverDishOf("assembly:curryLeftover.panFried+rice.cooker", catalog),
    ).toBeNull();
    expect(leftoverDishOf("assembly:steak.panFried", catalog)).toBeNull();
  });
});
