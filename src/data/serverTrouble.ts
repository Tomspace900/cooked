import { useQuery_experimental } from "convex/react";
import {
  type FunctionArgs,
  type FunctionReference,
  type FunctionReturnType,
  getFunctionName,
  makeFunctionReference,
} from "convex/server";
import { useEffect, useSyncExternalStore } from "react";

type Listener = () => void;

/**
 * Ce qui coince côté serveur, par source (une requête, les écritures, la démo). Une erreur de Convex ne ferme
 * plus l'app : l'écran reste servi par ce que le téléphone a gardé, et le bandeau dit que quelque chose a coincé
 * tant qu'une source coince.
 *
 * Exception d'architecture : un magasin au niveau du module, comme `itemsStore`, parce que les écritures le
 * signalent hors de tout composant.
 */
const stuck = new Set<string>();
const listeners = new Set<Listener>();
let anyStuck = false;

export const serverTrouble = {
  /** `error` : ce que Convex a renvoyé, ou `null` quand la source répond de nouveau. */
  report(source: string, error: unknown) {
    if (error) {
      console.warn(`Convex: ${source} is stuck.`, error);
      stuck.add(source);
    } else stuck.delete(source);
    if (anyStuck === stuck.size > 0) return;
    anyStuck = stuck.size > 0;
    listeners.forEach((listener) => {
      listener();
    });
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): boolean => anyStuck,
};

/** Vrai tant qu'une requête ou une écriture vers Convex coince. */
export function useServerTrouble(): boolean {
  return useSyncExternalStore(
    serverTrouble.subscribe,
    serverTrouble.getSnapshot,
  );
}

/**
 * `useQuery` de Convex, sans jamais lever d'erreur au rendu : une requête qui échoue (fonction absente sur le
 * déploiement, refus du serveur) rend `undefined`, comme une requête qui charge, et le signale au bandeau.
 * Toutes les requêtes de l'app passent par ici.
 */
export function useServerQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query> | "skip",
): FunctionReturnType<Query> | undefined {
  const result = useQuery_experimental({ query, args });
  const source = getFunctionName(query);
  // Le message plutôt que l'erreur : une même erreur peut revenir sous un autre objet à chaque rendu.
  const error = result.status === "error" ? result.error.message : null;
  const settled = args === "skip" || result.status !== "pending";

  useEffect(() => {
    if (settled) serverTrouble.report(source, error);
  }, [source, error, settled]);
  useEffect(() => () => serverTrouble.report(source, null), [source]);

  return result.status === "success" ? result.data : undefined;
}

/** Mode développeur (`fault=query`) : une requête vers une fonction que le déploiement n'a pas. */
export const MISSING_QUERY = makeFunctionReference<"query">("dev:missing");
