import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import {
  DISH,
  FRESHNESS,
  MATTER,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import type { BlobGradient, SceneBlob } from "@/engine/physics/dishStage";
import { placeName, whenLabel } from "@/features/fridge/fieldMessages";
import { daysLeftOf } from "@/features/fridge/logic/fieldItems";
import { homeTraits } from "@/features/fridge/logic/places";
import { type Locale, translate } from "@/i18n/translate";
import type { DishLabel } from "@/ui/DishLabels";
import { ingredientName, moodLabel } from "./dishMessages";
import { type DishFit, type HangingDrop, MOODS, type Mood } from "./logic/deck";

/**
 * Ce que la matière du plat montre : une goutte et un texte par plat du deck, goutte du frigo et humeur. Pur :
 * l'écran le recalcule quand le deck, le frigo ou la lumière changent.
 */

export type DishScene = { blobs: SceneBlob[]; labels: DishLabel[] };

/** Une coupure possible après chaque trait d'union : « Lentilles-saucisses » ne se coupe pas au milieu d'un mot. */
const breakable = (text: string) => text.replace(/-/g, "-\u200B");

const PRESENT_CENTER = { x: 0.38, y: 0.3 };

function recipeLook(recipe: Recipe): Pick<SceneBlob, "gradients" | "glow"> {
  return { gradients: recipe.colors.gradients, glow: recipe.colors.aura };
}

function pair(
  colors: readonly string[],
  positions: readonly number[],
): BlobGradient[] {
  return [
    {
      ...PRESENT_CENTER,
      stops: colors.map((color, i) => ({ color, at: positions[i]! })),
    },
  ];
}

/** Les places des gouttes : une au centre, deux de part et d'autre, trois en arc (capture 01). */
export const DROP_SLOTS: Record<number, number[]> = {
  1: [1],
  2: [0, 2],
  3: [0, 1, 2],
};

function dropLook(
  drop: HangingDrop,
  theme: ThemeName,
): Pick<SceneBlob, "gradients" | "glow"> {
  const c = DISH.dropColors;
  if (drop.kind === "present")
    return drop.orange
      ? { gradients: pair(c.orange, c.orangePositions), glow: MATTER.ember }
      : {
          gradients: pair([MATTER.white, drop.item.color], c.presentPositions),
          glow: drop.item.color,
        };
  if (drop.listed)
    return { gradients: pair(c.listed, c.pairPositions), glow: c.listed[1] };
  return {
    gradients: pair(c.missing[theme], c.pairPositions),
    glow: MATTER.white,
  };
}

function dropNote(
  locale: Locale,
  drop: HangingDrop,
  now: number,
  today: Date,
  catalog: readonly Product[],
): string {
  if (drop.kind === "missing")
    return translate(
      locale,
      drop.listed ? "dish.drop.listed" : "dish.drop.missing",
    );
  const days = daysLeftOf(drop.item, now);
  if (drop.item.isReserve || days >= FRESHNESS.stockDays)
    return placeName(
      locale,
      homeTraits(drop.item, catalog).place,
    ).toLowerCase();
  const when = whenLabel(locale, days, today);
  return drop.orange ? translate(locale, "dish.drop.orange", { when }) : when;
}

/** La place d'une humeur, posée au-dessus du souffle quelle que soit la hauteur de l'écran. */
export function moodPlace(
  mood: Mood,
  frameHeight: number,
): { x: number; y: number } {
  const slot = DISH.moods[MOODS.indexOf(mood)]!;
  return { x: slot.x, y: frameHeight - slot.fromBottom };
}

export function dishScene(input: {
  locale: Locale;
  theme: ThemeName;
  deck: readonly DishFit[];
  drops: readonly HangingDrop[];
  moods: readonly { mood: Mood; fit: DishFit }[];
  now: number;
  today: Date;
  /** Hauteur visible, en px du cadre. */
  frameHeight: number;
  catalog: readonly Product[];
}): DishScene {
  const {
    locale,
    theme,
    deck,
    drops,
    moods,
    now,
    today,
    frameHeight,
    catalog,
  } = input;
  const th = THEMES[theme];
  const blobs: SceneBlob[] = [];
  const labels: DishLabel[] = [];

  deck.forEach((fit, i) => {
    const place = i === 0 ? DISH.core : DISH.satellites[i - 1];
    if (!place) return;
    const role = i === 0 ? "core" : "satellite";
    blobs.push({
      key: fit.recipe.key,
      role,
      ...place,
      ...recipeLook(fit.recipe),
    });
    labels.push({
      key: fit.recipe.key,
      role,
      text: breakable(i === 0 ? fit.recipe.title : fit.recipe.short),
      ink: i === 0 ? fit.recipe.colors.ink : th.sub,
    });
  });

  const slots = DROP_SLOTS[drops.length] ?? [];
  drops.forEach((drop, i) => {
    const place = DISH.drops[slots[i]!]!;
    const orange = drop.kind === "present" && drop.orange;
    const key = `drop:${drop.catalogKey}`;
    blobs.push({
      key,
      role: "drop",
      ...place,
      r: DISH.dropR * (orange ? 1 : DISH.dropCalm),
      ...dropLook(drop, theme),
    });
    labels.push({
      key,
      role: "drop",
      text: ingredientName(
        locale,
        catalog,
        drop.catalogKey,
        true,
      ).toLowerCase(),
      note: dropNote(locale, drop, now, today, catalog),
      ink: th.ink,
      noteInk: orange
        ? th.urgent
        : drop.kind === "missing" && drop.listed
          ? DISH.dropColors.listed[1]
          : th.sub,
    });
  });

  moods.forEach(({ mood, fit }) => {
    const place = moodPlace(mood, frameHeight);
    const key = `mood:${mood}`;
    blobs.push({
      key,
      role: "mood",
      ...place,
      r: DISH.moodR,
      ...recipeLook(fit.recipe),
    });
    labels.push({
      key,
      role: "mood",
      text: moodLabel(locale, mood),
      ink: fit.recipe.colors.ink,
    });
  });

  return { blobs, labels };
}
