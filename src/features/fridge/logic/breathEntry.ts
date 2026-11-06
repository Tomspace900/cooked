import { CATALOG, type CatalogProduct } from "../data/catalog";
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

/** Une goutte de suggestion au-dessus du souffle ; `listed` : déjà sur la liste (« ✓ »). */
export type BreathDrop = { product: CatalogProduct; listed: boolean };

/**
 * Les gouttes du souffle (handoff/docs/04) : ce qui correspond à la saisie, ou quelques courants s'il n'y a rien
 * de tapé (sans ceux déjà sur la liste). Trois au plus.
 */
export function breathDrops(
  query: string,
  items: readonly ListedItem[],
): BreathDrop[] {
  const typed = query.trim().length > 0;
  const products = typed
    ? matchProducts(query)
    : QUICK_KEYS.map((key) => CATALOG.find((p) => p.key === key)!).filter(
        (p) => !isAlreadyListed(items, { catalogKey: p.key }),
      );
  return products.slice(0, MAX_DROPS).map((product) => ({
    product,
    listed: isAlreadyListed(items, { catalogKey: product.key }),
  }));
}

/** Ce que devient une entrée au souffle : ajoutée, mot inconnu rangé en épicerie, ou déjà sur la liste. */
export type BreathEntry =
  | { kind: "added" | "unknown"; typed: TypedProduct }
  | { kind: "duplicate"; typed: TypedProduct };

export function breathEntry(
  query: string,
  items: readonly ListedItem[],
): BreathEntry | null {
  const typed = resolveTyped(query);
  if (!typed) return null;
  if (isAlreadyListed(items, typed)) return { kind: "duplicate", typed };
  return { kind: typed.catalogKey ? "added" : "unknown", typed };
}

/** Une goutte touchée : le produit du catalogue, tel quel. */
export function productEntry(
  product: CatalogProduct,
  items: readonly ListedItem[],
): BreathEntry {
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
