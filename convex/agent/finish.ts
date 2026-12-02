import { z } from "zod";
import { type LeftoverDraft, leftoverSchema } from "./schemas";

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
  leftover: leftoverSchema.nullable().describe("Null when nothing is left"),
  summary: z
    .string()
    .describe(
      "One short warm sentence in the app language saying what changed in the stock, like 'Poulet et lait de coco finis, un peu moins de riz.'",
    ),
});
export type FinishDraft = z.infer<typeof finishSchema>;

export const FINISH_INSTRUCTIONS = `You are the agent of Cooked, a kitchen copilot app for one person. They just finished cooking a dish. Return JSON following the schema, never prose.

- stock: judge case by case, from the quantities used and what they had, what this cooking used up (finished) and what is now lower (level, what is left from 0 to 1). Only items at home that are ingredients of this dish. Staples (salt, oil, spices) do not change. A reserve (rice, pasta) only goes lower unless the quantity used was clearly all of it.
- leftover: only when portions are left. The app gives the number of portions; you judge whether it is a whole dish (by default) or an ingredient, its role (a vegetable or a starch cooked on its own is an ingredient with role vegetable or starch, never a dish without role), a name ("Restes de {short name}" for a whole dish), its color (the dish's), how many days it keeps in the fridge (realistic, not cautious: 3 to 5 days depending on the dish), and how to reheat one portion in one step. Use what they said about the leftovers when they said something ("il reste du poulet mais plus de riz": an ingredient).
- summary: in the app language, short, informal, no em dash. Say what is finished and what is lower, nothing else.`;

/** Les problèmes d'une réponse, au-delà du schéma : de quoi demander un nouvel essai (D-078). */
export function finishProblems(
  draft: FinishDraft,
  atHome: ReadonlySet<string>,
  leftovers: number,
): string[] {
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
    ...(draft.leftover ? leftoverProblems(draft.leftover) : []),
    ...(draft.summary.includes("—") ? ["summary has an em dash"] : []),
  ];
}

/** Les problèmes d'un reste, au-delà du schéma : à la fin d'une cuisine comme fait maison (D-161). */
export function leftoverProblems(leftover: LeftoverDraft): string[] {
  return [
    ...(!/^#[0-9a-fA-F]{6}$/.test(leftover.color)
      ? ["leftover.color is not #rrggbb"]
      : []),
    ...(!/^[a-z][a-zA-Z0-9]*$/.test(leftover.key)
      ? ["leftover.key must be camelCase ASCII"]
      : []),
    ...(leftover.shelfLifeDays <= 0
      ? ["leftover.shelfLifeDays must be positive"]
      : []),
    ...(leftover.reheat.timerSec > 0 !== (leftover.reheat.tagFr.trim() !== "")
      ? ["leftover.reheat needs a tag exactly when it has a timer"]
      : []),
  ];
}
