import { z } from "zod";
import { stationSchema, visualSchema } from "./recipe";

/**
 * La fin d'une cuisine (D-125, D-133, D-136, D-141) : un seul appel porte la recette, le nombre de repas, les
 * restes et le stock chez toi ; l'agent juge au cas par cas ce qui est fini, ce qui baisse, et ce que sont les
 * restes. Mêmes règles de schéma que `schemas.ts` (D-078).
 */
export const finishSchema = z.object({
  stock: z
    .array(
      z.object({
        product: z.string().describe("Catalog key of an item at home"),
        finished: z
          .boolean()
          .describe("True: it is used up. False: it is lower, see level"),
        level: z
          .number()
          .nullable()
          .describe(
            "When not finished: how much is left, from 0 to 1 (the size of a fresh item, the level of a reserve)",
          ),
      }),
    )
    .describe("Only items at home that this cooking used; nothing else"),
  leftover: z
    .object({
      key: z
        .string()
        .describe(
          "English camelCase key for the leftover product, e.g. coconutCurryChickenLeftover",
        ),
      kind: z
        .enum(["dish", "ingredient"])
        .describe(
          "dish: a whole meal to eat as is; ingredient: something to eat with something else (sautéed potatoes, a sauce without its rice)",
        ),
      role: z
        .enum(["base", "starch", "vegetable"])
        .nullable()
        .describe(
          "Its role in a quick meal: base for a whole dish or a main, starch, vegetable; null when none fits",
        ),
      nameFr: z
        .string()
        .describe("Restes de poulet curry-coco, Patates sautées"),
      nameEn: z.string(),
      color: z.string().describe("The dish's color, #rrggbb"),
      shelfLifeDays: z
        .number()
        .describe("How many days it keeps in the fridge, from today"),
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
    })
    .nullable()
    .describe("Null when nothing is left"),
  summary: z
    .string()
    .describe(
      "One short warm sentence in the app language saying what changed in the stock, like 'Poulet et lait de coco finis, un peu moins de riz.'",
    ),
});
export type FinishDraft = z.infer<typeof finishSchema>;

export const FINISH_INSTRUCTIONS = `You are the agent of Cooked, a kitchen copilot app for one person. They just finished cooking a dish. Return JSON following the schema, never prose.

- stock: judge case by case, from the quantities used and what they had, what this cooking used up (finished) and what is now lower (level, what is left from 0 to 1). Only items at home that are ingredients of this dish. Staples (salt, oil, spices) do not change. A reserve (rice, pasta) only goes lower unless the quantity used was clearly all of it.
- leftover: only when portions are left. The app gives the number of portions; you judge whether it is a whole dish (by default) or an ingredient, its role, a name ("Restes de {short name}" for a whole dish), its color (the dish's), how many days it keeps in the fridge, and how to reheat one portion in one step. Use what they said about the leftovers when they said something ("il reste du poulet mais plus de riz": an ingredient).
- summary: in the app language, short, informal, no em dash. Say what is finished and what is lower, nothing else.`;

/** Les problèmes d'une réponse, au-delà du schéma : de quoi demander un nouvel essai (D-078). */
export function finishProblems(
  draft: FinishDraft,
  atHome: ReadonlySet<string>,
  leftovers: number,
): string[] {
  const color = /^#[0-9a-fA-F]{6}$/;
  return [
    ...draft.stock
      .filter((s) => !atHome.has(s.product))
      .map((s) => `stock: ${s.product} is not at home`),
    ...draft.stock
      .filter(
        (s) => !s.finished && (s.level === null || s.level < 0 || s.level > 1),
      )
      .map((s) => `stock: ${s.product} needs a level from 0 to 1`),
    ...(leftovers > 0 && !draft.leftover ? ["leftover is missing"] : []),
    ...(draft.leftover && !color.test(draft.leftover.color)
      ? ["leftover.color is not #rrggbb"]
      : []),
    ...(draft.leftover && !/^[a-z][a-zA-Z0-9]*$/.test(draft.leftover.key)
      ? ["leftover.key must be camelCase ASCII"]
      : []),
    ...(draft.leftover && draft.leftover.shelfLifeDays <= 0
      ? ["leftover.shelfLifeDays must be positive"]
      : []),
    ...(draft.leftover &&
    draft.leftover.reheat.timerSec > 0 !==
      (draft.leftover.reheat.tagFr.trim() !== "")
      ? ["leftover.reheat needs a tag exactly when it has a timer"]
      : []),
    ...(draft.summary.includes("—") ? ["summary has an em dash"] : []),
  ];
}
