import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { MAX_ROWS } from "./demo";

/**
 * Les idées autour d'un reste sont éphémères (D-136) : quand plus aucun item de ce reste n'est chez toi, elles
 * s'effacent. Ce n'est pas une suppression demandée à l'agent : pas de confirmation (D-081).
 */
export async function dropEphemeral(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<void> {
  const recipes = (
    await ctx.db
      .query("recipes")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .take(MAX_ROWS)
  ).filter((recipe) => recipe.forLeftover !== undefined);
  if (!recipes.length) return;
  const items = await ctx.db
    .query("items")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .take(MAX_ROWS);
  await Promise.all(
    recipes
      .filter(
        (recipe) =>
          !items.some(
            (item) =>
              item.catalogKey === recipe.forLeftover &&
              item.state === "have" &&
              item.removedAt === undefined,
          ),
      )
      .map((recipe) => ctx.db.delete("recipes", recipe._id)),
  );
}
