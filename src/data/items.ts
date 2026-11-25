import { useMutation } from "convex/react";
import { getFunctionName } from "convex/server";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { itemsStore } from "./itemsStore";
import { serverTrouble, useServerQuery } from "./serverTrouble";

/** Un item du frigo ou de la liste, tel que l'app le lit (sans les champs internes de Convex). */
export type Item = Omit<Doc<"items">, "_id" | "_creationTime" | "userId">;
export type NewItem = Omit<Item, "updatedAt" | "removedAt">;
/** Ce qu'un geste change ; `null` efface le champ. */
export type ItemPatch = {
  state?: Item["state"];
  aisle?: Item["aisle"];
  quantity?: number;
  expiresAt?: number | null;
  why?: string;
  source?: Item["source"];
  removedAt?: number | null;
  /** Des restes mangés (D-135) : les portions qui restent. */
  portions?: number;
};

/** Le frigo et la liste : Convex, ou ce que le téléphone a gardé (D-036) ; `undefined` si rien n'est encore connu. */
export function useItems(): Item[] | undefined {
  return useSyncExternalStore(itemsStore.subscribe, itemsStore.getSnapshot);
}

/**
 * Écrire les gestes : chaque écriture porte l'heure du geste et passe par la file, gardée sur le téléphone tant que
 * Convex ne l'a pas confirmée (D-036). La dernière modification gagne.
 */
export function useItemWriter(): {
  create: (item: NewItem) => void;
  update: (clientId: string, patch: ItemPatch) => void;
} {
  return useMemo(
    () => ({
      create: (item: NewItem) =>
        itemsStore.write({
          id: newClientId(),
          kind: "create",
          item,
          updatedAt: Date.now(),
        }),
      update: (clientId: string, patch: ItemPatch) =>
        itemsStore.write({
          id: newClientId(),
          kind: "update",
          clientId,
          patch,
          updatedAt: Date.now(),
        }),
    }),
    [],
  );
}

/** Démo du `dev` (D-034) : disponible ou non, et la jouer pour un compte vide. */
export function useDemo(): {
  available: boolean | undefined;
  play: (items: NewItem[]) => void;
} {
  const available = useServerQuery(api.demo.available, {});
  const playDemo = useMutation(api.items.playDemo);
  const play = useCallback(
    (items: NewItem[]) => {
      const source = getFunctionName(api.items.playDemo);
      playDemo({ items }).then(
        () => serverTrouble.report(source, null),
        (error: unknown) => serverTrouble.report(source, error),
      );
    },
    [playDemo],
  );
  return { available, play };
}

const ID_RADIX = 36;
const ID_RANDOM = 10;

/** Identifiant d'un item créé sur le téléphone (D-036) : unique pour un seul téléphone qui écrit. */
export function newClientId(): string {
  return `${Date.now().toString(ID_RADIX)}-${Math.random()
    .toString(ID_RADIX)
    .slice(2, 2 + ID_RANDOM)}`;
}
