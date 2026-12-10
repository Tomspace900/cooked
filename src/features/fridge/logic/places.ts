import type { Item } from "@/data/items";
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
  item: { catalogKey?: string; aisle: AisleId; openedAt?: number },
  catalog: readonly Product[],
): HomeTraits {
  const product = item.catalogKey
    ? catalog.find((p) => p.key === item.catalogKey)
    : undefined;
  // Ouvert, un produit peut changer d'endroit : le lait du placard passe au frigo (D-179).
  const opened = item.openedAt !== undefined ? product?.openedPlace : undefined;
  return {
    place: opened ?? product?.place ?? DEFAULT_PLACE[item.aisle],
    staple: product?.staple ?? false,
  };
}

/**
 * Les items dont l'endroit a changé entre deux catalogues : l'agent, ou un dépôt sur un autre tas, a corrigé leur
 * produit. Le champ est construit une fois : sans cela, la bulle restait dans son ancien tas jusqu'à la réouverture
 * de l'écran (Thomas, 2026-12-01 : « il me dit oui, mais il le déplace pas »).
 */
export function movedItems(
  items: readonly Item[],
  before: readonly Product[],
  after: readonly Product[],
): Item[] {
  return items.filter(
    (item) =>
      item.state === "have" &&
      homeTraits(item, before).place !== homeTraits(item, after).place,
  );
}
