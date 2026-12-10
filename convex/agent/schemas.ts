import { z } from "zod";

/**
 * Ce que l'agent peut répondre (D-078, D-083) : un seul schéma zod par appel, qui donne à la fois le JSON Schema
 * envoyé au modèle (`modelSchema`) et la validation de sa réponse (`safeParse`).
 *
 * Règles pour que Gemini accepte le schéma : toutes les clés sont requises (`.nullable()`, jamais `.optional()`),
 * `z.discriminatedUnion("type", …)` plutôt que `z.union()`, et aucun `.min()`, `.max()` ni `.regex()` : ces
 * contrôles restent dans les fonctions pures (`validateProduct`, `validateRecipe`).
 */

/** Mêmes clés que `aisle` dans convex/schema.ts (D-030). */
export const aisleSchema = z.enum([
  "produce",
  "dairy",
  "meat",
  "grocery",
  "household",
]);

/** Mêmes clés que `place` dans convex/schema.ts (D-069). */
export const placeSchema = z.enum([
  "fridge",
  "cupboard",
  "spices",
  "basket",
  "household",
]);

/** Un produit absent du catalogue, complété par l'agent (D-086) : noms, mots-clés, rayon, endroit, conservation. */
export const productDraftSchema = z.object({
  key: z.string().describe("English camelCase key, e.g. greenBeans"),
  nameFr: z.string(),
  nameEn: z.string(),
  keywordsFr: z.array(z.string()).describe("Other French words for it"),
  keywordsEn: z.array(z.string()).describe("Other English words for it"),
  aisle: aisleSchema,
  place: placeSchema.describe("Where it lives at home"),
  color: z.string().describe("Its physical color, #rrggbb"),
  shelfLifeDays: z
    .number()
    .nullable()
    .describe(
      "Days it typically keeps once bought, unopened, where it lives, as on its packaging: realistic, not cautious (D-175); null for non-food",
    ),
  staple: z
    .boolean()
    .describe("Always in the cupboard (oil, salt, spices): never missing"),
  isReserve: z
    .boolean()
    .describe("A stock that runs low rather than expiring (rice, pasta)"),
});
export type ProductDraft = z.infer<typeof productDraftSchema>;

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

/**
 * Un reste (D-136, D-141) : à la fin d'une cuisine, ou fait maison et dit à l'agent (D-161). Son produit se
 * réchauffe en une étape.
 */
export const leftoverSchema = z.object({
  key: z
    .string()
    .describe(
      "English camelCase key for the leftover product, e.g. coconutCurryChickenLeftover",
    ),
  kind: z
    .enum(["dish", "ingredient"])
    .describe(
      "dish: a whole meal to eat as is; ingredient: something cooked on its own to eat with something else (pan-fried zucchini, sautéed potatoes, a sauce without its rice) (D-174)",
    ),
  role: z
    .enum(["base", "starch", "vegetable"])
    .nullable()
    .describe(
      "Its role in a quick meal: vegetable for cooked vegetables, starch for cooked pasta, rice or potatoes, base for a whole dish or a main; null only when none fits (a sauce). A vegetable or starch cooked on its own is an ingredient with its role, never a dish without one (D-174)",
    ),
  nameFr: z.string().describe("Restes de poulet curry-coco, Patates sautées"),
  nameEn: z.string(),
  color: z.string().describe("The dish's color, #rrggbb"),
  shelfLifeDays: z
    .number()
    .describe(
      "How many days it keeps in the fridge, from today: realistic, not cautious, 3 to 5 days for a cooked dish depending on the dish (D-175)",
    ),
  reheat: z
    .object({
      textFr: z.string(),
      textEn: z.string(),
      timerSec: z.number().describe("0 when nothing to wait for"),
      tagFr: z.string().describe("Short timer name, empty without timer"),
      tagEn: z.string(),
      station: stationSchema,
      visual: visualSchema,
      heatFr: z.string(),
      heatEn: z.string(),
    })
    .describe("How to reheat one portion, one step"),
});
export type LeftoverDraft = z.infer<typeof leftoverSchema>;

const product = z.string().describe("Catalog key of a known product");

