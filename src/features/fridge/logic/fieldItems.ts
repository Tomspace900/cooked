import type { Item, ViewRow } from "@/data/items";
import type { Product } from "@/data/products";
import { FRESHNESS } from "@/design/tokens";
import type { FieldItem } from "@/engine/physics/field";
import type { FieldNotice } from "@/engine/useField";
import type { Locale } from "@/i18n/translate";
import { productName, type TypedProduct } from "./matcher";
import { homeTraits } from "./places";
import type { Intent } from "./rows";
import { DAY_MS, expiresAfterStow, shelfDaysOf } from "./shelfLife";
import { openedText, shortDate, whyText } from "./whyText";

export { DAY_MS, expiresAfterStow, shelfDaysOf, shortDate };

/** Jours restants avant l'échéance (D-031, D-179), arrondis au jour entamé. */
export function daysLeftOf(item: Pick<Item, "expiresAt">, now: number): number {
  if (item.expiresAt === undefined) return FRESHNESS.noDateDays;
  return Math.max(0, Math.ceil((item.expiresAt - now) / DAY_MS));
}

/** Une bulle du champ pour une partie de ligne : sa clé est celle de la partie ; son tas vient du produit (D-069). */
export function toFieldItem(
  item: Item,
  now: number,
  catalog: readonly Product[],
): FieldItem {
  return {
    key: item.key,
    catalogKey: item.catalogKey,
    aisle: item.aisle,
    ...homeTraits(item, catalog),
    state: item.state,
    color: item.color,
    quantity: item.quantity,
    daysLeft: daysLeftOf(item, now),
    shelfDays: stowDaysOf(
      shelfDaysOf(item.aisle, productOf(item.catalogKey, catalog)),
    ),
    isReserve: item.isReserve,
  };
}

/** Jours restants d'une bulle rangée (le champ ne lit pas le catalogue) : sans date, loin de toute urgence. */
export function stowDaysOf(shelfDays: number): number {
  return shelfDays > 0 ? shelfDays : FRESHNESS.noDateDays;
}

/** Clé d'une bulle sans son suffixe de rachat (« -re12 ») : la bulle d'origine. */
export function baseKey(key: string): string {
  return key.replace(/-re\d+$/, "");
}

/** Ce que le champ sait d'une bulle pour la nommer : son produit et sa page. */
export type BubbleRef = Pick<FieldItem, "key" | "catalogKey" | "state">;

/** Le produit d'une bulle : sa clé du catalogue, sinon sa clé sans partie ni suffixe de rachat. */
export function productOfBubble(b: Pick<BubbleRef, "key" | "catalogKey">) {
  return b.catalogKey ?? baseKey(b.key).replace(/:(home|list)$/, "");
}

/** La partie de ligne qu'une bulle montre (D-164) : chez toi, ou sur la liste. */
export function partOf(b: Pick<BubbleRef, "state">): "home" | "list" {
  return b.state === "have" ? "home" : "list";
}

/** Une partie de ligne, d'après son produit et sa page. */
export type FindPart = (
  catalogKey: string,
  part: "home" | "list",
) => Item | undefined;

/** Ce que le bandeau et TalkBack savent dire d'une bulle. */
export type ItemNames = {
  short: (b: BubbleRef) => string;
  full: (b: BubbleRef) => string;
  why: (b: BubbleRef) => string;
};

function nameOf(
  b: BubbleRef,
  find: FindPart,
  locale: Locale,
  short: boolean,
  catalog: readonly Product[],
): string {
  const catalogKey = productOfBubble(b);
  const product = catalog.find((p) => p.key === catalogKey);
  if (product) return productName(product, locale, short);
  return (find(catalogKey, "home") ?? find(catalogKey, "list"))?.text ?? "";
}

/**
 * Noms dans la langue du téléphone : le produit connu, sinon le texte tapé (D-063). Le pourquoi est la phrase du
 * pourquoi structuré (D-167) ; une bulle ouverte dit son ouverture à la place (D-182).
 */
export function itemNames(
  find: FindPart,
  locale: Locale,
  catalog: readonly Product[],
  recipeTitle: (key: string) => string | undefined,
): ItemNames {
  return {
    short: (b) => nameOf(b, find, locale, true, catalog),
    full: (b) => nameOf(b, find, locale, false, catalog),
    why: (b) => {
      const item = find(productOfBubble(b), partOf(b));
      if (!item) return "";
      if (item.state === "have" && item.openedAt !== undefined)
        return openedText(item.openedAt, locale);
      return whyText(item.why, locale, recipeTitle);
    },
  };
}

