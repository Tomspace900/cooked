import type { Product } from "@/data/products";
import {
  isAlreadyListed,
  type ListedItem,
  matchProducts,
  resolveTyped,
  type TypedProduct,
} from "./matcher";

/** Les gouttes proposées quand rien n'est tapé (maquette CopiloteFrigo, `QUICK`). */
const QUICK_KEYS = ["toiletPaper", "eggs", "milk", "dishSoap", "butter"];
const MAX_DROPS = 3;

/** Une goutte de suggestion au-dessus de l'agent ; `listed` : déjà sur la liste (« ✓ »). */
export type AgentDrop = { product: Product; listed: boolean };

/**
 * Les gouttes de l'agent (handoff/docs/04) : ce qui correspond à la saisie, ou quelques courants s'il n'y a rien
 * de tapé (sans ceux déjà sur la liste). Trois au plus.
 */
export function agentDrops(
  query: string,
  items: readonly ListedItem[],
  catalog: readonly Product[],
): AgentDrop[] {
  const typed = query.trim().length > 0;
  const products = typed
    ? matchProducts(query, catalog)
    : QUICK_KEYS.flatMap((key) => catalog.filter((p) => p.key === key)).filter(
        (p) => !isAlreadyListed(items, { catalogKey: p.key }),
      );
  return products.slice(0, MAX_DROPS).map((product) => ({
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
  };
  return isAlreadyListed(items, typed)
    ? { kind: "duplicate", typed }
    : { kind: "added", typed };
}