/** Les actions de la première version (D-083), types en anglais (D-010). */
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("finished"), product }),
  z.object({
    type: z.literal("toBuy"),
    product,
    newProduct: productDraftSchema
      .nullable()
      .describe("Only when the product is not in the catalog"),
  }),
  z.object({
    type: z.literal("have"),
    product,
    newProduct: productDraftSchema
      .nullable()
      .describe("Only when the product is not in the catalog"),
  }),
  z.object({ type: z.literal("removeFromList"), product }),
  z.object({ type: z.literal("shoppingDone") }),
  z.object({
    type: z.literal("setExpiry"),
    product,
    expiresOn: z
      .string()
      .nullable()
      .describe("New date of the item at home, YYYY-MM-DD"),
    shelfLifeDays: z
      .number()
      .nullable()
      .describe("When the sentence holds for the product in general"),
  }),
  z.object({
    type: z.literal("opened"),
    product,
    openedOn: z
      .string()
      .nullable()
      .describe("When it was opened, YYYY-MM-DD; null for today"),
  }),
  z.object({
    type: z.literal("updateProduct"),
    product,
    aisle: aisleSchema.nullable(),
    place: placeSchema.nullable(),
    color: z.string().nullable(),
    shelfLifeDays: z.number().nullable(),
    openedShelfLifeDays: z
      .number()
      .nullable()
      .describe("Days it keeps once opened, when opening shortens it"),
    openedPlace: placeSchema
      .nullable()
      .describe("Where it goes once opened, when that differs from place"),
    nameFr: z.string().nullable(),
    nameEn: z.string().nullable(),
    shortFr: z
      .string()
      .nullable()
      .describe("Short name on its bubble when the name changes and is long"),
    shortEn: z.string().nullable(),
    staple: z.boolean().nullable(),
    pairsWith: z
      .array(z.string())
      .nullable()
      .describe(
        "On a base: the whole new list of what goes with it, best first; null if unchanged",
      ),
  }),
  z.object({
    type: z.literal("writeRecipe"),
    title: z.string().describe("Title, in the language of the request"),
    request: z.string().describe("What was asked, for the recipe writer"),
    listMissing: z
      .boolean()
      .describe("They also asked to put its ingredients on the shopping list"),
    variantOf: z
      .string()
      .nullable()
      .describe(
        "Key of an existing recipe this one is a version of (the same dish, changed), else null",
      ),
  }),
  z.object({
    type: z.literal("editRecipe"),
    recipe: z.string().describe("Key of the recipe to change"),
    change: z.string().describe("The change asked, for the recipe writer"),
    listMissing: z
      .boolean()
      .describe("They also asked to put its ingredients on the shopping list"),
  }),
  z.object({
    type: z.literal("linkVariant"),
    recipe: z.string().describe("Key of a recipe"),
    variant: z.string().describe("Key of the recipe that becomes its variant"),
  }),
  z.object({
    type: z.literal("unlinkVariant"),
    recipe: z.string().describe("Key of a recipe"),
    variant: z.string().describe("Key of the variant to detach"),
  }),
  z.object({
    type: z.literal("showRecipe"),
    recipe: z.string().describe("Key of the recipe to bring to the center"),
  }),
  z.object({
    type: z.literal("showAssembly"),
    base: z.string().describe("Catalog key of a product whose role is base"),
    with: z
      .array(z.string())
      .describe(
        "What goes with it: catalog keys of starches, vegetables or a topping, optionally with a way it is cooked (potatoes.mashed); empty for the usual",
      ),
  }),
  z.object({
    type: z.literal("cook"),
    recipe: z
      .string()
      .describe(
        "Key of the recipe to cook, or an assembly like assembly:steak+pasta for a quick meal",
      ),
    meals: z
      .number()
      .nullable()
      .describe("How many meals they asked for (pour 2 repas), else null"),
  }),
  z.object({
    type: z.literal("cookCommand"),
    command: z.enum([
      "next",
      "previous",
      "startTimer",
      "addMinute",
      "stopTimer",
      "exit",
      "finish",
    ]),
    timerTag: z
      .string()
      .nullable()
      .describe("The timer named (lance le riz: riz), else null"),
    note: z
      .string()
      .nullable()
      .describe(
        "With finish: what they said about the leftovers (il reste du poulet mais plus de riz), else null",
      ),
  }),
  z.object({
    type: z.literal("prepTimer"),
    product: z
      .string()
      .describe("Catalog key of the product whose way of cooking changes"),
    prep: z.string().describe("Key of its way of cooking (prep key)"),
    timerSec: z.number().describe("The new cooking time, in seconds"),
  }),
  z.object({
    type: z.literal("leftover"),
    leftover: leftoverSchema,
    shortFr: z
      .string()
      .describe("The name on its bubble, one or two words: Sauce poivrons"),
    shortEn: z.string(),
    portions: z
      .number()
      .describe("How many meals there are (pour 2 parts: 2); 1 when not said"),
  }),
  z.object({ type: z.literal("deleteProduct"), product }),
  z.object({
    type: z.literal("deleteRecipe"),
    recipe: z.string().describe("Key of the recipe"),
  }),
  z.object({
    type: z.literal("answer"),
    text: z.string().describe("A short warm answer, nothing changes"),
  }),
  z.object({
    type: z.literal("ask"),
    question: z.string(),
    options: z
      .array(z.string())
      .describe("Two to four short answers, one or two words each"),
  }),
]);
export type AgentAction = z.infer<typeof actionSchema>;
export type ActionType = AgentAction["type"];

/** La réponse du premier appel : une phrase peut porter plusieurs actions (D-078). */
export const replySchema = z.object({ actions: z.array(actionSchema) });
export type AgentReply = z.infer<typeof replySchema>;

type Json = unknown;

/**
 * Le JSON Schema que Gemini accepte (sous-ensemble vérifié sur ai.google.dev le 2026-11-18) : zod écrit `oneOf`
 * et `const`, que Gemini ne liste pas ; ils deviennent `anyOf` et `enum`, et `$schema` part.
 */
export function modelSchema(schema: z.ZodType): Record<string, Json> {
  const adapt = (node: Json): Json => {
    if (Array.isArray(node)) return node.map(adapt);
    if (!node || typeof node !== "object") return node;
    return Object.fromEntries(
      Object.entries(node).flatMap(([key, value]): [string, Json][] => {
        if (key === "$schema") return [];
        if (key === "oneOf") return [["anyOf", adapt(value)]];
        if (key === "const") return [["enum", [value]]];
        return [[key, adapt(value)]];
      }),
    );
  };
  return adapt(z.toJSONSchema(schema)) as Record<string, Json>;
}

/** Valide une réponse du modèle : le texte JSON, puis le schéma. Rend l'erreur, en anglais, à renvoyer au modèle. */
export function parseReply<T>(
  schema: z.ZodType<T>,
  text: string | null,
): { ok: true; value: T } | { ok: false; error: string } {
  if (!text) return { ok: false, error: "empty answer" };
  let json: Json;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "the answer is not complete JSON" };
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return { ok: true, value: parsed.data };
  return {
    ok: false,
    error: parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "),
  };
}
