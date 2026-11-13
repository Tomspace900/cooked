import type { RecipeInput } from "@/data/recipes";
import { demoRecipes } from "../../data/demoRecipes";
import { validateRecipe, validateRecipes } from "../validateRecipe";

/** Une recette valide à abîmer, champ par champ. */
const quiche = demoRecipes("fr").find((r) => r.key === "zucchiniQuiche")!;

function broken(patch: Partial<RecipeInput>): string[] {
  return validateRecipe({ ...quiche, ...patch });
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
    expect(validateRecipe(quiche)).toEqual([]);
  });

  it("refuses an ingredient that the catalog does not know", () => {
    expect(broken({ uses: ["zucchini", "truffle"] })).toEqual([
      "uses truffle, which is not in the catalog",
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
    expect(validateRecipes([quiche, quiche, pasta])).toEqual([
      "zucchiniQuiche: key used twice",
      "stretchyMozzaPasta: variant roastTomatoPasta is not in the file",
    ]);
  });
});
