import type { Product } from "@/data/products";
import type { AisleId, PlaceId } from "@/design/tokens";

/**
 * L'endroit par défaut selon le rayon (D-069), quand le produit ne le dit pas : produit d'avant D-069 encore en
 * cache, mot tapé hors ligne qui n'est pas encore un produit. Même table que `DEFAULT_PLACE` dans convex/products.ts
 * (l'app ne lit pas Convex hors de src/data).
 */
export const DEFAULT_PLACE: Record<AisleId, PlaceId> = {
  produce: "fridge",
  dairy: "fridge",
  meat: "fridge",
  grocery: "cupboard",
  household: "household",
};

/** Ce qu'une bulle tient de son produit : son endroit chez toi et, pour un placard, sa petite taille (D-069). */
export type HomeTraits = { place: PlaceId; staple: boolean };

export function homeTraits(
  item: { catalogKey?: string; aisle: AisleId },
  catalog: readonly Product[],
): HomeTraits {
  const product = item.catalogKey
    ? catalog.find((p) => p.key === item.catalogKey)
    : undefined;
  return {
    place: product?.place ?? DEFAULT_PLACE[item.aisle],
    staple: product?.staple ?? false,
  };
}
