import type { AskResult, Effect, Pending } from "@/data/agent";
import type { PlaceId } from "@/design/tokens";
import { placeName, whenLabel } from "@/features/fridge/fieldMessages";
import { DAY_MS } from "@/features/fridge/logic/shelfLife";
import { joinList, type Locale, translate } from "@/i18n/translate";

/**
 * Ce que le bandeau dit de l'agent (D-080, D-092) : une ligne, et si c'est une erreur. Fonctions pures, en
 * français et en anglais. Une erreur (rouge) : une phrase refusée hors ligne, la voix sans réseau, le coupe-circuit,
 * l'échec après le nouvel essai, une erreur serveur. « Je n'ai pas compris » et une question restent normales.
 */
export type BandLine = { text: string; error: boolean };

/** Les noms que le bandeau connaît : un produit par sa clé, une recette par sa clé. */
export type AgentNames = {
  product: (key: string) => string;
  recipe: (key: string) => string;
};

export type AgentError =
  | "offline"
  | "noVoice"
  | "noMic"
  | "offlineDelete"
  | "budget"
  | "failed"
  | "server";

/** Le mois qui suit, nommé (« décembre ») : l'agent revient le 1er (D-079). */
function nextMonth(locale: Locale, now: number): string {
  const d = new Date(now);
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    month: "long",
  }).format(new Date(d.getFullYear(), d.getMonth() + 1, 1));
}

export function errorLine(
  locale: Locale,
  error: AgentError,
  now: number,
): BandLine {
  const text =
    error === "offline"
      ? translate(locale, "agent.error.offline")
      : error === "noVoice"
        ? translate(locale, "agent.error.noVoice")
        : error === "noMic"
          ? translate(locale, "agent.error.noMic")
          : error === "offlineDelete"
            ? translate(locale, "agent.error.offlineDelete")
            : error === "budget"
              ? translate(locale, "agent.error.budget", {
                  month: nextMonth(locale, now),
                })
              : translate(locale, "agent.error.failed");
  return { text, error: true };
}

function effectText(
  locale: Locale,
  effect: Effect,
  names: AgentNames,
  now: number,
): string | null {
  const short = "product" in effect ? names.product(effect.product) : "";
  switch (effect.kind) {
    case "finished":
      return translate(
        locale,
        effect.emptied ? "say.emptied" : "say.finished",
        { short },
      );
    case "listed":
      return translate(
        locale,
        effect.already ? "say.alreadyListed" : "agent.say.listed",
        { short },
      );
    case "home":
      return null; // dit avec l'endroit par `homeText`, qui connaît le produit
    case "leftover":
      return effect.portions > 1
        ? translate(locale, "agent.say.leftover.many", {
            short: effect.short[locale],
            count: effect.portions,
          })
        : translate(locale, "agent.say.leftover.one", {
            short: effect.short[locale],
          });
    case "unlisted":
      return translate(locale, "say.removed", { short });
    case "shoppingDone":
      return effect.count === 1
        ? translate(locale, "say.stowed.one")
        : translate(locale, "say.stowed.many", { count: effect.count });
    case "opened":
      return effect.expiresAt === null
        ? translate(locale, "agent.say.opened", { short })
        : translate(locale, "agent.say.openedDated", {
            short,
            when: whenLabel(
              locale,
              Math.max(0, Math.ceil((effect.expiresAt - now) / DAY_MS)),
              new Date(now),
            ),
          });
    case "dated":
      return effect.expiresAt === null
        ? null
        : translate(locale, "agent.say.dated", {
            short,
            when: whenLabel(
              locale,
              Math.max(0, Math.ceil((effect.expiresAt - now) / DAY_MS)),
              new Date(now),
            ),
          });
    case "product":
      if (effect.name)
        return translate(locale, "agent.say.renamed", {
          name: effect.name[locale],
        });
      return effect.place !== null
        ? translate(locale, "agent.say.placed", {
            short,
            place: placeName(locale, effect.place as PlaceId).toLowerCase(),
          })
        : effect.shelfLifeDays !== null
          ? translate(locale, "agent.say.keeps", {
              short,
              days: effect.shelfLifeDays,
            })
          : null;
    case "notFound":
      return translate(locale, "agent.say.notFound", { short });
    case "linked":
    case "unlinked":
      return translate(
        locale,
        effect.kind === "linked" ? "agent.say.linked" : "agent.say.unlinked",
        {
          recipe: names.recipe(effect.recipe),
          variant: names.recipe(effect.variant),
        },
      );
  }
}

