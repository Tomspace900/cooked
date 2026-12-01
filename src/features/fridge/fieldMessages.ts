import { type AisleId, FRESHNESS, type PlaceId } from "@/design/tokens";
import { type FieldItem, isUrgent } from "@/engine/physics/field";
import type { BubbleSnapshot, FieldNotice } from "@/engine/useField";
import type { ItemNames } from "@/features/fridge/logic/fieldItems";
import {
  type Locale,
  type MessageKey,
  shortList,
  translate,
} from "@/i18n/translate";

/** Logique pure des textes du frigo et du magasin : ce que dit le bandeau selon l'état du champ et les événements. */

const WEEK = 7;
const PAD = 2;
const PERCENT = 100;
const ROUND_TO = 10;

/**
 * Échéance lisible (D-097) : aujourd'hui, demain, le jour de la semaine sous une semaine (« à finir samedi »),
 * sinon « vers le 10/12 ». Partout : bandeau, bulles, plat.
 */
export function whenLabel(locale: Locale, days: number, today: Date): string {
  if (days <= 0) return translate(locale, "when.today");
  if (days === 1) return translate(locale, "when.tomorrow");
  if (days <= FRESHNESS.weekdayMaxDays)
    return translate(
      locale,
      `when.weekday.${(today.getDay() + days) % WEEK}` as MessageKey,
    );
  const due = new Date(today);
  due.setDate(due.getDate() + days);
  const day = String(due.getDate()).padStart(PAD, "0");
  const month = String(due.getMonth() + 1).padStart(PAD, "0");
  return translate(locale, "due.around", { date: `${day}/${month}` });
}

/** Les 7 premières échéances, précalculées pour le worklet de dessin. */
export function whenLabels(locale: Locale, today: Date): string[] {
  return Array.from({ length: FRESHNESS.weekdayMaxDays + 1 }, (_, days) =>
    whenLabel(locale, days, today),
  );
}

/** Le nom d'un rayon du magasin (D-030). */
export function aisleName(locale: Locale, aisle: AisleId): string {
  return translate(locale, `aisle.${aisle}` as MessageKey);
}

/** Le nom d'un endroit de la maison (D-069). */
export function placeName(locale: Locale, place: PlaceId): string {
  return translate(locale, `place.${place}` as MessageKey);
}

/** Le tas d'une bulle, nommé : son endroit chez toi, son rayon au magasin. */
export function groupName(locale: Locale, b: FieldItem): string {
  return b.state === "have"
    ? placeName(locale, b.place)
    : aisleName(locale, b.aisle);
}

/** Ce que le copilote dit d'un produit au frigo quand on le touche. */
export function infoText(
  locale: Locale,
  b: FieldItem,
  today: Date,
  names: ItemNames,
): string {
  const label = names.full(b.key);
  const why = names.why(b.key);
  if (b.isReserve) {
    if (b.quantity < FRESHNESS.lowReserve)
      return translate(locale, "say.have.reserveLow", { label, why });
    return translate(locale, "say.have.reserve", {
      label,
      why,
      percent: Math.round(b.quantity * ROUND_TO) * ROUND_TO,
    });
  }
  // Sans date (non-alimentaire, réserve) : seulement d'où l'agent le sait ; plus de « en stock » (D-097).
  if (b.daysLeft >= FRESHNESS.noDateDays)
    return translate(locale, "say.why", { label, why });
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
  names: ItemNames,
): string | null {
  if (notice.kind === "stowed") {
    const count = notice.count ?? 0;
    return translate(locale, count > 1 ? "say.stowed.many" : "say.stowed.one", {
      count,
    });
  }
  const b = notice.bubble;
  if (!b) return null;
  const short = names.short(b.key);
  switch (notice.kind) {
    case "info":
      return infoText(locale, b, today, names);
    case "taken":
      return translate(locale, "say.taken", { short });
    case "untaken":
      return translate(locale, "say.untaken", { short });
    case "why":
      return translate(locale, "say.why", {
        label: names.full(b.key),
        why: names.why(b.key),
      });
    case "rebuy":
      return translate(locale, "say.rebuy", { short });
    case "alreadyListed":
      return translate(locale, "say.alreadyListed", { short });
    case "finished":
      return translate(locale, "say.finished", { short });
    case "emptied":
      return translate(locale, "say.emptied", { short });
    case "bought": {
      if (b.state !== "have")
        return translate(locale, "say.bought.gone", { short });
      const place = placeName(locale, b.place).toLowerCase();
      if (b.daysLeft >= FRESHNESS.stockDays)
        return translate(locale, "say.bought.cupboard", { short, place });
      return translate(locale, "say.bought.fridge", {
        short,
        place,
        when: whenLabel(locale, b.daysLeft, today),
      });
    }
    case "removed":
      return translate(locale, "say.removed", { short });
    case "revived":
      return translate(locale, "say.revived", { short });
    case "placed":
      return translate(locale, "agent.say.placed", {
        short,
        place: placeName(locale, notice.place ?? b.place).toLowerCase(),
      });
    case "recat":
      return translate(locale, "say.recat", {
        short,
        aisle: aisleName(locale, notice.aisle ?? b.aisle).toLowerCase(),
      });
  }
  return null;
}

/** Le produit d'une bulle : sa clé du catalogue, sinon sa clé sans suffixe de rachat. */
function productOf(b: BubbleSnapshot): string {
  return b.catalogKey ?? b.key.replace(/-re\d+$/, "");
}

/**
 * Voix d'ambiance de chez toi (handoff/docs/06, règles métier) : ce qui est à finir sous 2 jours, puis les réserves
 * presque vides qui ne sont pas déjà sur la liste. `bubbles` : les deux pages, pour voir la liste. Rien à dire :
 * le bandeau se tait (une app pratique, pas de remplissage).
 */
export function fridgeWhisper(
  locale: Locale,
  bubbles: readonly BubbleSnapshot[],
  today: Date,
  names: ItemNames,
): string | null {
  const listed = new Set(
    bubbles.filter((b) => b.state !== "have").map(productOf),
  );
  const urgent = bubbles
    .filter((b) => isUrgent(b))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .map(
      (b) =>
        `${names.short(b.key).toLowerCase()} ${whenLabel(locale, b.daysLeft, today)}`,
    );
  const low = bubbles
    .filter(
      (b) =>
        b.state === "have" &&
        b.isReserve &&
        b.quantity < FRESHNESS.lowReserve &&
        !listed.has(productOf(b)),
    )
    .map((b) => names.short(b.key).toLowerCase());
  const parts: string[] = [];
  if (urgent.length)
    parts.push(
      translate(locale, "fridge.whisper.urgent", {
        items: shortList(locale, urgent),
      }),
    );
  if (low.length)
    parts.push(
      translate(locale, "fridge.whisper.low", {
        items: shortList(locale, low),
      }),
    );
  return parts.length ? parts.join(" ") : null;
}

export function a11yLabel(
  locale: Locale,
  b: BubbleSnapshot,
  today: Date,
  names: ItemNames,
): string {
  const label = names.full(b.key);
  const where = groupName(locale, b);
  if (b.state === "buy")
    return translate(locale, "a11y.bubble.buy", { label, where });
  if (b.state === "taken")
    return translate(locale, "a11y.bubble.taken", { label, where });
  if (b.isReserve)
    return translate(locale, "a11y.bubble.reserve", {
      label,
      where,
      percent: Math.round(b.quantity * PERCENT),
    });
  return translate(locale, "a11y.bubble.have", {
    label,
    where,
    status: whenLabel(locale, b.daysLeft, today),
  });
}
