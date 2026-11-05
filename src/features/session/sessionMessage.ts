import { PASSWORD_MIN_LENGTH } from "@/data/account";
import type { SignInOutcome } from "@/data/session";
import { type Locale, translate } from "@/i18n/translate";

/** Où en est la connexion : la question, la vérification, puis la réponse. */
export type SignInPhase = "ask" | "checking" | Exclude<SignInOutcome, "ok">;

/** Ce que dit le bandeau de l'écran de connexion : une seule chose à la fois, avec chaleur (D-035). */
export function sessionMessage(
  locale: Locale,
  phase: SignInPhase,
  firstTime: boolean,
): string {
  switch (phase) {
    case "ask":
      return translate(locale, firstTime ? "session.askFirst" : "session.ask");
    case "checking":
      return translate(locale, "session.checking");
    case "wrong":
      return translate(locale, "session.wrong");
    case "tooShort":
      return translate(locale, "session.tooShort", {
        min: PASSWORD_MIN_LENGTH,
      });
    case "unreachable":
      return translate(locale, "session.unreachable");
  }
}