/** La question de la goutte de confirmation (D-081) : ce qu'elle fera. */
export function confirmQuestion(
  locale: Locale,
  pending: Pending,
  names: AgentNames,
): string {
  return pending.kind === "product"
    ? translate(locale, "agent.confirm.product", {
        short: names.product(pending.key),
      })
    : translate(locale, "agent.confirm.recipe", {
        title: names.recipe(pending.key),
      });
}

/** Maintenir la goutte : ce qu'elle fera, sans rien supprimer (D-094). */
export function confirmDetail(
  locale: Locale,
  pending: Pending,
  names: AgentNames,
): string {
  return pending.kind === "product"
    ? translate(locale, "agent.confirm.productDetail", {
        short: names.product(pending.key),
      })
    : translate(locale, "agent.confirm.recipeDetail", {
        title: names.recipe(pending.key),
      });
}

/** Garder (D-094) : le bandeau le dit seulement si ce qu'on garde n'est pas à l'écran. */
export function keptLine(
  locale: Locale,
  pending: Pending,
  names: AgentNames,
): BandLine {
  return {
    text:
      pending.kind === "product"
        ? translate(locale, "agent.say.kept", {
            short: names.product(pending.key),
          })
        : translate(locale, "agent.say.keptRecipe", {
            title: names.recipe(pending.key),
          }),
    error: false,
  };
}

export function deletedLine(
  locale: Locale,
  pending: Pending,
  names: AgentNames,
): BandLine {
  return {
    text:
      pending.kind === "product"
        ? translate(locale, "agent.say.deleted", {
            short: names.product(pending.key),
          })
        : translate(locale, "agent.say.deletedRecipe", {
            title: names.recipe(pending.key),
          }),
    error: false,
  };
}

/**
 * La réponse de l'agent au bandeau : ce qui a changé, ce qui a été refusé, la réponse ou la question du modèle,
 * puis la question de la première suppression qui attend. `home` dit l'endroit d'un produit rangé chez toi.
 */
export function resultLine(
  locale: Locale,
  result: AskResult,
  names: AgentNames,
  home: (product: string) => PlaceId,
  now: number,
): BandLine {
  if (!result.ok)
    return errorLine(
      locale,
      result.reason === "budget" ? "budget" : "failed",
      now,
    );
  const said = [
    ...result.effects.map((effect) =>
      effect.kind === "home"
        ? translate(
            locale,
            effect.fromList ? "say.addedFromList" : "say.addedHome",
            {
              short: names.product(effect.product),
              place: placeName(locale, home(effect.product)).toLowerCase(),
            },
          )
        : effectText(locale, effect, names, now),
    ),
    ...result.refused.map((r) =>
      translate(locale, "agent.say.refused", {
        short: names.product(r.product),
        recipes: joinList(locale, r.recipes),
      }),
    ),
    ...result.actions.map((action) =>
      action.type === "answer"
        ? action.text
        : action.type === "ask"
          ? action.question
          : null,
    ),
    result.pending[0]
      ? confirmQuestion(locale, result.pending[0], names)
      : null,
  ].filter((text): text is string => Boolean(text));
  return { text: said.join(" "), error: false };
}

export function undoneLine(locale: Locale): BandLine {
  return { text: translate(locale, "agent.say.undone"), error: false };
}
