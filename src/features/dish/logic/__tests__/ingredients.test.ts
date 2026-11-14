import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import { ingredientLine, scaleQuantity } from "../ingredients";

describe("scaleQuantity (D-064)", () => {
  it("scales a recipe written for 2 meals to 1, 2 or 4", () => {
    expect([1, 2, 4].map((meals) => scaleQuantity(150, "g", 2, meals))).toEqual(
      [75, 150, 300],
    );
  });

  it("counts pieces and spoons by halves, weighs small amounts to the gram, never down to zero", () => {
    expect([
      scaleQuantity(1, "unit", 3, 1),
      scaleQuantity(3, "tbsp", 2, 1),
      scaleQuantity(10, "g", 1, 1.5),
      scaleQuantity(1, "clove", 4, 1),
    ]).toEqual([0.5, 1.5, 15, 0.5]);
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
      "Blancs de poulet · 0,5",
      "Sel",
    ]);
  });
});
