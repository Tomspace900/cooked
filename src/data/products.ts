import { useConvexAuth, useMutation } from "convex/react";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { PlaceId } from "@/design/tokens";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { localStore } from "./localStore";
import { useServerQuery } from "./serverTrouble";

/** Un produit (D-063), tel que l'app le lit. */
export type Product = Omit<Doc<"products">, "_id" | "_creationTime">;

type Listener = () => void;
const NONE: readonly Product[] = [];

/**
 * Le catalogue côté téléphone : la dernière liste reçue de Convex, gardée sur le disque pour reconnaître les
 * produits hors ligne (D-063). En lecture seule : un mot inconnu devient un produit côté Convex.
 *
 * Exception d'architecture : un magasin au niveau du module, comme `itemsStore`, lu avant tout rendu.
 */
let known: readonly Product[] = localStore.readProducts() ?? NONE;
const listeners = new Set<Listener>();

const productsStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): readonly Product[] => known,
  setKnown(products: Product[]) {
    known = products;
    localStore.saveProducts(products);
    listeners.forEach((listener) => {
      listener();
    });
  },
};

/** Les produits : Convex, ou ce que le téléphone a gardé (vide avant la toute première synchronisation). */
export function useProducts(): readonly Product[] {
  return useSyncExternalStore(
    productsStore.subscribe,
    productsStore.getSnapshot,
  );
}

/** Relie le catalogue du téléphone à Convex. Ne dessine rien. */
export function ProductsSync() {
  const { isAuthenticated } = useConvexAuth();
  const docs = useServerQuery(api.products.list, isAuthenticated ? {} : "skip");
  useEffect(() => {
    if (!docs) return;
    productsStore.setKnown(docs.map(({ _id, _creationTime, ...p }) => p));
  }, [docs]);
  return null;
}

/**
 * Chez toi, une bulle déposée sur un autre tas change l'endroit de son produit (D-162). Sans réseau, l'écriture
 * échoue : la bulle reste à son nouvel endroit jusqu'à la réouverture, où elle reprend celui du catalogue.
 */
export function useSetPlace(): (key: string, place: PlaceId) => void {
  const setPlace = useMutation(api.products.setPlace);
  return useCallback(
    (key: string, place: PlaceId) => {
      setPlace({ key, place }).catch(() => {});
    },
    [setPlace],
  );
}
