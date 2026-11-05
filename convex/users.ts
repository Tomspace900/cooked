import { query } from "./_generated/server";

/**
 * Un compte existe-t-il déjà ? Choisit entre première inscription et connexion (D-035). Public et sans donnée
 * personnelle : la seule information est « il y a quelqu'un ». Les erreurs de Convex Auth étant masquées en
 * prod, le téléphone ne peut pas le déduire d'un refus.
 */
export const hasAccount = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query("users").first()) !== null,
});
