import type { Item } from "@/data/items";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import {
  aisleName,
  infoText,
  whenLabel,
} from "@/features/fridge/fieldMessages";
import {
  daysLeftOf,
  type ItemWrite,
  itemNames,
  toFieldItem,
} from "@/features/fridge/logic/fieldItems";
import { productName } from "@/features/fridge/logic/matcher";
import { type Locale, shortList, translate } from "@/i18n/translate";
import {
  type DishFit,
  type HangingDrop,
  isOrange,
  type Mood,
} from "./logic/deck";

/** Logique pure des textes du plat : raison, chuchotement du moment, réponses aux gestes (D-055, D-056). */

/** Nom d'un produit, dans la langue du téléphone (D-053) ; le court pour les gouttes. */
export function ingredientName(
  locale: Locale,
  catalog: readonly Product[],
  catalogKey: string,
  short = false,
): string {
  const product = catalog.find((p) => p.key === catalogKey);
  return product ? productName(product, locale, short) : catalogKey;
}

const lower = (text: string) => text.toLowerCase();

/**
 * Pourquoi ce plat, calculé depuis le vrai frigo (D-055) : les produits orange qu'il sauve, puis ce qui manque ;
 * sinon, tout est là. Plus d’accroche écrite dans la recette (D-067) : seule cette raison est dite sous le plat.
 */
export function dishReason(
  locale: Locale,
  fit: DishFit,
  now: number,
  today: Date,
  catalog: readonly Product[],
): string {
  const orange = fit.present
    .filter((item) => isOrange(item, now))
    .sort((a, b) => daysLeftOf(a, now) - daysLeftOf(b, now))
    .map(
      (item) =>
        `${lower(ingredientName(locale, catalog, item.catalogKey!))} ${whenLabel(locale, daysLeftOf(item, now), today)}`,
    );
  const missing = fit.missing.map((key) =>
    lower(ingredientName(locale, catalog, key)),
  );
  const parts = [
    ...(orange.length
      ? [
          translate(locale, "fridge.whisper.urgent", {
            items: shortList(locale, orange),
          }),
        ]
      : []),
    ...(missing.length
      ? [
          translate(locale, "dish.reason.missing", {
            items: shortList(locale, missing),
          }),
        ]
      : []),
  ];
  return parts.length ? parts.join(" ") : translate(locale, "dish.reason.all");
}

/** Sans recette, le bandeau le dit (D-049) ; sinon il se tait, les plats parlent d'eux-mêmes. */
export function dishWhisper(locale: Locale, deckSize: number): string | null {
  return deckSize === 0 ? translate(locale, "dish.whisper.empty") : null;
}

export function moodLabel(locale: Locale, mood: Mood): string {
  return translate(locale, `mood.${mood}`);
}

/** Ce que le bandeau répond à un geste sur le plat. */
export type DishNotice =
  | { kind: "noVariant" }
  | { kind: "variant"; recipe: Recipe }
  | { kind: "mood"; mood: Mood }
  | { kind: "moodSame"; mood: Mood }
  | { kind: "newBatch" }
  | { kind: "agent" };

export function dishNoticeText(locale: Locale, notice: DishNotice): string {
  switch (notice.kind) {
    case "noVariant":
      return translate(locale, "dish.say.noVariant");
    case "variant":
      return translate(locale, "dish.say.variant", {
        title: notice.recipe.title,
      });
    case "mood":
      return translate(locale, "dish.say.mood", {
        mood: moodLabel(locale, notice.mood),
      });
    case "moodSame":
      return translate(locale, "dish.say.moodSame", {
        mood: moodLabel(locale, notice.mood),
      });
    case "newBatch":
      return translate(locale, "dish.say.newBatch");
    case "agent":
      return translate(locale, "dish.say.agent");
  }
}

/** Ce qu'il faut savoir pour répondre au toucher d'une goutte. */
export type DropContext = {
  locale: Locale;
  now: number;
  today: Date;
  /** Le plat au centre : un ingrédient ajouté aux courses dit pour quoi (D-033). */
  recipe: Recipe;
  catalog: readonly Product[];
  /** Le plat cité par un pourquoi (D-167) : `dishNameOf`. */
  dishName: (key: string) => string | undefined;
};

/**
 * Toucher une goutte accrochée : une présente dit d'où le copilote le sait ; une pâle s'ajoute aux courses
 * (source `recipe`), et toucher encore la retire. Un produit déjà sur la liste pour une autre raison n'est pas
 * retiré : le bandeau le dit.
 */
export function dropTap(
  drop: HangingDrop,
  ctx: DropContext,
): { message: string; write: ItemWrite | null } {
  const { locale } = ctx;
  if (drop.kind === "present") {
    const item: Item = drop.item;
    const names = itemNames(
      (catalogKey, part) =>
        catalogKey === item.catalogKey && part === "home" ? item : undefined,
      locale,
      ctx.catalog,
      ctx.dishName,
    );
    return {
      message: infoText(
        locale,
        toFieldItem(item, ctx.now, ctx.catalog),
        ctx.today,
        names,
      ),
      write: null,
    };
  }
  const label = ingredientName(locale, ctx.catalog, drop.catalogKey);
  if (drop.listed) {
    if (drop.listed.why.source !== "recipe")
      return {
        message: translate(locale, "say.alreadyListed", { short: label }),
        write: null,
      };
    return {
      message: translate(locale, "dish.say.removed", { label }),
      write: { catalogKey: drop.listed.catalogKey, intent: { kind: "unlist" } },
    };
  }
  const product = ctx.catalog.find((p) => p.key === drop.catalogKey);
  if (!product) return { message: label, write: null };
  return {
    message: translate(locale, "dish.say.added", {
      label,
      aisle: lower(aisleName(locale, product.aisle)),
    }),
    write: {
      catalogKey: product.key,
      intent: {
        kind: "list",
        why: { source: "recipe", at: ctx.now, recipe: ctx.recipe.key },
      },
    },
  };
}

const DAY = 86_400_000;

/**
 * « Au frigo depuis 2 jours » (D-135) : des restes au plat, une seule phrase. Le jour de cuisine se lit sur
 * l'échéance de l'item et la conservation estimée par l'agent ; sans elles, rien n'est dit.
 */
export function leftoverSince(
  locale: Locale,
  item: { expiresAt?: number },
  shelfLifeDays: number | undefined,
  now: number,
): string {
  if (item.expiresAt === undefined || shelfLifeDays === undefined) return "";
  const cooked = item.expiresAt - shelfLifeDays * DAY;
  const days = Math.max(0, Math.floor((now - cooked) / DAY));
  if (days === 0) return translate(locale, "dish.leftoverSince.today");
  if (days === 1) return translate(locale, "dish.leftoverSince.one");
  return translate(locale, "dish.leftoverSince.many", { days });
}
