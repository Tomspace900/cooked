import type { Product } from "@/data/products";
import { SEED_PRODUCTS } from "../../../../convex/seed/catalog";

/** Le catalogue de départ de Convex (D-063), tel que l'app le recevrait : pour les tests seulement. */
export const CATALOG: Product[] = SEED_PRODUCTS.map((product) => ({
  ...product,
  updatedAt: 0,
}));
