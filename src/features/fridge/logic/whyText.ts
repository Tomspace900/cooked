import { type Locale, translate } from "@/i18n/translate";
import type { Why } from "./rows";

const PAD = 2;

/** Date courte des phrases « coché au magasin le 31/10 » : jour/mois à l'heure du téléphone, dans les deux langues. */
export function shortDate(at: number): string {
  const d = new Date(at);
  const day = String(d.getDate()).padStart(PAD, "0");
  const month = String(d.getMonth() + 1).padStart(PAD, "0");
  return `${day}/${month}`;
}

/**
 * La phrase d'un pourquoi (D-167), dans la langue du téléphone et à son heure. Le titre d'une recette garde sa
 * langue (D-053) ; une recette disparue (une idée éphémère autour d'un reste, D-136) donne « Pour une recette ».
 * `recipeTitle` rend aussi le nom composé d'un assemblage (`assembly:<base>+…`, D-163).
 */
export function whyText(
  why: Why,
  locale: Locale,
  recipeTitle: (key: string) => string | undefined,
): string {
  const date = shortDate(why.at);
  switch (why.source) {
    case "shopping":
      return translate(locale, "why.shopping", { date });
    case "told":
      return translate(locale, "why.toldOn", { date });
    case "added":
      return translate(locale, "why.added", { date });
    case "rebuy":
      return translate(locale, "why.rebuy");
    case "recipe": {
      const recipe = why.recipe ? recipeTitle(why.recipe) : undefined;
      return recipe
        ? translate(locale, "why.recipe", { recipe })
        : translate(locale, "why.recipeGone");
    }
    case "cooked":
      return translate(locale, "why.cookedOn", { date });
    case "finished":
      return translate(locale, "why.finishedOn", { date });
  }
}

/** Ce qu'on dit d'une ligne ouverte à la place de son pourquoi (D-182) : « Ouvert le 09/12 ». */
export function openedText(openedAt: number, locale: Locale): string {
  return translate(locale, "why.openedOn", { date: shortDate(openedAt) });
}
