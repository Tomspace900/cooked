import type { Product } from "@/data/products";
import {
  isAlreadyListed,
  type ListedItem,
  matchProducts,
  resolveTyped,
  type TypedProduct,
} from "./matcher";

const MAX_DROPS = 3;

/** Une goutte de suggestion au-dessus de l'agent ; `listed` : déjà sur la liste (« ✓ »). */
export type AgentDrop = { product: Product; listed: boolean };

/**
 * Les gouttes de l'agent (handoff/docs/04) : ce qui correspond à la saisie, trois au plus. Rien tant que rien
 * n'est tapé : on ouvre l'agent pour écrire (Thomas, 2026-11-18).
 */
export function agentDrops(
  query: string,
  items: readonly ListedItem[],
  catalog: readonly Product[],
): AgentDrop[] {
  if (!query.trim()) return [];
  // Un reste (D-136) ne se rachète pas : il n'est pas proposé à la saisie.
  return matchProducts(query, catalog)
    .filter((product) => !product.leftover)
    .slice(0, MAX_DROPS)
    .map((product) => ({
      product,
      listed: isAlreadyListed(items, { catalogKey: product.key }),
    }));
}

/** Ce que devient une entrée à l'agent : ajoutée, mot inconnu rangé en épicerie, ou déjà sur la liste. */
export type AgentEntry =
  | { kind: "added" | "unknown"; typed: TypedProduct }
  | { kind: "duplicate"; typed: TypedProduct };

export function agentEntry(
  query: string,
  items: readonly ListedItem[],
  catalog: readonly Product[],
): AgentEntry | null {
  const typed = resolveTyped(query, catalog);
  if (!typed) return null;
  if (isAlreadyListed(items, typed)) return { kind: "duplicate", typed };
  return { kind: typed.catalogKey ? "added" : "unknown", typed };
}

/** Une goutte touchée : le produit du catalogue, tel quel. */
export function productEntry(
  product: Product,
  items: readonly ListedItem[],
): AgentEntry {
  const typed: TypedProduct = {
    catalogKey: product.key,
    aisle: product.aisle,
    color: product.color,
    isReserve: product.isReserve ?? false,
    shelfLifeDays: product.shelfLifeDays,
  };
  return isAlreadyListed(items, typed)
    ? { kind: "duplicate", typed }
    : { kind: "added", typed };
}
