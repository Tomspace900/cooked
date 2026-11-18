import type { Item, ItemPatch, NewItem } from "@/data/items";
import type { Product } from "@/data/products";
import { type AisleId, FRESHNESS, SHELF_LIFE_DAYS } from "@/design/tokens";
import type { FieldItem } from "@/engine/physics/field";
import type { FieldNotice } from "@/engine/useField";
import { type Locale, translate } from "@/i18n/translate";
import { productName, type TypedProduct } from "./matcher";
import { homeTraits } from "./places";

export const DAY_MS = 24 * 60 * 60 * 1000;
const PAD = 2;

/** Date courte des phrases « coché au magasin le 31/10 » : jour/mois, dans les deux langues (comme la démo). */
export function shortDate(at: number): string {
  const d = new Date(at);
  const day = String(d.getDate()).padStart(PAD, "0");
  const month = String(d.getMonth() + 1).padStart(PAD, "0");
  return `${day}/${month}`;
}

/** Jours restants avant l'échéance estimée (D-031), arrondis au jour entamé. */
export function daysLeftOf(item: Pick<Item, "expiresAt">, now: number): number {
  if (item.expiresAt === undefined) return FRESHNESS.noDateDays;
  return Math.max(0, Math.ceil((item.expiresAt - now) / DAY_MS));
}

