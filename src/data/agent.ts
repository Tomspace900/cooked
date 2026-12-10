import { useAction, useMutation } from "convex/react";
import { useMemo, useSyncExternalStore } from "react";
import { MOTION } from "@/design/tokens";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type {
  AskResult,
  FinishCookingResult,
  RecipeResult,
} from "../../convex/agent";
import type { Effect } from "../../convex/agent/plan";
import type { CookingContext } from "../../convex/agent/prompt";
import type { AgentAction } from "../../convex/agent/schemas";
import type { Execution, Touched } from "../../convex/agent/tools";
import { convex } from "./client";

export type {
  AgentAction,
  AskResult,
  Effect,
  Execution,
  RecipeResult,
  Touched,
};
export type AgentActionId = Id<"agentActions">;
export type Pending = Execution["pending"][number];

/** Ce que l'app envoie avec une phrase (D-078). */
export type AskArgs = {
  /** Créé ici : la même phrase reçue deux fois par le serveur ne s'exécute qu'une fois. */
  requestId: string;
  text: string | null;
  audio: { data: string; mimeType: string } | null;
  locale: "fr" | "en";
  screen: "dish" | "home" | "store" | "cook";
  centerRecipe: string | null;
  /** La cuisine en cours (D-128). */
  cooking: CookingContext | null;
  thread: {
    turns: { by: "you" | "agent"; text: string }[];
    question: { text: string; options: string[] } | null;
  } | null;
};

type Listener = () => void;

/**
 * Le réseau, tel que le client Convex le voit (sa WebSocket). Une coupure ne se montre qu'après
 * `MOTION.dur.offlineAfter` : une reconnexion brève ne fait pas clignoter la marque hors ligne (D-092).
 *
 * Exception d'architecture : un magasin au niveau du module, comme `itemsStore`, branché une fois sur le client.
 */
let online = true;
let pendingOffline: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function setOnline(next: boolean) {
  if (online === next) return;
  online = next;
  listeners.forEach((listener) => {
    listener();
  });
}

convex.subscribeToConnectionState((state) => {
  if (state.isWebSocketConnected) {
    if (pendingOffline) clearTimeout(pendingOffline);
    pendingOffline = null;
    setOnline(true);
    return;
  }
  if (pendingOffline || !online) return;
  pendingOffline = setTimeout(() => {
    pendingOffline = null;
    setOnline(false);
  }, MOTION.dur.offlineAfter);
});

const networkStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => online,
};

/** Vrai tant que le téléphone parle à Convex ; faux après une coupure qui dure. */
export function useOnline(): boolean {
  return useSyncExternalStore(networkStore.subscribe, networkStore.getSnapshot);
}

/** L'app n'attend pas indéfiniment : passé ce délai, la phrase est dite en échec (le serveur s'arrête avant). */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("agentTimeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Les appels de l'agent : comprendre une phrase, confirmer ou garder une suppression, annuler (D-078 à D-082). */
export function useAgentServer() {
  const askAction = useAction(api.agent.ask);
  const recipeAction = useAction(api.agent.recipe);
  const confirm = useMutation(api.agent.confirm);
  const keep = useMutation(api.agent.keep);
  const undo = useMutation(api.agent.undo);
  return useMemo(
    () => ({
      ask: (args: AskArgs): Promise<AskResult> =>
        within(askAction(args), MOTION.dur.agentWait).catch(
          (): AskResult => ({ ok: false, reason: "server" }),
        ),
      recipe: (args: {
        kind: "write" | "edit";
        request: string;
        key: string | null;
        locale: "fr" | "en";
        requestId: string;
        listMissing: boolean;
        variantOf: string | null;
        /** Une idée de l'agent (D-142) : le produit à finir, ou `null` pour une variante inventée. */
        idea?: { product: string | null; leftover: boolean };
      }): Promise<RecipeResult> =>
        within(recipeAction(args), MOTION.dur.recipeWait).catch(
          (): RecipeResult => ({ ok: false, reason: "server" }),
        ),
      confirm: (actionId: AgentActionId, deletion: Pending) =>
        confirm({ actionId, deletion }),
      keep: (actionId: AgentActionId, deletion: Pending) =>
        keep({ actionId, deletion }),
      undo: (actionId: AgentActionId) => undo({ actionId }),
    }),
    [askAction, recipeAction, confirm, keep, undo],
  );
}

export type { FinishCookingResult };

/** Ce que l'app envoie à la fin d'une cuisine (D-133). */
export type FinishCookingArgs = {
  recipeKey: string;
  title: string;
  short: string;
  locale: "fr" | "en";
  meals: number;
  portions: number;
  ingredients: { product: string; amount: string }[];
  note: string | null;
  audio: { data: string; mimeType: string } | null;
  requestId: string;
};

/** La fin d'une cuisine : un seul appel à l'agent, qui écrit le stock et les restes (D-133). */
export function useFinishCooking(): (
  args: FinishCookingArgs,
) => Promise<FinishCookingResult> {
  const finish = useAction(api.agent.finishCooking);
  return useMemo(
    () => (args: FinishCookingArgs) =>
      within(finish(args), MOTION.dur.agentWait).catch(
        (): FinishCookingResult => ({ ok: false, reason: "server" }),
      ),
    [finish],
  );
}

/** Demander une idée pour un produit chez toi, une fois par séjour (D-142) : vrai si cette demande est la première. */
export function useClaimIdea(): (catalogKey: string) => Promise<boolean> {
  const claim = useMutation(api.items.claimIdea);
  return useMemo(
    () => (catalogKey: string) => claim({ catalogKey }).catch(() => false),
    [claim],
  );
}

export type { CookingContext };
