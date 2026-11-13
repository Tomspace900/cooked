import { ConvexError } from "convex/values";
import { api } from "../../convex/_generated/api";
import { convex } from "./client";
import type { Item } from "./items";
import { localStore } from "./localStore";
import { applyPending, type PendingWrite, withoutConfirmed } from "./outbox";
import { serverTrouble } from "./serverTrouble";

type Listener = () => void;

/**
 * Le frigo et la liste côté téléphone (D-036) : la dernière liste reçue, plus les écritures en attente.
 *
 * Exception d'architecture : un magasin au niveau du module (lu par `useSyncExternalStore`) plutôt qu'un état
 * React, parce que la file doit vivre hors des écrans, être gardée sur le disque à chaque geste et être rejouée
 * au démarrage, avant tout rendu.
 */
let known: Item[] | null = localStore.readKnown();
let pending: PendingWrite[] = localStore.readPending();
/** Écritures envoyées à Convex, réponse pas encore reçue : on ne les renvoie pas. */
const inFlight = new Set<string>();
const listeners = new Set<Listener>();
const WRITES = "items:writes";
let view: Item[] | undefined;

function recompute() {
  view =
    known === null && pending.length === 0
      ? undefined
      : applyPending(known ?? [], pending);
  listeners.forEach((listener) => {
    listener();
  });
}
recompute();

function confirm(id: string) {
  inFlight.delete(id);
  pending = withoutConfirmed(pending, new Set([id]));
  localStore.savePending(pending);
  recompute();
}

/** Un refus définitif (donnée invalide) ne doit pas bloquer la file ; une session pas encore prête, si. */
function isPermanent(error: unknown): boolean {
  return error instanceof ConvexError && error.data !== "signedOut";
}

function isSignedOut(error: unknown): boolean {
  return error instanceof ConvexError && error.data === "signedOut";
}

function send(write: PendingWrite) {
  inFlight.add(write.id);
  const call =
    write.kind === "create"
      ? convex.mutation(api.items.create, {
          item: write.item,
          updatedAt: write.updatedAt,
        })
      : convex.mutation(api.items.update, {
          clientId: write.clientId,
          patch: write.patch,
          updatedAt: write.updatedAt,
        });
  call.then(
    () => {
      serverTrouble.report(WRITES, null);
      confirm(write.id);
    },
    (error: unknown) => {
      // Une session pas encore prête n'est pas un souci : la file repart dès qu'elle l'est.
      if (!isSignedOut(error)) serverTrouble.report(WRITES, error);
      if (isPermanent(error)) confirm(write.id);
      else inFlight.delete(write.id);
    },
  );
}

export const itemsStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** La liste montrée : `undefined` tant que rien n'a jamais été reçu ni écrit sur ce téléphone. */
  getSnapshot: (): Item[] | undefined => view,

  /** Nouvelle liste de Convex : elle devient la base, et le téléphone la garde pour démarrer sans réseau. */
  setKnown(items: Item[]) {
    known = items;
    localStore.saveKnown(items);
    recompute();
  },

  /** Un geste : gardé sur le disque tout de suite, montré tout de suite, envoyé dès que possible. */
  write(write: PendingWrite) {
    pending = [...pending, write];
    localStore.savePending(pending);
    recompute();
    send(write);
  },

  /** Renvoie tout ce qui attend (démarrage, session retrouvée). Convex garde l'ordre d'envoi. */
  flush() {
    pending.forEach((write) => {
      if (!inFlight.has(write.id)) send(write);
    });
  },
};
