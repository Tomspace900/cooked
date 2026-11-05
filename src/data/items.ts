import { useMutation, useQuery } from "convex/react";
import { useCallback, useMemo } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";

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
};

/** Le frigo et la liste, en direct ; `undefined` tant que Convex n'a pas répondu. */
export function useItems(): Item[] | undefined {
  const docs = useQuery(api.items.list);
  return useMemo(
    () => docs?.map(({ _id, _creationTime, userId, ...item }) => item as Item),
    [docs],
  );
}

/** Écrire les gestes. Chaque écriture porte l'heure du geste : la dernière gagne (D-036). */
export function useItemWriter(): {
  create: (item: NewItem) => void;
  update: (clientId: string, patch: ItemPatch) => void;
} {
  const create = useMutation(api.items.create);
  const update = useMutation(api.items.update);
  return useMemo(
    () => ({
      create: (item: NewItem) => {
        void create({ item, updatedAt: Date.now() });
      },
      update: (clientId: string, patch: ItemPatch) => {
        void update({ clientId, patch, updatedAt: Date.now() });
      },
    }),
    [create, update],
  );
}

/** Démo du `dev` (D-034) : disponible ou non, et la jouer pour un compte vide. */
export function useDemo(): {
  available: boolean | undefined;
  play: (items: NewItem[]) => void;
} {
  const available = useQuery(api.items.demoAvailable);
  const playDemo = useMutation(api.items.playDemo);
  const play = useCallback(
    (items: NewItem[]) => {
      void playDemo({ items });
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
