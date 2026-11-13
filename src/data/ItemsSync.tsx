import { useConvexAuth } from "convex/react";
import { useEffect } from "react";
import { api } from "../../convex/_generated/api";
import type { Item } from "./items";
import { itemsStore } from "./itemsStore";
import { useServerQuery } from "./serverTrouble";

/**
 * Relie le magasin d'items du téléphone à Convex : chaque nouvelle liste devient la base gardée sur le disque, et la
 * file d'écritures repart dès que la session est confirmée (démarrage, retour du réseau). Ne dessine rien.
 */
export function ItemsSync() {
  const { isAuthenticated } = useConvexAuth();
  const docs = useServerQuery(api.items.list, isAuthenticated ? {} : "skip");

  useEffect(() => {
    if (!docs) return;
    itemsStore.setKnown(
      docs.map(({ _id, _creationTime, userId, ...item }) => item as Item),
    );
  }, [docs]);

  useEffect(() => {
    if (isAuthenticated) itemsStore.flush();
  }, [isAuthenticated]);

  return null;
}
