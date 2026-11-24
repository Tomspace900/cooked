import { z } from "zod";
import type { Doc } from "../_generated/dataModel";
import { productDraftSchema } from "./schemas";

/**
 * Une recette écrite ou corrigée par l'agent (D-085), au format D-064 : le second appel de l'écriture, après celui
 * de l'intention. Mêmes règles de schéma que `schemas.ts` (D-078) ; `validateRecipe` en garde-fou, avec un seul
 * nouvel essai.
 */

const moment = z.enum(["night", "morning", "midday", "dusk", "evening"]);
const mood = z.enum(["lazy", "light", "indulgent"]);
const unit = z.enum([
  "g",
  "kg",
  "ml",
  "cl",
  "l",
  "unit",
  "tbsp",
  "tsp",
  "clove",
  "slice",
  "pinch",
]);
/** Mêmes clés que `station` dans convex/schema.ts (D-129). */
export const stationSchema = z.enum([
  "you",
  "pot",
  "pan",
  "oven",
  "riceCooker",
  "fridge",
]);
export const visualSchema = z.enum([
  "pot",
  "rice",
  "pan",
  "cooker",
  "oven",
  "board",
  "bowl",
  "plate",
  "mixer",
]);

export const recipeSchema = z.object({
  recipe: z.object({
    key: z.string().describe("English camelCase key, e.g. tiramisu"),
    locale: z
      .enum(["fr", "en"])
      .describe("The language of the request: every text is in it"),
    title: z.string(),
    short: z
      .string()
      .describe(
        "The name on small bubbles: one or two words, usually the dish's name (Tiramisu, Quiche)",
      ),
    moments: z.array(moment).describe("When it is best served"),
    moods: z.array(mood),
    meals: z.number().describe("How many meals, or portions for a dessert"),
    scalable: z
      .boolean()
      .describe(
        "The number of meals can change: false for anything made in a mould or dish (quiche, gratin, cake, tiramisu)",
      ),
    notADish: z
      .boolean()
      .describe("True for a dessert, a snack, a drink: counted in portions"),
    ingredients: z.array(
      z.object({
        catalogKey: z.string(),
        quantity: z.number().nullable().describe("For the meals above"),
        unit: unit.nullable(),
        main: z
          .boolean()
          .describe("A main ingredient: the dish is not made without it"),
      }),
    ),
    colors: z.object({
      aura: z.string().describe("#rrggbb, the dish's halo"),
      aura2: z.string().describe("#rrggbb"),
      ink: z.string().describe("#rrggbb, text on the dish"),
      gradients: z
        .array(
          z.object({
            x: z.number(),
            y: z.number(),
            stops: z.array(z.object({ color: z.string(), at: z.number() })),
          }),
        )
        .describe(
          "Radial layers of the dish's core, top first; centers and stops between 0 and 1",
        ),
    }),
    steps: z.array(
      z.object({
        text: z.string(),
        timerSec: z.number().describe("0 without a timer"),
        timerTag: z.string().describe("Short timer name, empty without one"),
        plannedStartSec: z.number().describe("From the start of cooking"),
        workSec: z.number().describe("Active work"),
        station: stationSchema.describe(
          "Who or what works: you, pot (saucepan or Dutch oven), pan, oven, riceCooker, fridge",
        ),
        visual: visualSchema,
        heat: z.string().describe("Like 180 °C or medium heat, empty if none"),
        ingredients: z
          .array(z.string())
          .describe("Catalog keys of the ingredients this step uses"),
      }),
    ),
  }),
  newProducts: z
    .array(productDraftSchema)
    .describe("Ingredients missing from the catalog, completed"),
});
export type RecipeDraft = z.infer<typeof recipeSchema>;

export type RecipeFields = Omit<
  Doc<"recipes">,
  "_id" | "_creationTime" | "userId" | "lastCookedAt" | "updatedAt"
>;

/** Le brouillon du modèle devient une recette de Convex : `null` devient absent, la variante n'existe pas. */
export function recipeOf(draft: RecipeDraft): RecipeFields {
  const r = draft.recipe;
  return {
    key: r.key,
    locale: r.locale,
    title: r.title,
    short: r.short,
    moments: r.moments,
    moods: r.moods,
    meals: r.meals,
    scalable: r.scalable,
    ...(r.notADish ? { notADish: true } : {}),
    ingredients: r.ingredients.map((i) => ({
      catalogKey: i.catalogKey,
      main: i.main,
      ...(i.quantity === null ? {} : { quantity: i.quantity }),
      ...(i.unit === null ? {} : { unit: i.unit }),
    })),
    colors: r.colors,
    steps: r.steps,
  };
}

export const RECIPE_INSTRUCTIONS = `You write recipes for Cooked, a kitchen copilot app for one person. Return the whole recipe as JSON following the schema, never prose.

Rules:
- Write the real, complete recipe a good home cook would make, every essential part included (a strawberry tart has its pastry, a cream and the strawberries; a tiramisu its cream, coffee and biscuits). Follow the choices given in the request.
- Every text (title, short, steps, heat, timer tags) is in the language of the request (locale), even if the app is in another language.
- Steps are what to do, in order, short and concrete, with quantities only in the ingredients. plannedStartSec starts at 0 and never goes back; workSec is the active work; timerSec is how long something cooks, rests or cools on its own (0 if nothing), with a short timerTag then ("riz", "frigo"), empty otherwise. A long rest in the fridge is a step with its timer.
- station: who or what works during the step, from the closed list: you (hands-on work), pot (saucepan or Dutch oven), pan, oven, riceCooker, fridge (a rest in the fridge).
- visual: pot, rice (rice cooker bowl), pan, cooker (rice cooker), oven, board, bowl, plate, mixer (electric whisk).
- Ingredients: catalog keys exactly. Each one once, at least one main. Salt, oil and spices are not main. When an ingredient is missing from the catalog, add it to newProducts (an English camelCase key that is not in the catalog, French and English names, keywords, aisle, place, a physical color, shelf life, staple, isReserve) and use its key.
- Steps refer to ingredients by key in their ingredients list.
- meals: how many meals it makes (a dish), or how many portions (notADish true: a dessert, a snack). Quantities are for a hungry active man in his twenties: per meal about 100 g of rice, 150 g of pasta, 100 g of lentils, one chicken breast.
- scalable: false for anything made in a mould or a baking dish (quiche, gratin, cake, tiramisu); true otherwise, the app then multiplies the quantities, never the times.
- colors: a warm, appetizing core like a plate seen from above, in the dish's real colors: two or three radial layers, stops ordered from 0 to 1, every color exactly #rrggbb (six hex digits, no alpha, no name).
- When changing a recipe, copy every field that the change does not touch exactly as it is, colors included.
- No em dash anywhere.`;