/** Une écriture : une intention sur la ligne d'un produit (D-164). */
export type ItemWrite = { catalogKey: string; intent: Intent };

/** Ce que l'ombre remet si on la touche : la ligne telle qu'elle était avant le geste (D-168). */
export type Restore = {
  catalogKey: string;
  intent: Extract<Intent, { kind: "restore" }>;
};

/** Ce qu'il faut savoir pour traduire un geste en écritures. */
export type WriteContext = {
  now: number;
  /** La ligne d'un produit telle que le téléphone la connaît, avant le geste. */
  row: (catalogKey: string) => ViewRow | undefined;
  /** Les produits : leur conservation donne l'échéance d'une course rangée (D-089). */
  catalog: readonly Product[];
};

export type GestureWrites = {
  writes: ItemWrite[];
  /** Le geste laisse une ombre : de quoi annuler. */
  restore?: Restore;
};

function productOf(
  catalogKey: string | undefined,
  catalog: readonly Product[],
): Product | undefined {
  return catalogKey ? catalog.find((p) => p.key === catalogKey) : undefined;
}

/** L'ombre d'une ligne : ses parties d'avant, et la sortie à effacer s'il y en a une (D-168). */
export function restoreOf(
  catalogKey: string,
  row: ViewRow | undefined,
  endedAt?: number,
): Restore {
  return {
    catalogKey,
    intent: {
      kind: "restore",
      ...(row?.home ? { home: row.home } : {}),
      ...(row?.list ? { list: row.list } : {}),
      ...(endedAt === undefined ? {} : { endedAt }),
    },
  };
}

/**
 * Ajouté à la main chez toi (D-069) : la ligne quitte la liste s'il y était et arrive chez toi, avec l'échéance
 * d'un rangement (D-031).
 */
export function addedAtHome(
  typed: Pick<TypedProduct, "aisle" | "shelfLifeDays">,
  now: number,
): Intent {
  const expiresAt = expiresAfterStow(typed.aisle, now, {
    shelfLifeDays: typed.shelfLifeDays,
  });
  return {
    kind: "have",
    arrival: {
      why: { source: "added", at: now },
      ...(expiresAt === undefined ? {} : { expiresAt }),
    },
  };
}

/**
 * Les écritures d'un événement du champ (D-026 à D-029). Le champ a déjà appliqué le geste : `notice.bubble` est
 * la bulle après le geste, `ctx.row` la ligne telle que le téléphone la connaît, avant. Les écritures portent
 * l'heure `ctx.now`, qui repère aussi la sortie que l'ombre efface.
 */
export function writesFor(
  notice: FieldNotice,
  ctx: WriteContext,
  ghost: Restore | null,
): GestureWrites {
  if (notice.kind === "revived")
    return ghost
      ? { writes: [{ catalogKey: ghost.catalogKey, intent: ghost.intent }] }
      : { writes: [] };
  const b = notice.bubble;
  if (!b) return { writes: [] };
  const catalogKey = productOfBubble(b);
  const row = ctx.row(catalogKey);
  if (!row) return { writes: [] };
  const one = (intent: Intent, restore?: Restore): GestureWrites => ({
    writes: [{ catalogKey, intent }],
    ...(restore ? { restore } : {}),
  });
  const { now } = ctx;

  switch (notice.kind) {
    case "taken":
      return one({ kind: "take" });
    case "untaken":
      return one({ kind: "untake" });
    case "rebuy":
      return one({ kind: "list", why: { source: "rebuy", at: now } });
    case "finished": {
      // Une réserve ouverte se montrait comme un frais (D-183) : finie, elle repart quand même vers la liste (D-028).
      const reserve = productOf(catalogKey, ctx.catalog)?.isReserve === true;
      return one(
        {
          kind: "end",
          ending: "finished",
          ...(reserve && !row.list
            ? { relist: { source: "finished" as const, at: now } }
            : {}),
        },
        restoreOf(catalogKey, row, now),
      );
    }
    case "emptied":
      return one(
        {
          kind: "end",
          ending: "finished",
          relist: { source: "finished", at: now },
        },
        restoreOf(catalogKey, row, now),
      );
    case "removed":
      return one({ kind: "unlist" }, restoreOf(catalogKey, row));
    case "bought": {
      const expiresAt = expiresAfterStow(
        b.aisle,
        now,
        productOf(catalogKey, ctx.catalog),
      );
      return one(
        {
          kind: "stow",
          arrival: {
            why: { source: "shopping", at: now },
            ...(expiresAt === undefined ? {} : { expiresAt }),
          },
        },
        restoreOf(catalogKey, row),
      );
    }
  }
  return { writes: [] };
}
