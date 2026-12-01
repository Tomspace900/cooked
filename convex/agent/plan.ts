import {
  DAY_MS,
  expiresAfterStow,
} from "../../src/features/fridge/logic/shelfLife";
import { translate } from "../../src/i18n/translate";
import type { Doc } from "../_generated/dataModel";
import type { AgentAction } from "./schemas";

/**
 * Ce que les actions de l'agent écrivent (D-081, D-083) : fonctions pures, testées en Jest, que les outils
 * (`convex/agent/tools.ts`) appliquent dans une mutation. Les suppressions ne s'écrivent pas ici : elles attendent
 * la goutte de confirmation (`pendingOf`).
 */

export type PlanItem = Omit<Doc<"items">, "_id" | "_creationTime" | "userId">;
export type PlanProduct = Pick<
  Doc<"products">,
  "key" | "aisle" | "color" | "isReserve" | "shelfLifeDays" | "name"
>;
export type Locale = "fr" | "en";

/** Une écriture d'item : une création, ou ce qui change d'un item existant (`null` efface le champ). */
export type ItemWrite =
  | { kind: "create"; item: Omit<PlanItem, "updatedAt" | "removedAt"> }
  | {
      kind: "patch";
      clientId: string;
      patch: Partial<
        Omit<PlanItem, "clientId" | "expiresAt" | "removedAt" | "updatedAt">
      > & { expiresAt?: number | null; removedAt?: number | null };
    };

/** Ce qu'une action a fait, pour le bandeau et la matière (étape 3). */
export type Effect =
  | { kind: "finished"; product: string; emptied: boolean }
  | { kind: "listed"; product: string; already: boolean }
  | { kind: "home"; product: string; fromList: boolean }
  | { kind: "unlisted"; product: string }
  | { kind: "shoppingDone"; count: number }
  | { kind: "dated"; product: string; expiresAt: number | null }
  /** Un plat fait maison, rangé au frigo avec ses parts (D-161) : le nom vient avec, le catalogue ne l'a pas encore. */
  | {
      kind: "leftover";
      product: string;
      short: { fr: string; en: string };
      portions: number;
    }
  | { kind: "notFound"; product: string }
  /** Deux recettes liées comme variantes, ou détachées (D-105) : leurs clés. */
  | { kind: "linked" | "unlinked"; recipe: string; variant: string }
  /** Un produit corrigé : son endroit chez toi, sa conservation (D-083). */
  | {
      kind: "product";
      product: string;
      place: string | null;
      shelfLifeDays: number | null;
      /** Renommé : son nouveau nom, dans les deux langues. */
      name: { fr: string; en: string } | null;
    };

export type PlanContext = {
  now: number;
  locale: Locale;
  items: readonly PlanItem[];
  products: readonly PlanProduct[];
  newId: () => string;
};

/** « 18/11 », comme les phrases de l'app (D-033), à l'heure de Paris : Convex tourne en UTC. */
export function shortDate(at: number): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(at));
}

/** Les suppressions attendent leur geste (D-081) ; les réponses et les recettes ne passent pas par ici. */
export function isDeletion(action: AgentAction): boolean {
  return action.type === "deleteProduct" || action.type === "deleteRecipe";
}

/** Les suppressions d'une phrase, dans l'ordre : elles se confirment l'une après l'autre (D-081). */
export function pendingOf(actions: readonly AgentAction[]): AgentAction[] {
  return actions.filter(isDeletion);
}

const live = (item: PlanItem) => item.removedAt === undefined;
const ofProduct = (key: string) => (item: PlanItem) =>
  live(item) && item.catalogKey === key;
const listed = (item: PlanItem) =>
  item.state === "buy" || item.state === "taken";

/** L'item chez toi à finir d'abord : celui dont la date est la plus proche (sans date : en dernier). */
function firstAtHome(items: readonly PlanItem[], key: string) {
  return items
    .filter(ofProduct(key))
    .filter((item) => item.state === "have")
    .sort(
      (a, b) =>
        (a.expiresAt ?? Number.POSITIVE_INFINITY) -
        (b.expiresAt ?? Number.POSITIVE_INFINITY),
    )[0];
}

