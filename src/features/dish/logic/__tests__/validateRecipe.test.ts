import type { RecipeInput } from "@/data/recipes";
import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import { demoRecipes } from "../../data/demoRecipes";
import { validateRecipe, validateRecipes } from "../validateRecipe";

const KEYS = new Set(CATALOG.map((p) => p.key));

/** Une recette valide à abîmer, champ par champ. */
const quiche = demoRecipes("fr").find((r) => r.key === "zucchiniQuiche")!;

function broken(patch: Partial<RecipeInput>): string[] {
  return validateRecipe({ ...quiche, ...patch }, KEYS);
}

function withStep(
  index: number,
  patch: Partial<RecipeInput["steps"][number]>,
): string[] {
  return broken({
    steps: quiche.steps.map((step, i) =>
      i === index ? { ...step, ...patch } : step,
    ),
  });
}

describe("validateRecipe", () => {
  it("accepts a well-formed recipe", () => {
    expect(validateRecipe(quiche, KEYS)).toEqual([]);
  });

  it("refuses an unknown product, a product twice, a bad quantity and no main ingredient", () => {
    expect(
      broken({
        ingredients: [
          { catalogKey: "zucchini", quantity: 0, unit: "unit", main: false },
          { catalogKey: "truffle", main: false },
          { catalogKey: "eggs", unit: "unit", main: false },
          { catalogKey: "eggs", main: false },
        ],
      }),
    ).toEqual([
      "no main ingredient",
      "ingredient truffle is not a known product",
      "ingredient eggs twice",
      "ingredient zucchini has a quantity of zero or less",
      "ingredient eggs has a unit but no quantity",
      "steps[0] uses pastry, which is not in ingredients",
      "steps[1] uses mushrooms, which is not in ingredients",
      "steps[1] uses oil, which is not in ingredients",
      "steps[2] uses thickCream, which is not in ingredients",
      "steps[2] uses parmesan, which is not in ingredients",
    ]);
  });

  it("refuses a number of meals that is not a whole number from 1 to 12", () => {
    expect([
      broken({ meals: 0 }),
      broken({ meals: 2.5 }),
      broken({ meals: 3 }),
    ]).toEqual([
      ["meals must be a whole number from 1 to 12"],
      ["meals must be a whole number from 1 to 12"],
      [],
    ]);
  });

  it("refuses unknown moments and moods, and repeated ones", () => {
    expect(
      broken({
        moments: ["midday", "brunch" as "midday", "midday"],
        moods: ["lazy", "spicy" as "lazy"],
      }),
    ).toEqual([
      "unknown moment brunch",
      "moment midday twice",
      "unknown mood spicy",
    ]);
  });

  it("refuses an unknown locale, a bad key and an empty title", () => {
    expect(
      broken({ locale: "de" as "fr", key: "Zucchini-quiche", title: " " }),
    ).toEqual([
      "key must be camelCase ASCII",
      "locale must be fr or en",
      "title is empty",
    ]);
  });

  it("refuses an em dash in a displayed text", () => {
    expect(withStep(1, { text: "Courgettes — champignons." })).toEqual([
      "steps[1].text contains an em dash",
    ]);
  });

  it("refuses steps whose planned starts go backwards or do not start at 0", () => {
    expect(withStep(0, { plannedStartSec: 200 })).toEqual([
      "steps[0] must start at 0 s",
      "steps[1] starts before steps[0]",
    ]);
  });

  it("refuses a timer without a tag, a tag without a timer, a negative time and an unknown visual", () => {
    expect([
      withStep(1, { timerTag: "" }),
      withStep(0, { timerTag: "four" }),
      withStep(2, { workSec: -10 }),
      withStep(2, { visual: "wok" as "pan" }),
    ]).toEqual([
      ["steps[1] needs a timerTag exactly when it has a timer"],
      ["steps[0] needs a timerTag exactly when it has a timer"],
      ["steps[2] has a negative or fractional duration"],
      ["steps[2].visual is unknown"],
    ]);
  });

  it("refuses a station outside the closed list (D-129) and a missing scalable (D-124)", () => {
    expect(
      withStep(0, {
        station: "cocotte" as RecipeInput["steps"][number]["station"],
      }),
    ).toEqual(["steps[0].station is unknown"]);
    expect(broken({ scalable: undefined as unknown as boolean })).toEqual([
      "scalable is missing",
    ]);
  });

  it("refuses a recipe as its own variant, and a variant twice", () => {
    expect(
      validateRecipe(
        { ...quiche, variantKeys: ["zucchiniQuiche", "a", "a"] },
        KEYS,
      ),
    ).toEqual(["a recipe is not its own variant", "variant a twice"]);
  });

  it("refuses a recipe without steps", () => {
    expect(broken({ steps: [] })).toEqual(["steps is empty"]);
  });

  it("refuses colors that the core cannot draw", () => {
    const [layer] = quiche.colors.gradients;
    expect(
      broken({
        colors: {
          ...quiche.colors,
          aura: "orange",
          gradients: [
            {
              x: 1.4,
              y: 0.4,
              stops: [layer!.stops[1]!, { color: "#FFF", at: 0.1 }],
            },
          ],
        },
      }),
    ).toEqual([
      "colors.aura is not a #rrggbb color",
      "colors.gradients[0] center is outside 0..1",
      "colors.gradients[0].stops[1] has an unknown color",
      "colors.gradients[0].stops[1] is out of order",
    ]);
  });
});

describe("validateRecipes", () => {
  it("refuses a key used twice and a variant missing from the file", () => {
    const pasta = demoRecipes("en").find(
      (r) => r.key === "stretchyMozzaPasta",
    )!;
    expect(validateRecipes([quiche, quiche, pasta], KEYS)).toEqual([
      "zucchiniQuiche: key used twice",
      "stretchyMozzaPasta: variant roastTomatoPasta is not in the file",
    ]);
  });
});
