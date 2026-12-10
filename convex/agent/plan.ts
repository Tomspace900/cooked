import {
  applyIntent,
  expiryOf,
  type Home,
  type Intent,
  type Row,
  type Why,
} from "../../src/features/fridge/logic/rows";
import {
  DAY_MS,
  expiresAfterStow,
} from "../../src/features/fridge/logic/shelfLife";
import type { Doc } from "../_generated/dataModel";
import type { AgentAction } from "./schemas";

/**
 * Ce que les actions de l'agent écrivent (D-081, D-083) : fonctions pures, testées en Jest, que les outils
 * (`convex/agent/tools.ts`) appliquent dans une mutation. Les suppressions ne s'écrivent pas ici : elles attendent
 * la goutte de confirmation (`pendingOf`).
 */

export type PlanProduct = Pick<
  Doc<"products">,
  | "key"
  | "aisle"
  | "color"
  | "isReserve"
  | "shelfLifeDays"
  | "openedShelfLifeDays"
  | "name"
>;
export type Locale = "fr" | "en";

/** Une écriture d'item (D-164) : un produit et une intention, appliquée par `writeRow` à l'heure de la phrase. */
export type ItemWrite = { catalogKey: string; intent: Intent };

/** Ce qu'une action a fait, pour le bandeau et la matière (étape 3). */
export type Effect =
  | { kind: "finished"; product: string; emptied: boolean }
  | { kind: "listed"; product: string; already: boolean }
  | { kind: "home"; product: string; fromList: boolean }
  | { kind: "unlisted"; product: string }
  | { kind: "shoppingDone"; count: number }
  | { kind: "dated"; product: string; expiresAt: number | null }
  /** Ouvert (D-179) : la date qui en découle, s'il y en a une. */
  | { kind: "opened"; product: string; expiresAt: number | null }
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
  rows: readonly Row[];
  products: readonly PlanProduct[];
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
  const told: Why = { source: "told", at: ctx.now };
  const productOf = (key: string) => ctx.products.find((p) => p.key === key);
  const rowOf = (key: string) => ctx.rows.find((r) => r.catalogKey === key);
  const notFound = (product: string) => ({
    writes: [],
    effect: { kind: "notFound" as const, product },
  });

  switch (action.type) {
    case "finished": {
      if (!rowOf(action.product)?.home) return notFound(action.product);
      // Une réserve finie repart vide vers la liste, sauf si elle y est déjà (D-028).
      const emptied =
        productOf(action.product)?.isReserve === true &&
        !rowOf(action.product)?.list;
      return {
        writes: [
          {
            catalogKey: action.product,
            intent: {
              kind: "end",
              ending: "finished",
              ...(productOf(action.product)?.isReserve
                ? { relist: { source: "finished", at: ctx.now } }
                : {}),
            },
          },
        ],
        effect: { kind: "finished", product: action.product, emptied },
      };
    }
    case "toBuy": {
      if (rowOf(action.product)?.list)
        return {
          writes: [],
          effect: { kind: "listed", product: action.product, already: true },
        };
      if (!productOf(action.product)) return notFound(action.product);
      return {
        writes: [
          { catalogKey: action.product, intent: { kind: "list", why: told } },
        ],
        effect: { kind: "listed", product: action.product, already: false },
      };
    }
    case "have": {
      const product = productOf(action.product);
      if (!product) return notFound(action.product);
      const expiresAt = expiresAfterStow(product.aisle, ctx.now, product);
      return {
        writes: [
          {
            catalogKey: product.key,
            intent: {
              kind: "have",
              arrival: {
                why: told,
                ...(expiresAt === undefined ? {} : { expiresAt }),
              },
            },
          },
        ],
        // Déjà sur la liste : il passe chez toi et la quitte, comme acheté (D-069).
        effect: {
          kind: "home",
          product: action.product,
          fromList: rowOf(action.product)?.list !== undefined,
        },
      };
    }
    case "removeFromList":
      if (!rowOf(action.product)?.list) return notFound(action.product);
      return {
        writes: [{ catalogKey: action.product, intent: { kind: "unlist" } }],
        effect: { kind: "unlisted", product: action.product },
      };
    case "shoppingDone": {
      // Le panier : tout ce qui est coché au magasin passe chez toi, daté comme au rangement (D-027, D-031).
      const basket = ctx.rows.filter((row) => row.list?.state === "taken");
      return {
        writes: basket.map((row) => {
          const product = productOf(row.catalogKey);
          const expiresAt = product
            ? expiresAfterStow(product.aisle, ctx.now, product)
            : undefined;
          return {
            catalogKey: row.catalogKey,
            intent: {
              kind: "stow" as const,
              arrival: {
                why: { source: "shopping" as const, at: ctx.now },
                ...(expiresAt === undefined ? {} : { expiresAt }),
              },
            },
          };
        }),
        effect: { kind: "shoppingDone", count: basket.length },
      };
    }
    case "setExpiry": {
      if (action.expiresOn === null) return { writes: [], effect: null };
      const expiresAt = dayAt(action.expiresOn);
      if (!rowOf(action.product)?.home || expiresAt === null)
        return notFound(action.product);
      return {
        writes: [
          {
            catalogKey: action.product,
            intent: { kind: "setExpiry", expiresAt, told: true },
          },
        ],
        effect: { kind: "dated", product: action.product, expiresAt },
      };
    }
    case "opened": {
      // Ouvert (D-179) : l'app calcule l'échéance depuis l'ouverture, « depuis hier » compris.
      const home = rowOf(action.product)?.home;
      const openedAt =
        action.openedOn === null ? ctx.now : dayAt(action.openedOn);
      if (!home || openedAt === null || home.portions !== undefined)
        return notFound(action.product);
      return {
        writes: [
          {
            catalogKey: action.product,
            intent: { kind: "open", openedAt: Math.min(openedAt, ctx.now) },
          },
        ],
        effect: {
          kind: "opened",
          product: action.product,
          expiresAt:
            expiryOf(
              { ...home, openedAt: Math.min(openedAt, ctx.now) },
              productOf(action.product),
            ) ?? null,
        },
      };
    }
    default:
      return { writes: [], effect: null };
  }
}