/** « 2026-11-20 » → midi UTC ce jour-là : la date se lit au jour près, à Paris comme ailleurs en Europe. */
export function dayAt(iso: string): number | null {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

/**
 * Les écritures d'items d'une action, sur l'état courant. Les actions d'une phrase s'enchaînent : la suivante voit
 * les écritures de la précédente (`applyWrites`).
 */
export function itemWritesFor(
  action: AgentAction,
  ctx: PlanContext,
): { writes: ItemWrite[]; effect: Effect | null } {
  const told = translate(ctx.locale, "why.toldOn", {
    date: shortDate(ctx.now),
  });
  const productOf = (key: string) => ctx.products.find((p) => p.key === key);

  switch (action.type) {
    case "finished": {
      const item = firstAtHome(ctx.items, action.product);
      if (!item)
        return {
          writes: [],
          effect: { kind: "notFound", product: action.product },
        };
      // Une réserve finie repart vide vers la liste, sauf si elle y est déjà (D-028).
      const already = ctx.items.some(
        (other) => ofProduct(action.product)(other) && listed(other),
      );
      if (item.isReserve && !already)
        return {
          writes: [
            {
              kind: "patch",
              clientId: item.clientId,
              patch: {
                state: "buy",
                quantity: 0,
                expiresAt: null,
                why: translate(ctx.locale, "why.finishedOn", {
                  date: shortDate(ctx.now),
                }),
                source: "told",
              },
            },
          ],
          effect: { kind: "finished", product: action.product, emptied: true },
        };
      return {
        writes: [
          {
            kind: "patch",
            clientId: item.clientId,
            patch: { removedAt: ctx.now },
          },
        ],
        effect: { kind: "finished", product: action.product, emptied: false },
      };
    }
    case "toBuy": {
      if (
        ctx.items.some(
          (item) => ofProduct(action.product)(item) && listed(item),
        )
      )
        return {
          writes: [],
          effect: { kind: "listed", product: action.product, already: true },
        };
      const product = productOf(action.product);
      if (!product)
        return {
          writes: [],
          effect: { kind: "notFound", product: action.product },
        };
      return {
        writes: [
          {
            kind: "create",
            item: {
              clientId: ctx.newId(),
              catalogKey: product.key,
              aisle: product.aisle,
              state: "buy",
              color: product.color,
              quantity: 0,
              isReserve: product.isReserve ?? false,
              why: told,
              source: "told",
            },
          },
        ],
        effect: { kind: "listed", product: action.product, already: false },
      };
    }
    case "have": {
      const product = productOf(action.product);
      if (!product)
        return {
          writes: [],
          effect: { kind: "notFound", product: action.product },
        };
      const expiresAt = expiresAfterStow(product.aisle, ctx.now, product);
      const onList = ctx.items.find(
        (item) => ofProduct(action.product)(item) && listed(item),
      );
      // Déjà sur la liste : il passe chez toi et la quitte, comme acheté (D-069).
      if (onList)
        return {
          writes: [
            {
              kind: "patch",
              clientId: onList.clientId,
              patch: {
                state: "have",
                quantity: 1,
                expiresAt: expiresAt ?? null,
                why: told,
                source: "told",
              },
            },
          ],
          effect: { kind: "home", product: action.product, fromList: true },
        };
      return {
        writes: [
          {
            kind: "create",
            item: {
              clientId: ctx.newId(),
              catalogKey: product.key,
              aisle: product.aisle,
              state: "have",
              color: product.color,
              quantity: 1,
              isReserve: product.isReserve ?? false,
              expiresAt,
              why: told,
              source: "told",
            },
          },
        ],
        effect: { kind: "home", product: action.product, fromList: false },
      };
    }
    case "removeFromList": {
      const onList = ctx.items.filter(
        (item) => ofProduct(action.product)(item) && listed(item),
      );
      if (!onList.length)
        return {
          writes: [],
          effect: { kind: "notFound", product: action.product },
        };
      return {
        writes: onList.map((item) => ({
          kind: "patch" as const,
          clientId: item.clientId,
          patch: { removedAt: ctx.now },
        })),
        effect: { kind: "unlisted", product: action.product },
      };
    }
    case "shoppingDone": {
      // Le panier : tout ce qui est coché au magasin passe chez toi, daté comme au rangement (D-027, D-031).
      const basket = ctx.items.filter(
        (item) => live(item) && item.state === "taken",
      );
      return {
        writes: basket.map((item) => ({
          kind: "patch" as const,
          clientId: item.clientId,
          patch: {
            state: "have" as const,
            quantity: 1,
            expiresAt:
              expiresAfterStow(
                item.aisle,
                ctx.now,
                item.catalogKey ? productOf(item.catalogKey) : undefined,
              ) ?? null,
            why: translate(ctx.locale, "why.shopping", {
              date: shortDate(ctx.now),
            }),
            source: "shopping" as const,
          },
        })),
        effect: { kind: "shoppingDone", count: basket.length },
      };
    }
    case "setExpiry": {
      if (action.expiresOn === null) return { writes: [], effect: null };
      const item = firstAtHome(ctx.items, action.product);
      const expiresAt = dayAt(action.expiresOn);
      if (!item || expiresAt === null)
        return {
          writes: [],
          effect: { kind: "notFound", product: action.product },
        };
      return {
        writes: [
          {
            kind: "patch",
            clientId: item.clientId,
            patch: { expiresAt, expiryTold: true, why: told, source: "told" },
          },
        ],
        effect: { kind: "dated", product: action.product, expiresAt },
      };
    }
    default:
      return { writes: [], effect: null };
  }
}

/**
 * L'échéance d'un item quand la conservation de son produit change (un endroit corrigé, une durée dite, D-097) :
 * recalculée depuis son rangement, retrouvé à partir de l'ancienne échéance. Une date dite garde la priorité ;
 * `null` : rien ne change.
 */
export function reexpire(
  item: Pick<PlanItem, "expiresAt" | "expiryTold" | "state">,
  oldDays: number,
  newDays: number,
): number | undefined | null {
  if (item.state !== "have" || item.expiryTold || oldDays === newDays)
    return null;
  if (item.expiresAt === undefined || oldDays <= 0) return null;
  const stowedAt = item.expiresAt - oldDays * DAY_MS;
  return newDays > 0 ? stowedAt + newDays * DAY_MS : undefined;
}

/** L'état des items après des écritures : l'action suivante d'une phrase le voit. */
export function applyWrites(
  items: readonly PlanItem[],
  writes: readonly ItemWrite[],
  now: number,
): PlanItem[] {
  const created = writes.flatMap((w) =>
    w.kind === "create" ? [{ ...w.item, updatedAt: now }] : [],
  );
  return [
    ...items.map((item) =>
      writes.reduce((current, w) => {
        if (w.kind !== "patch" || w.clientId !== current.clientId)
          return current;
        const { expiresAt, removedAt, ...rest } = w.patch;
        return {
          ...current,
          ...rest,
          ...(expiresAt === undefined
            ? {}
            : { expiresAt: expiresAt ?? undefined }),
          ...(removedAt === undefined
            ? {}
            : { removedAt: removedAt ?? undefined }),
          updatedAt: now,
        };
      }, item),
    ),
    ...created,
  ];
}

export type Table = "items" | "products" | "recipes";
/** Une ligne du journal `agentActions` : le document tel qu'il était avant la phrase (`null` : il n'existait pas). */
export type Change = { table: Table; key: string; before: unknown };

/**
 * Ce que la goutte de retour fait d'un document (D-082) : retirer ce que la phrase a créé, remettre ce qu'elle a
 * changé, recréer ce qu'elle a supprimé (un item purgé revient avec son `clientId`, il est dans `before`).
 */
export function undoStep(
  change: Change,
  exists: boolean,
  now: number,
):
  | { op: "delete" }
  | { op: "replace" | "insert"; doc: Record<string, unknown> }
  | { op: "none" } {
  if (change.before === null) return exists ? { op: "delete" } : { op: "none" };
  const doc = { ...(change.before as Record<string, unknown>), updatedAt: now };
  return { op: exists ? "replace" : "insert", doc };
}

export { DAY_MS };
