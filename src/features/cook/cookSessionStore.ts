import { useSyncExternalStore } from "react";
import { localStore } from "@/data/localStore";
import { type CookSession, isStale } from "./logic/cookSession";

type Listener = () => void;

/**
 * La séance en cours, sur le téléphone seul (D-127) : relue au lancement, écrite dans MMKV à chaque action, pour
 * qu'elle survive à l'app tuée. Une séance oubliée (12 h sans minuteur ni action) n'est pas relue.
 *
 * Exception d'architecture : un magasin au niveau du module, comme `itemsStore`, lu avant tout rendu : la
 * notification d'un minuteur ramène sur son étape avant que l'écran ne soit monté.
 */
function load(): CookSession | null {
  const saved = localStore.readCookSession();
  if (saved && isStale(saved, Date.now())) {
    localStore.saveCookSession(null);
    return null;
  }
  return saved;
}

let current: CookSession | null = load();
const listeners = new Set<Listener>();

export const cookSessionStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: (): CookSession | null => current,
  /** Écrit la séance (ou la ferme, `null`) et prévient les écrans. */
  set(next: CookSession | null) {
    current = next;
    localStore.saveCookSession(next);
    listeners.forEach((listener) => {
      listener();
    });
  },
};

/** La séance en cours, `null` sans séance. */
export function useCookSession(): CookSession | null {
  return useSyncExternalStore(cookSessionStore.subscribe, cookSessionStore.get);
}

/**
 * Exception d'architecture : la cuisine est-elle à l'écran ? Une commande dite (D-128) n'est exécutée que par elle ;
 * le plat, monté dessous, efface une commande qui arrive quand la cuisine n'est pas ouverte.
 */
export const cookScreen = { open: false };
