import type { Doc } from "../../../../convex/_generated/dataModel";
import { AISLES } from "../../../design/tokens";

/**
 * Validation d'un produit avant import (D-063), au-delà des types que Convex vérifie : garde-fou de ce que la
 * session recettes ou l'agent écrivent. Rend les problèmes, en anglais pour le script ; vide = valide.
 */

const KEY = /^[a-z][a-zA-Z0-9]*$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const EM_DASH = "—";

/**
 * Exception d'architecture : importé par les outils de l'agent dans Convex, ce module n'importe que des valeurs
 * pures, par chemin relatif (le bundler de Convex ne connaît pas l'alias `@/`).
 */
export type ProductInput = Omit<
  Doc<"products">,
  "_id" | "_creationTime" | "updatedAt"
>;

export function validateProduct(product: ProductInput): string[] {
  const texts = [
    product.name.fr,
    product.name.en,
    product.short?.fr ?? "x",
    product.short?.en ?? "x",
  ];
  return [
    ...(KEY.test(product.key) ? [] : ["key must be camelCase ASCII"]),
    ...(AISLES.some((a) => a.id === product.aisle) ? [] : ["unknown aisle"]),
    ...(COLOR.test(product.color) ? [] : ["color is not a #rrggbb color"]),
    ...(texts.some((t) => !t.trim()) ? ["a name is empty"] : []),
    ...(texts.some((t) => t.includes(EM_DASH))
      ? ["a name contains an em dash"]
      : []),
    ...(product.shelfLifeDays === undefined || product.shelfLifeDays > 0
      ? []
      : ["shelfLifeDays must be positive"]),
  ];
}
