import { CATALOG } from "../../__tests__/catalogFixture";
import {
  type CatalogEntry,
  type ProductInput,
  validateProduct,
} from "../validateProduct";

/** Les produits du test : la purée et les haricots verts sont des accompagnements, le steak une base. */
const SIDES: CatalogEntry[] = [
  { key: "potatoes", role: "starch" },
  { key: "greenBeans", role: "vegetable" },
  { key: "eggs", role: "topping" },
  { key: "chicken", role: "base" },
];
const catalog: CatalogEntry[] = [
  ...CATALOG.filter((p) => !SIDES.some((s) => s.key === p.key)),
  ...SIDES,
];

const product = (key: string) => {
  const { updatedAt, ...rest } = CATALOG.find((p) => p.key === key)!;
  return rest;
};

const panFry: NonNullable<ProductInput["preps"]>[number] = {
  key: "panFried",
  name: { fr: "À la poêle", en: "Pan-fried" },
  quantity: 1,
  unit: "unit",
  moods: [],
  ingredients: [{ catalogKey: "butter", quantity: 10, unit: "g" }],
  steps: [
    {
      text: { fr: "Fais cuire le steak.", en: "Cook the steak." },
      timerSec: 360,
      timerTag: { fr: "steak", en: "steak" },
      plannedStartSec: 0,
      workSec: 30,
      station: "pan",
      visual: "pan",
      heat: { fr: "feu vif", en: "high heat" },
      ingredients: ["steak", "butter"],
    },
  ],
};
const steak: ProductInput = {
  ...product("steak"),
  role: "base",
  preps: [panFry],
  pairsWith: ["potatoes", "greenBeans", "eggs"],
};

const withPrep = (
  patch: Partial<typeof panFry>,
  step: Partial<(typeof panFry)["steps"][number]> = {},
): string[] =>
  validateProduct(
    {
      ...steak,
      preps: [
        { ...panFry, ...patch, steps: [{ ...panFry.steps[0]!, ...step }] },
      ],
    },
    catalog,
  );

describe("validateProduct: role, preps and pairings (D-137, D-144, D-145)", () => {
  it("accepts a base with its prep and its sides", () => {
    expect(validateProduct(steak, catalog)).toEqual([]);
  });

  it("refuses a role without a prep", () => {
    expect(validateProduct({ ...steak, preps: [] }, catalog)).toEqual([
      "a product with a role needs a prep",
    ]);
  });

  it("refuses a prep step whose station is not in the closed list", () => {
    expect(
      withPrep(
        {},
        { station: "wok" as (typeof panFry)["steps"][number]["station"] },
      ),
    ).toEqual(["prep panFried: steps[0].station is unknown"]);
  });

  it("refuses a timer without a tag in one language, and an unknown extra ingredient", () => {
    expect(
      withPrep(
        { ingredients: [{ catalogKey: "truffle" }] },
        { timerTag: { fr: "steak", en: "" }, ingredients: ["steak"] },
      ),
    ).toEqual([
      "prep panFried: ingredient truffle is not a known product",
      "prep panFried: steps[0] needs a timerTag exactly when it has a timer",
    ]);
  });

  it("refuses a pairing with a product that has no side role", () => {
    expect(
      validateProduct(
        { ...steak, pairsWith: ["potatoes", "chicken", "milk"] },
        catalog,
      ),
    ).toEqual([
      "pairs with chicken, which is not a side (starch, vegetable, topping)",
      "pairs with milk, which is not a side (starch, vegetable, topping)",
    ]);
  });

  it("refuses pairings on a side, and a prep key used twice", () => {
    expect(
      validateProduct(
        {
          ...product("zucchini"),
          role: "vegetable",
          preps: [panFry, panFry],
          pairsWith: ["potatoes"],
        },
        catalog,
      ),
    ).toEqual([
      "prep panFried twice",
      "prep panFried: steps[0] uses steak, which is not in the prep",
      "prep panFried: steps[0] uses steak, which is not in the prep",
      "only a base pairs with other products",
    ]);
  });
});
