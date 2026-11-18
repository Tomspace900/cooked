/**
 * La conservation d'un produit rangé (D-031, D-089), partagée par l'app et par les outils de l'agent dans Convex.
 *
 * Exception d'architecture : importé par `convex/`, ce module n'importe que des valeurs pures, par chemin relatif
 * (le bundler de Convex ne connaît pas l'alias `@/`).
 */
import { type AisleId, SHELF_LIFE_DAYS } from "../../../design/tokens";

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Jours de conservation d'un produit rangé : les siens s'il en a (`shelfLifeDays`, complété par l'agent, D-089),
 * sinon ceux de son rayon (D-031). 0 : pas de date (le non-alimentaire).
 */
export function shelfDaysOf(
  aisle: AisleId,
  product: { shelfLifeDays?: number } | undefined,
): number {
  return product?.shelfLifeDays ?? SHELF_LIFE_DAYS[aisle];
}

/** Échéance d'un produit rangé maintenant (D-031, D-089) ; aucune sans durée de conservation. */
export function expiresAfterStow(
  aisle: AisleId,
  now: number,
  product?: { shelfLifeDays?: number },
): number | undefined {
  const days = shelfDaysOf(aisle, product);
  return days > 0 ? now + days * DAY_MS : undefined;
}
