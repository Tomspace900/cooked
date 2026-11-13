import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { useCallback, useEffect } from "react";
import { api } from "../../convex/_generated/api";
import { ACCOUNT_ID, PASSWORD_MIN_LENGTH } from "./account";
import { localStore } from "./localStore";
import { useServerQuery } from "./serverTrouble";

export type SessionStatus = "loading" | "signedOut" | "signedIn";

/** Ce que devient une tentative de connexion, pour que le bandeau le dise. */
export type SignInOutcome = "ok" | "wrong" | "tooShort" | "unreachable";

/**
 * Session du seul compte (D-035). Le premier mot de passe d'un déploiement vide crée le compte ; ensuite,
 * c'est une connexion. Tout refus se dit « ce n'est pas le bon mot de passe » : en prod, Convex masque la
 * raison exacte, et pour un seul compte elle ne change rien à ce qu'il y a à faire.
 */
export function useSession(): {
  status: SessionStatus;
  /** Aucun compte encore : le mot de passe tapé sera le premier (déploiement vide). */
  firstTime: boolean;
  signInWithPassword: (password: string) => Promise<SignInOutcome>;
} {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const hasAccount = useServerQuery(api.users.hasAccount, {});
  const { signIn } = useAuthActions();

  const signInWithPassword = useCallback(
    async (password: string): Promise<SignInOutcome> => {
      if (hasAccount === undefined) return "unreachable";
      const flow = hasAccount ? "signIn" : "signUp";
      if (flow === "signUp" && password.length < PASSWORD_MIN_LENGTH)
        return "tooShort";
      try {
        const result = await signIn("password", {
          email: ACCOUNT_ID,
          password,
          flow,
        });
        return result.signingIn ? "ok" : "wrong";
      } catch {
        return "wrong";
      }
    },
    [hasAccount, signIn],
  );

  // Une session ouverte sur ce téléphone reste ouverte sans réseau : Convex ne confirme le jeton gardé qu'une fois
  // joint (D-036). Seul un refus du serveur, réseau présent, renvoie à la connexion.
  useEffect(() => {
    if (isAuthenticated) localStore.setSession(true);
    else if (!isLoading) localStore.setSession(false);
  }, [isAuthenticated, isLoading]);

  const status: SessionStatus = isAuthenticated
    ? "signedIn"
    : !isLoading
      ? "signedOut"
      : localStore.hasSession()
        ? "signedIn"
        : "loading";
  return { status, firstTime: hasAccount === false, signInWithPassword };
}
