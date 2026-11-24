import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";
import seed from "../../../../handoff/data/seed.json";
import { demoRecipes } from "../data/demoRecipes";
import { validateRecipes } from "../logic/validateRecipe";

describe("demoRecipes", () => {
  it("adapts the 14 seed recipes, valid in both languages", () => {
    expect(demoRecipes("fr")).toHaveLength(seed.recipes.length);
    expect(
      validateRecipes(demoRecipes("fr"), new Set(CATALOG.map((p) => p.key))),
    ).toEqual([]);
    expect(
      validateRecipes(demoRecipes("en"), new Set(CATALOG.map((p) => p.key))),
    ).toEqual([]);
  });

  it("writes each recipe in the phone's language, with the same keys and timings", () => {
    const fr = demoRecipes("fr");
    const en = demoRecipes("en");
    expect(en.map((r) => r.key)).toEqual(fr.map((r) => r.key));
    expect(en.every((r) => r.locale === "en")).toBe(true);
    expect(en[0]!.title).toBe("Crispy honey-soy-garlic chicken");
    expect(fr[0]!.title).toBe("Poulet croustillant miel-soja-ail");
    expect(en[0]!.steps.map((s) => s.plannedStartSec)).toEqual(
      fr[0]!.steps.map((s) => s.plannedStartSec),
    );
    expect(en[0]!.steps[0]!.station).toBe("riceCooker");
    expect(fr[0]!.steps[1]!.station).toBe("you");
  });

  it("takes the moments from deckByMoment", () => {
    const moments = Object.fromEntries(
      demoRecipes("en").map((r) => [r.key, r.moments]),
    );
    expect(moments).toMatchObject({
      honeySoyChicken: ["morning", "dusk", "evening"],
      mozzaToastie: ["night"],
      stretchyMozzaPasta: ["night", "midday"],
      roastSweetPotato: [],
    });
  });

  it("keeps the seed variants as pairs", () => {
    const variants = demoRecipes("en")
      .filter((r) => r.variantKeys)
      .map((r) => `${r.key}>${r.variantKeys?.join(",")}`);
    expect(variants).toEqual([
      "honeySoyChicken>coconutCurryChicken",
      "coconutCurryChicken>honeySoyChicken",
      "roastTomatoPasta>stretchyMozzaPasta",
      "stretchyMozzaPasta>roastTomatoPasta",
      "lentilsSausages>redLentilCoconut",
      "redLentilCoconut>lentilsSausages",
      "roastSweetPotato>sweetPotatoGratin",
      "sweetPotatoGratin>roastSweetPotato",
    ]);
  });

  it("gives every mood at least one recipe", () => {
    const moods = demoRecipes("en").flatMap((r) => r.moods);
    expect(new Set(moods)).toEqual(new Set(["lazy", "light", "indulgent"]));
  });
});
