import { type Locale, translate } from "@/i18n/translate";

/**
 * Ce qui a coincé : le serveur (une requête ou une écriture Convex échoue, l'écran reste servi par ce que le
 * téléphone a gardé) ou l'écran lui-même (une erreur de rendu, rattrapée par la limite d'erreur).
 */
export type Trouble = "server" | "screen";

/** Le bandeau dit, avec chaleur, que quelque chose a coincé, sans jargon. */
export function troubleMessage(locale: Locale, trouble: Trouble): string {
  return translate(
    locale,
    trouble === "server" ? "trouble.server" : "trouble.screen",
  );
}

/**
 * La voix d'ambiance d'un écran, sauf quand le serveur coince : le bandeau ne dit qu'une chose à la fois, et un
 * souci passe avant le chuchotement. Les réponses aux gestes, elles, passent devant les deux.
 */
export function ambientVoice(
  locale: Locale,
  whisper: string | null,
  serverStuck: boolean,
): string | null {
  return serverStuck ? troubleMessage(locale, "server") : whisper;
}
