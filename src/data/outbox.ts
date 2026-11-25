import type { Item, ItemPatch, NewItem } from "./items";

/**
 * Une écriture en attente (D-036) : créée sur le téléphone, gardée tant que Convex ne l'a pas confirmée, rejouée
 * après une coupure ou une relance. `updatedAt` est l'heure du geste : rejouée tard, elle ne gagne que si rien de
 * plus récent n'a été écrit (la dernière modification gagne, côté serveur comme ici).
 */
export type PendingWrite =
  | { id: string; kind: "create"; item: NewItem; updatedAt: number }
  | {
      id: string;
      kind: "update";
      clientId: string;
      patch: ItemPatch;
      updatedAt: number;
    };

function patched(item: Item, patch: ItemPatch, updatedAt: number): Item {
  const next: Item = { ...item, updatedAt };
  if (patch.state !== undefined) next.state = patch.state;
  if (patch.aisle !== undefined) next.aisle = patch.aisle;
  if (patch.quantity !== undefined) next.quantity = patch.quantity;
  if (patch.portions !== undefined) next.portions = patch.portions;
  if (patch.why !== undefined) next.why = patch.why;
  if (patch.source !== undefined) next.source = patch.source;
  if (patch.expiresAt !== undefined)
    next.expiresAt = patch.expiresAt ?? undefined;
  if (patch.removedAt !== undefined)
    next.removedAt = patch.removedAt ?? undefined;
  return next;
}

/**
 * Ce que l'app montre : la dernière liste connue de Convex, avec les écritures en attente rejouées dans l'ordre.
 * Une création déjà connue n'est pas recréée ; une modification plus ancienne que l'item est ignorée. Les items
 * enlevés sortent de la liste.
 */
export function applyPending(
  known: readonly Item[],
  pending: readonly PendingWrite[],
): Item[] {
  const byId = new Map(known.map((item) => [item.clientId, item]));
  pending.forEach((write) => {
    if (write.kind === "create") {
      if (!byId.has(write.item.clientId))
        byId.set(write.item.clientId, {
          ...write.item,
          updatedAt: write.updatedAt,
        });
      return;
    }
    const item = byId.get(write.clientId);
    if (!item || write.updatedAt < item.updatedAt) return;
    byId.set(write.clientId, patched(item, write.patch, write.updatedAt));
  });
  return [...byId.values()].filter((item) => item.removedAt === undefined);
}

/** Retire de la file les écritures confirmées par Convex. */
export function withoutConfirmed(
  pending: readonly PendingWrite[],
  confirmed: ReadonlySet<string>,
): PendingWrite[] {
  return pending.filter((write) => !confirmed.has(write.id));
}
