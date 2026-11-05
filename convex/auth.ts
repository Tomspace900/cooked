import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";

/**
 * Un seul compte, par mot de passe (D-006, D-035). L'identifiant est fixé dans la configuration de l'app ;
 * Thomas ne tape que son mot de passe.
 *
 * Exception d'architecture : `createOrUpdateUser` remplace la création d'utilisateur de Convex Auth pour
 * fermer l'inscription côté serveur. Sur un déploiement vide, le premier mot de passe crée le compte ;
 * ensuite, toute nouvelle inscription est refusée, quel que soit l'identifiant envoyé.
 */
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password],
  callbacks: {
    async createOrUpdateUser(ctx, args) {
      if (args.existingUserId) return args.existingUserId;
      const someone = await ctx.db.query("users").first();
      if (someone) throw new ConvexError("signUpClosed");
      return await ctx.db.insert("users", {
        email: args.profile.email ?? undefined,
      });
    },
  },
});
