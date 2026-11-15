import type { Item, NewItem } from "@/data/items";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import type { Moment } from "@/design/light";
import {
  aisleName,
  infoText,
  whenLabel,
} from "@/features/fridge/fieldMessages";
import {
  daysLeftOf,
  itemNames,
  toFieldItem,
  type Write,
} from "@/features/fridge/logic/fieldItems";
import { productName } from "@/features/fridge/logic/matcher";
import {
  joinList,
  type Locale,
  type MessageKey,
  translate,
} from "@/i18n/translate";
import {
  DECK_SIZE,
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
            items: joinList(locale, orange),
          }),
        ]
      : []),
    ...(missing.length
      ? [
          translate(locale, "dish.reason.missing", {
            items: joinList(locale, missing),
          }),
        ]
      : []),
  ];
  return parts.length ? parts.join(" ") : translate(locale, "dish.reason.all");
}

const COUNT_WORDS = [1, 2, 3] as const;

/** La voix d'ambiance du plat, selon le moment et le nombre de plats ; sans recette, le bandeau le dit (D-049). */
export function dishWhisper(
  locale: Locale,
  moment: Moment,
  deckSize: number,
): string {
  if (deckSize === 0) return translate(locale, "dish.whisper.empty");
  const count = COUNT_WORDS[Math.min(deckSize, DECK_SIZE) - 1]!;
  if (moment === "midday" || moment === "evening")
    return translate(locale, `dish.whisper.${moment}.${count}` as MessageKey);
  return translate(locale, `dish.whisper.${moment}` as MessageKey);
}

export function moodLabel(locale: Locale, mood: Mood): string {
  return translate(locale, `mood.${mood}`);
}

/** Ce que le bandeau répond à un geste sur le plat. */
export type DishNotice =
  | { kind: "shiver" }
  | { kind: "noVariant" }
  | { kind: "variant"; recipe: Recipe }
  | { kind: "mood"; mood: Mood }
  | { kind: "moodSame"; mood: Mood }
  | { kind: "newBatch" }
  | { kind: "breath" };

export function dishNoticeText(locale: Locale, notice: DishNotice): string {
  switch (notice.kind) {
    case "shiver":
      return translate(locale, "dish.say.shiver");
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
    case "breath":
      return translate(locale, "dish.say.breath");
  }
}

/** Ce qu'il faut savoir pour répondre au toucher d'une goutte. */
export type DropContext = {
  locale: Locale;
  now: number;
  today: Date;
  /** Le plat au centre : un ingrédient ajouté aux courses dit pour quoi (D-033). */
  recipe: Recipe;
  newId: () => string;
  catalog: readonly Product[];
};

/**
 * Toucher une goutte accrochée : une présente dit d'où le copilote le sait ; une pâle s'ajoute aux courses
 * (source `recipe`), et toucher encore la retire. Un produit déjà sur la liste pour une autre raison n'est pas
 * retiré : le bandeau le dit.
 */
export function dropTap(
  drop: HangingDrop,
  ctx: DropContext,
): { message: string; write: Write | null } {
  const { locale } = ctx;
  if (drop.kind === "present") {
    const item: Item = drop.item;
    const names = itemNames(
      (key) => (key === item.clientId ? item : undefined),
      locale,
      ctx.catalog,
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
    if (drop.listed.source !== "recipe")
      return {
        message: translate(locale, "say.alreadyListed", { short: label }),
        write: null,
      };
    return {
      message: translate(locale, "dish.say.removed", { label }),
      write: {
        kind: "update",
        clientId: drop.listed.clientId,
        patch: { removedAt: ctx.now },
      },
    };
  }
  const product = ctx.catalog.find((p) => p.key === drop.catalogKey);
  if (!product) return { message: label, write: null };
  const item: NewItem = {
    clientId: ctx.newId(),
    catalogKey: product.key,
    aisle: product.aisle,
    state: "buy",
    color: product.color,
    quantity: 0,
    isReserve: product.isReserve ?? false,
    why: translate(locale, "why.recipe", { recipe: lower(ctx.recipe.short) }),
    source: "recipe",
  };
  return {
    message: translate(locale, "dish.say.added", {
      label,
      aisle: lower(aisleName(locale, product.aisle)),
    }),
    write: { kind: "create", item },
  };
}
