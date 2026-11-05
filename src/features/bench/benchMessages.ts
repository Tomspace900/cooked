import { FRESHNESS } from "@/design/tokens";
import { type FieldItem, isUrgent } from "@/engine/physics/field";
import type { BubbleSnapshot, FieldNotice } from "@/engine/useField";
import {
  joinList,
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@/i18n/translate";
import { BENCH_ITEMS } from "./data/benchItems";

/** Logique pure des textes de l'écran-banc : ce que dit le bandeau selon l'état du champ et les événements. */

const WEEK = 7;
const PERCENT = 100;
const ROUND_TO = 10;

export function baseKey(key: string): string {
  return key.replace(/-re\d+$/, "");
}

function productKey(key: string, short: boolean): MessageKey {
  return `product.${baseKey(key)}${short ? ".short" : ""}` as MessageKey;
}

export function shortLabel(locale: Locale, key: string): string {
  return translate(locale, productKey(key, true));
}

export function fullLabel(locale: Locale, key: string): string {
  return translate(locale, productKey(key, false));
}

/** Échéance lisible : aujourd'hui, demain, un jour de la semaine, puis « dans N j ». */
export function whenLabel(locale: Locale, days: number, today: Date): string {
  if (days <= 0) return translate(locale, "when.today");
  if (days === 1) return translate(locale, "when.tomorrow");
  if (days <= FRESHNESS.weekdayMaxDays)
    return translate(
      locale,
      `when.weekday.${(today.getDay() + days) % WEEK}` as MessageKey,
    );
  return translate(locale, "when.inDays", { days });
}

/** Les 7 premières échéances, précalculées pour le worklet de dessin. */
export function whenLabels(locale: Locale, today: Date): string[] {
  return Array.from({ length: FRESHNESS.weekdayMaxDays + 1 }, (_, days) =>
    whenLabel(locale, days, today),
  );
}

function whyText(locale: Locale, key: string): string {
  const item = BENCH_ITEMS.find((i) => i.key === baseKey(key));
  if (!item || key !== baseKey(key)) return translate(locale, "why.rebuy");
  const params: MessageParams = { ...item.whyParams };
  if (typeof params.recipe === "string")
    params.recipe = translate(locale, `recipe.${params.recipe}` as MessageKey);
  return translate(locale, item.why, params);
}

export function aisleName(
  locale: Locale,
  aisle: FieldItem["aisle"],
  page: number,
): string {
  if (page === 0 && aisle === "grocery")
    return translate(locale, "aisle.grocery.fridge");
  return translate(locale, `aisle.${aisle}` as MessageKey);
}

/** Ce que le copilote dit d'un produit au frigo quand on le touche. */
function infoText(locale: Locale, b: FieldItem, today: Date): string {
  const label = fullLabel(locale, b.key);
  const why = whyText(locale, b.key);
  if (b.isReserve) {
    if (b.quantity < FRESHNESS.lowReserve)
      return translate(locale, "say.have.reserveLow", { label, why });
    return translate(locale, "say.have.reserve", {
      label,
      why,
      percent: Math.round(b.quantity * ROUND_TO) * ROUND_TO,
    });
  }
  if (b.daysLeft >= FRESHNESS.stockDays)
    return translate(locale, "say.have.stock", { label, why });
  return translate(locale, "say.have.fresh", {
    label,
    why,
    when: whenLabel(locale, b.daysLeft, today),
  });
}

/** Texte du bandeau pour un événement, ou null si l'événement ne se dit pas. */
export function noticeText(
  locale: Locale,
  notice: FieldNotice,
  today: Date,
): string | null {
  if (notice.kind === "stowed") {
    const count = notice.count ?? 0;
    return translate(locale, count > 1 ? "say.stowed.many" : "say.stowed.one", {
      count,
    });
  }
  const b = notice.bubble;
  if (!b) return null;
  const short = shortLabel(locale, b.key);
  switch (notice.kind) {
    case "info":
      return infoText(locale, b, today);
    case "taken":
      return translate(locale, "say.taken", { short });
    case "untaken":
      return translate(locale, "say.untaken", { short });
    case "why":
      return translate(locale, "say.why", {
        label: fullLabel(locale, b.key),
        why: whyText(locale, b.key),
      });
    case "rebuy":
      return translate(locale, "say.rebuy", { short });
    case "alreadyListed":
      return translate(locale, "say.alreadyListed", { short });
    case "finished":
      return translate(locale, "say.finished", { short });
    case "emptied":
      return translate(locale, "say.emptied", { short });
    case "bought":
      if (b.state !== "have")
        return translate(locale, "say.bought.gone", { short });
      if (b.daysLeft >= FRESHNESS.stockDays)
        return translate(locale, "say.bought.cupboard", { short });
      return translate(locale, "say.bought.fridge", {
        short,
        when: whenLabel(locale, b.daysLeft, today),
      });
    case "removed":
      return translate(locale, "say.removed", { short });
    case "revived":
      return translate(locale, "say.revived", { short });
    case "recat":
      return translate(locale, "say.recat", {
        short,
        aisle: aisleName(
          locale,
          notice.aisle ?? b.aisle,
          notice.page ?? 0,
        ).toLowerCase(),
      });
  }
  return null;
}

/** Voix d'ambiance du frigo : ce qui est à finir vite, puis les réserves presque vides. */
export function fridgeWhisper(
  locale: Locale,
  bubbles: readonly BubbleSnapshot[],
  today: Date,
): string {
  const urgent = bubbles
    .filter((b) => isUrgent(b))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .map(
      (b) =>
        `${shortLabel(locale, b.key).toLowerCase()} ${whenLabel(locale, b.daysLeft, today)}`,
    );
  const low = bubbles
    .filter(
      (b) =>
        b.state === "have" && b.isReserve && b.quantity < FRESHNESS.lowReserve,
    )
    .map((b) => shortLabel(locale, b.key).toLowerCase());
  const parts: string[] = [];
  if (urgent.length)
    parts.push(
      translate(locale, "fridge.whisper.urgent", {
        items: joinList(locale, urgent),
      }),
    );
  if (low.length)
    parts.push(
      translate(locale, "fridge.whisper.low", { items: joinList(locale, low) }),
    );
  return parts.length
    ? parts.join(" ")
    : translate(locale, "fridge.whisper.calm");
}

export function storeWhisper(
  locale: Locale,
  bubbles: readonly BubbleSnapshot[],
): string {
  const toTake = bubbles.filter((b) => b.state === "buy").length;
  const taken = bubbles.filter((b) => b.state === "taken").length;
  if (!toTake && taken) return translate(locale, "store.whisper.allTaken");
  if (!toTake) return translate(locale, "store.whisper.empty");
  return translate(locale, "store.whisper.toTake", { count: toTake });
}

export function a11yLabel(
  locale: Locale,
  b: BubbleSnapshot,
  today: Date,
): string {
  const label = fullLabel(locale, b.key);
  const aisle = aisleName(locale, b.aisle, b.state === "have" ? 0 : 1);
  if (b.state === "buy")
    return translate(locale, "a11y.bubble.buy", { label, aisle });
  if (b.state === "taken")
    return translate(locale, "a11y.bubble.taken", { label, aisle });
  if (b.isReserve)
    return translate(locale, "a11y.bubble.reserve", {
      label,
      aisle,
      percent: Math.round(b.quantity * PERCENT),
    });
  return translate(locale, "a11y.bubble.have", {
    label,
    aisle,
    status: whenLabel(locale, b.daysLeft, today),
  });
}
