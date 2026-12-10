import { ConvexError } from "convex/values";
import type { Row } from "@/features/fridge/logic/rows";
import { api } from "../../convex/_generated/api";
import { convex } from "./client";
import { textKey, type ViewRow } from "./itemView";
import { localStore } from "./localStore";
import {
  applyPending,
  type PendingWrite,
  targetOf,
  withoutConfirmed,
} from "./outbox";
import { productsNow } from "./products";
import { serverTrouble } from "./serverTrouble";

type Listener = () => void;

/**
 * Chez toi et la liste côté téléphone (D-036, D-164) : les dernières lignes reçues, plus les écritures en attente.
 *
 * Exception d'architecture : un magasin au niveau du module (lu par `useSyncExternalStore`) plutôt qu'un état
 * React, parce que la file doit vivre hors des écrans, être gardée sur le disque à chaque geste et être rejouée
 * au démarrage, avant tout rendu.
 */
let known: Row[] | null = localStore.readKnown();
let pending: PendingWrite[] = localStore.readPending();
/** Écritures envoyées à Convex, réponse pas encore reçue : on ne les renvoie pas. */
const inFlight = new Set<string>();
/** Un mot tapé hors ligne et le produit que Convex en a fait (`text:ail` → `garlic`), le temps de la session. */
const aliases = new Map<string, string>();
const listeners = new Set<Listener>();
const WRITES = "items:writes";
let view: ViewRow[] | undefined;

function recompute() {
  view =
    known === null && pending.length === 0
      ? undefined
      : applyPending(known ?? [], pending, {
          aliases,
          catalog: productsNow(),
        });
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
  const target = targetOf(write, aliases);
  const call = convex.mutation(api.items.write, {
    ...(target.startsWith("text:")
      ? { text: write.text }
      : { catalogKey: target }),
    intent: write.intent,
    at: write.at,
  });
  call.then(
    (catalogKey: string) => {
      serverTrouble.report(WRITES, null);
      if (write.text && !write.catalogKey)
        aliases.set(textKey(write.text), catalogKey);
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
  /** Les lignes montrées : `undefined` tant que rien n'a jamais été reçu ni écrit sur ce téléphone. */
  getSnapshot: (): ViewRow[] | undefined => view,

  /** Nouvelles lignes de Convex : elles deviennent la base, et le téléphone les garde pour démarrer sans réseau. */
  setKnown(rows: Row[]) {
    known = rows;
    localStore.saveKnown(rows);
    recompute();
  },

  /** La clé de produit qu'a reçue un mot tapé hors ligne (`text:ail` → `garlic`) ; sinon la clé telle quelle. */
  aliasOf: (catalogKey: string): string =>
    aliases.get(catalogKey) ?? catalogKey,

  /** Le produit et les mots tapés hors ligne qui le sont devenus (`garlic` → `garlic`, `text:ail`). */
  keysOf: (catalogKey: string): string[] => [
    catalogKey,
    ...[...aliases].flatMap(([text, key]) =>
      key === catalogKey ? [text] : [],
    ),
  ],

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
