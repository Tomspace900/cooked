import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import {
  DESTINATIONS,
  DISH,
  FRESHNESS,
  MATTER,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import type { BlobGlass, SceneBlob } from "@/engine/physics/dishStage";
import { levelOf } from "@/engine/physics/field";
import { placeName, whenLabel } from "@/features/fridge/fieldMessages";
import { daysLeftOf, toFieldItem } from "@/features/fridge/logic/fieldItems";
import { homeTraits } from "@/features/fridge/logic/places";
import { type Locale, translate } from "@/i18n/translate";
import type { DishLabel } from "@/ui/DishLabels";
import { ingredientName, moodLabel } from "./dishMessages";
import { type DishFit, type HangingDrop, MOODS, type Mood } from "./logic/deck";
import { titleInk } from "./logic/ink";

/**
 * Ce que la matière du plat montre : une goutte et un texte par plat du deck, goutte du frigo et humeur. Pur :
 * l'écran le recalcule quand le deck, le frigo ou la lumière changent.
 */

export type DishScene = { blobs: SceneBlob[]; labels: DishLabel[] };

/** Une coupure possible après chaque trait d'union : « Lentilles-saucisses » ne se coupe pas au milieu d'un mot. */
export const breakable = (text: string) => text.replace(/-/g, "-\u200B");

function recipeLook(recipe: Recipe): Pick<SceneBlob, "gradients" | "glow"> {
  return { gradients: recipe.colors.gradients, glow: recipe.colors.aura };
}

/**
 * Les places de `count` gouttes d'ingrédients : un arc sous le noyau, centré en bas, autant de gouttes que la
 * recette a d'ingrédients principaux (D-104). La première est à gauche.
 */
export function dropPlaces(count: number): { x: number; y: number }[] {
  const { distance, spacing, span } = DISH.dropArc;
  const step = count > 1 ? Math.min(spacing, span / (count - 1)) : 0;
  return Array.from({ length: count }).map((_, i) => {
    const degrees = 90 + ((count - 1) / 2 - i) * step;
    const angle = (degrees * Math.PI) / 180;
    return {
      x: DISH.core.x + distance * Math.cos(angle),
      y: DISH.core.y + distance * Math.sin(angle),
    };
  });
}

/**
 * La largeur du texte de chaque goutte : celle du rôle, réduite quand une voisine est presque à la même hauteur,
 * pour que leurs textes ne se chevauchent pas (les deux gouttes du milieu d'un arc de quatre).
 */
export function dropLabelWidths(
  places: readonly { x: number; y: number }[],
): number[] {
  const { dropLabelWidth, dropLabelClear, dropLabelGap } = DISH;
  return places.map((place, i) =>
    [places[i - 1], places[i + 1]]
      .filter(
        (n): n is { x: number; y: number } =>
          !!n && Math.abs(n.y - place.y) < dropLabelClear,
      )
      .reduce<number>(
        (width, n) => Math.min(width, Math.abs(n.x - place.x) - dropLabelGap),
        dropLabelWidth,
      ),
  );
}

/** La taille d'une goutte d'ingrédient : pleine si elle est orange, un peu plus petite sinon, et dans un arc chargé. */
export function dropRadius(orange: boolean, count: number): number {
  const crowd = count >= DISH.dropArc.crowded ? DISH.dropArc.crowdedScale : 1;
  return DISH.dropR * (orange ? 1 : DISH.dropCalm) * crowd;
}

/**
 * Une goutte d'ingrédient est une bulle de chez toi : la couleur du produit, remplie à son niveau (là, ou déjà dans
 * le panier), vide quand il manque (son liseré dit « encore à prendre », comme au magasin).
 */
function dropGlass(
  drop: HangingDrop,
  now: number,
  catalog: readonly Product[],
): BlobGlass {
  const item = drop.kind === "present" ? drop.item : drop.listed;
  if (item)
    return {
      color: item.color,
      fill: levelOf(toFieldItem(item, now, catalog)),
      urgent: drop.kind === "present" && drop.orange,
    };
  const product = catalog.find((p) => p.key === drop.catalogKey);
  return { color: product?.color ?? MATTER.white, fill: 0, urgent: false };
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

/** La place d'une humeur, posée au-dessus de l'agent quelle que soit la hauteur de l'écran. */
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
  /** Le noyau est un assemblage : ses gouttes se lancent (D-147). */
  throwable?: boolean;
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
    throwable = false,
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
      ink: i === 0 ? titleInk(fit.recipe.colors) : th.sub,
    });
  });

  const places = dropPlaces(drops.length);
  const widths = dropLabelWidths(places);
  drops.forEach((drop, i) => {
    const place = places[i]!;
    const orange = drop.kind === "present" && drop.orange;
    const key = `drop:${drop.catalogKey}`;
    const glass = dropGlass(drop, now, catalog);
    blobs.push({
      key,
      role: "drop",
      ...place,
      r: dropRadius(orange, drops.length),
      gradients: [],
      glow: glass.color,
      glass,
      throwable,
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
      width: widths[i],
      ink: th.ink,
      noteInk: orange
        ? th.urgent
        : drop.kind === "missing" && drop.listed
          ? // Déjà sur ta liste : la couleur de chez toi, où vit la liste (D-092).
            DESTINATIONS.fridge[theme].color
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