/** Une bulle du champ pour un item : sa clé est le `clientId` ; son endroit chez toi vient du produit (D-069). */
export function toFieldItem(
  item: Item,
  now: number,
  catalog: readonly Product[],
): FieldItem {
  return {
    key: item.clientId,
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

/** Ce que le bandeau et TalkBack savent dire d'une bulle, d'après sa clé. */
export type ItemNames = {
  short: (key: string) => string;
  full: (key: string) => string;
  why: (key: string) => string;
};

function nameOf(
  item: Item | undefined,
  locale: Locale,
  short: boolean,
  catalog: readonly Product[],
): string {
  if (!item) return "";
  const product = item.catalogKey
    ? catalog.find((p) => p.key === item.catalogKey)
    : undefined;
  return product ? productName(product, locale, short) : (item.text ?? "");
}

/** Noms dans la langue du téléphone : le produit connu, sinon le texte tapé (D-063). */
export function itemNames(
  find: (key: string) => Item | undefined,
  locale: Locale,
  catalog: readonly Product[],
): ItemNames {
  const itemOf = (key: string) => find(key) ?? find(baseKey(key));
  return {
    short: (key) => nameOf(itemOf(key), locale, true, catalog),
    full: (key) => nameOf(itemOf(key), locale, false, catalog),
    why: (key) => itemOf(key)?.why ?? "",
  };
}

/** Une écriture vers Convex. */
export type Write =
  | { kind: "create"; item: NewItem }
  | { kind: "update"; clientId: string; patch: ItemPatch };

/** Ce qu'il faut savoir pour traduire un geste en écritures. */
export type WriteContext = {
  locale: Locale;
  now: number;
  /** Item d'une bulle (sa clé, ou l'item créé pour un rachat). */
  find: (key: string) => Item | undefined;
  newId: () => string;
  /** Les produits : leur conservation donne l'échéance d'une course rangée (D-089). */
  catalog: readonly Product[];
};

/** Ce que l'ombre remet si on la touche : l'item tel qu'il était avant le geste. */
export type Restore = { clientId: string; patch: ItemPatch };

export type GestureWrites = {
  writes: Write[];
  /** Rachat : la bulle créée par le champ (sa clé) et l'item qui lui correspond. */
  alias?: { key: string; clientId: string };
  /** Le geste laisse une ombre : de quoi annuler. */
  restore?: Restore;
};

function restoreOf(item: Item): Restore {
  return {
    clientId: item.clientId,
    patch: {
      state: item.state,
      aisle: item.aisle,
      quantity: item.quantity,
      expiresAt: item.expiresAt ?? null,
      why: item.why,
      source: item.source,
      removedAt: null,
    },
  };
}

/**
 * Jours de conservation d'un produit rangé : les siens s'il en a (`shelfLifeDays`, complété par l'agent, D-089),
 * sinon ceux de son rayon (D-031). 0 : pas de date (le non-alimentaire).
 */
export function shelfDaysOf(
  aisle: AisleId,
  product: Pick<Product, "shelfLifeDays"> | undefined,
): number {
  return product?.shelfLifeDays ?? SHELF_LIFE_DAYS[aisle];
}

/** Échéance d'un produit rangé maintenant (D-031, D-089) ; aucune sans durée de conservation. */
export function expiresAfterStow(
  aisle: AisleId,
  now: number,
  product?: Pick<Product, "shelfLifeDays">,
): number | undefined {
  const days = shelfDaysOf(aisle, product);
  return days > 0 ? now + days * DAY_MS : undefined;
}

function productOf(
  catalogKey: string | undefined,
  catalog: readonly Product[],
): Product | undefined {
  return catalogKey ? catalog.find((p) => p.key === catalogKey) : undefined;
}

/**
 * L'agent, chez toi (D-069) : « je l'ai ». Un produit déjà sur la liste (`listed`) passe chez toi et quitte la
 * liste, comme acheté ; sinon un item naît chez toi. Tu me l'as dit le JJ/MM, échéance comme au rangement (D-031).
 */
export function toldAtHome(
  typed: TypedProduct,
  listed: Item | undefined,
  ctx: Pick<WriteContext, "locale" | "now" | "newId">,
): Write {
  const why = translate(ctx.locale, "why.toldOn", {
    date: shortDate(ctx.now),
  });
  if (listed)
    return {
      kind: "update",
      clientId: listed.clientId,
      patch: {
        state: "have",
        quantity: 1,
        expiresAt:
          expiresAfterStow(listed.aisle, ctx.now, {
            shelfLifeDays: typed.shelfLifeDays,
          }) ?? null,
        why,
        source: "told",
      },
    };
  return {
    kind: "create",
    item: {
      clientId: ctx.newId(),
      catalogKey: typed.catalogKey,
      text: typed.text,
      aisle: typed.aisle,
      state: "have",
      color: typed.color,
      quantity: 1,
      isReserve: typed.isReserve,
      expiresAt: expiresAfterStow(typed.aisle, ctx.now, {
        shelfLifeDays: typed.shelfLifeDays,
      }),
      why,
      source: "told",
    },
  };
}

/**
 * Les écritures d'un événement du champ (D-026 à D-029). Le champ a déjà appliqué le geste : `notice.bubble`
 * est la bulle après le geste, `ctx.find` donne l'item tel que Convex le connaît, avant.
 */
export function writesFor(
  notice: FieldNotice,
  ctx: WriteContext,
  ghost: Restore | null,
): GestureWrites {
  const b = notice.bubble;
  if (notice.kind === "revived")
    return ghost
      ? {
          writes: [
            { kind: "update", clientId: ghost.clientId, patch: ghost.patch },
          ],
        }
      : { writes: [] };
  if (!b) return { writes: [] };
  const item = ctx.find(b.key);
  if (!item) return { writes: [] };
  const update = (patch: ItemPatch): Write => ({
    kind: "update",
    clientId: item.clientId,
    patch,
  });
  const date = shortDate(ctx.now);

  switch (notice.kind) {
    case "taken":
    case "untaken":
      return { writes: [update({ state: b.state })] };
    case "recat":
      return { writes: [update({ aisle: notice.aisle ?? b.aisle })] };
    case "rebuy": {
      if (!notice.spawnedKey) return { writes: [] };
      const clientId = ctx.newId();
      return {
        writes: [
          {
            kind: "create",
            item: {
              clientId,
              catalogKey: item.catalogKey,
              text: item.text,
              aisle: item.aisle,
              state: "buy",
              color: item.color,
              quantity: 0,
              isReserve: item.isReserve,
              why: translate(ctx.locale, "why.rebuy"),
              source: "told",
            },
          },
        ],
        alias: { key: notice.spawnedKey, clientId },
      };
    }
    case "finished":
    case "removed":
      return {
        writes: [update({ removedAt: ctx.now })],
        restore: restoreOf(item),
      };
    case "emptied":
      return {
        writes: [
          update({
            state: "buy",
            quantity: 0,
            expiresAt: null,
            why: translate(ctx.locale, "why.finishedOn", { date }),
            source: "told",
          }),
        ],
        restore: restoreOf(item),
      };
    case "bought":
      return {
        writes: [
          b.state === "have"
            ? update({
                state: "have",
                quantity: 1,
                expiresAt:
                  expiresAfterStow(
                    item.aisle,
                    ctx.now,
                    productOf(item.catalogKey, ctx.catalog),
                  ) ?? null,
                why: translate(ctx.locale, "why.shopping", { date }),
                source: "shopping",
              })
            : update({ removedAt: ctx.now }),
        ],
        restore: restoreOf(item),
      };
  }
  return { writes: [] };
}
