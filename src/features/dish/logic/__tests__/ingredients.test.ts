import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import { ingredientLine, scaleQuantity } from "../ingredients";

describe("scaleQuantity (D-064)", () => {
  it("scales a recipe written for 2 meals to 1, 2 or 4", () => {
    expect([1, 2, 4].map((meals) => scaleQuantity(150, "g", 2, meals))).toEqual(
      [75, 150, 300],
    );
  });

  it("counts spoons by halves, weighs small amounts to the gram, never down to zero", () => {
    expect([
      scaleQuantity(1, "unit", 3, 1),
      scaleQuantity(3, "tbsp", 2, 1),
      scaleQuantity(10, "g", 1, 1.5),
      scaleQuantity(1, "clove", 4, 1),
    ]).toEqual([1, 1.5, 15, 1]);
  });

  it("rounds a whole piece to a whole number when the meals change, keeps a half (D-131)", () => {
    expect([
      scaleQuantity(3, "unit", 2, 1),
      scaleQuantity(3, undefined, 2, 1),
      scaleQuantity(2, "unit", 2, 3),
      scaleQuantity(0.5, "unit", 1, 1),
      scaleQuantity(0.5, "unit", 1, 3),
      scaleQuantity(1, "unit", 1, 1),
    ]).toEqual([2, 2, 3, 0.5, 1.5, 1]);
  });
});

describe("ingredientLine", () => {
  it("names the product in the phone's language with its scaled quantity", () => {
    expect([
      ingredientLine(
        "fr",
        { catalogKey: "rice", quantity: 150, unit: "g", main: true },
        CATALOG,
        2,
        1,
      ),
      ingredientLine(
        "en",
        { catalogKey: "garlic", quantity: 1, unit: "clove", main: false },
        CATALOG,
        1,
        2,
      ),
      ingredientLine(
        "fr",
        { catalogKey: "chicken", quantity: 1, unit: "unit", main: true },
        CATALOG,
        2,
        1,
      ),
      ingredientLine("fr", { catalogKey: "salt", main: false }, CATALOG, 2, 4),
    ]).toEqual([
      "Riz basmati · 75 g",
      "Garlic · 2 cloves",
      "Blancs de poulet · 1",
      "Sel",
    ]);
  });
});