/**
 * L'échéance d'une bulle chez toi quand la conservation de son produit change (un endroit corrigé, une durée dite,
 * D-097) : recalculée depuis son rangement, retrouvé à partir de l'ancienne échéance. Une date dite garde la priorité ;
 * `null` : rien ne change.
 */
export function reexpire(
  home: Pick<Home, "expiresAt" | "expiryTold">,
  oldDays: number,
  newDays: number,
): number | undefined | null {
  if (home.expiryTold || oldDays === newDays) return null;
  if (home.expiresAt === undefined || oldDays <= 0) return null;
  const stowedAt = home.expiresAt - oldDays * DAY_MS;
  return newDays > 0 ? stowedAt + newDays * DAY_MS : undefined;
}

/** L'état des lignes après des écritures : l'action suivante d'une phrase le voit. */
export function applyWrites(
  rows: readonly Row[],
  writes: readonly ItemWrite[],
  now: number,
  products: readonly PlanProduct[] = [],
): Row[] {
  return writes.reduce(
    (current: Row[], write: ItemWrite): Row[] => {
      const row = current.find((r) => r.catalogKey === write.catalogKey);
      const applied = applyIntent(write.catalogKey, row, write.intent, now, {
        product: products.find((p) => p.key === write.catalogKey),
      }).row;
      const others = current.filter((r) => r.catalogKey !== write.catalogKey);
      return applied ? [...others, applied] : others;
    },
    [...rows],
  );
}

export type Table = "items" | "itemHistory" | "cooks" | "products" | "recipes";
/** Une ligne du journal `agentActions` : le document tel qu'il était avant la phrase (`null` : il n'existait pas). */
export type Change = { table: Table; key: string; before: unknown };

/**
 * Ce que la goutte de retour fait d'un document (D-082) : retirer ce que la phrase a créé, remettre ce qu'elle a
 * changé, recréer ce qu'elle a supprimé (une ligne sortie, une trace retirée : elles sont dans `before`).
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
  const before = change.before as Record<string, unknown>;
  // Une ligne et une trace n'ont pas de `updatedAt` au niveau du document (D-164, D-168).
  const doc =
    change.table === "products" || change.table === "recipes"
      ? { ...before, updatedAt: now }
      : before;
  return { op: exists ? "replace" : "insert", doc };
}

export { DAY_MS };
