import type { Recipe } from "@/data/recipes";
import { joinList, type Locale, translate } from "@/i18n/translate";

/**
 * Ce que le bandeau dit d'une recette que l'agent vient d'écrire ou de corriger (D-085, D-096) : sa durée, calculée
 * des étapes, l'équipement qui ne va pas de soi, et le nombre de repas ou de parts. Fonctions pures, fr et en.
 */

type Facts = Pick<Recipe, "steps" | "meals" | "notADish" | "title">;

const MINUTE = 60;
const HOUR = 3600;
/** Une attente de plus d'une heure (frigo, repos) se dit à part : « 15 min, puis 4 h d'attente ». */
const LONG_WAIT_SEC = HOUR;
const ROUND_MIN = 5;

/** « 15 min », « 1 h 30 », « 4 h » : arrondi aux 5 minutes au-delà d'un quart d'heure. */
export function durationText(locale: Locale, seconds: number): string {
  const raw = Math.max(1, Math.round(seconds / MINUTE));
  const minutes = raw > 15 ? Math.round(raw / ROUND_MIN) * ROUND_MIN : raw;
  if (minutes < 60) return translate(locale, "recipe.minutes", { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest
    ? translate(locale, "recipe.hoursMinutes", {
        hours,
        minutes: String(rest).padStart(2, "0"),
      })
    : translate(locale, "recipe.hours", { hours });
}

/** La durée d'une recette : la fin de sa dernière étape ; une longue attente est dite à part. */
export function recipeDuration(
  locale: Locale,
  recipe: Pick<Facts, "steps">,
): string {
  const end = (step: Facts["steps"][number]) =>
    step.plannedStartSec + Math.max(step.workSec, step.timerSec);
  const wait = recipe.steps.find((step) => step.timerSec > LONG_WAIT_SEC);
  if (!wait) return durationText(locale, Math.max(0, ...recipe.steps.map(end)));
  return translate(locale, "recipe.thenWait", {
    work: durationText(locale, wait.plannedStartSec + wait.workSec),
    wait: durationText(locale, wait.timerSec),
  });
}

/** L'équipement qui ne va pas de soi (four, cuiseur à riz, batteur), dans l'ordre des étapes. */
const NOT_OBVIOUS = ["oven", "cooker", "mixer"] as const;

export function recipeEquipment(
  locale: Locale,
  recipe: Pick<Facts, "steps">,
): string[] {
  const used = [...new Set(recipe.steps.map((step) => step.visual))];
  return used
    .filter((visual): visual is (typeof NOT_OBVIOUS)[number] =>
      (NOT_OBVIOUS as readonly string[]).includes(visual),
    )
    .map((visual) => translate(locale, `recipe.equipment.${visual}`));
}

/** « 4 repas », ou « 4 parts » pour ce qui n'est pas un plat (un dessert, D-096). */
export function recipePortions(
  locale: Locale,
  recipe: Pick<Facts, "meals" | "notADish">,
): string {
  if (recipe.meals === 1)
    return translate(
      locale,
      recipe.notADish ? "recipe.portion" : "recipe.meal",
    );
  return translate(
    locale,
    recipe.notADish ? "recipe.portions" : "recipe.meals",
    {
      count: recipe.meals,
    },
  );
}

/** La ligne du bandeau : « Tiramisu : 15 min, puis 4 h d'attente. Batteur. 4 parts. » */
export function recipeLine(locale: Locale, recipe: Facts): string {
  const equipment = recipeEquipment(locale, recipe);
  const tools = equipment.length
    ? ` ${capitalize(joinList(locale, equipment))}.`
    : "";
  return `${translate(locale, "recipe.line", {
    title: recipe.title,
    duration: recipeDuration(locale, recipe),
  })}${tools} ${capitalize(recipePortions(locale, recipe))}.`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
