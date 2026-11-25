import { useSyncExternalStore } from "react";
import type { AgentActionId, Pending } from "@/data/agent";
import { MOTION } from "@/design/tokens";
import type { BandLine } from "./agentMessages";
import { EMPTY_THREAD, type Thread } from "./logic/thread";

/**
 * La session de l'agent, partagée par le plat, chez toi et le magasin (D-080 à D-082) : ce qu'il fait, le fil,
 * la goutte de retour et les suppressions qui attendent. Le portail démonte et remonte les écrans : la goutte de
 * retour doit survivre au changement d'écran, avec ses 10 s.
 *
 * Exception d'architecture : un magasin au niveau du module (lu par `useSyncExternalStore`), comme `itemsStore`.
 */

/**
 * - `idle` : au repos ;
 * - `composing` : la saisie est ouverte ;
 * - `thinking` : une phrase est partie au modèle ;
 * - `asking` : une question attend, avec ses gouttes de réponse ;
 * - `confirming` : une goutte de confirmation attend son geste.
 * - `listening` : maintenir l'agent l'écoute ; `handsFree` : tenu 1 s, il écoute seul (D-087).
 */
export type AgentMode =
  | "idle"
  | "composing"
  | "thinking"
  | "asking"
  | "confirming"
  | "listening"
  | "handsFree";

/** Ce que la goutte de retour défait : une phrase exécutée par l'agent, ou un ajout traité en local (D-082). */
export type UndoTarget =
  | { kind: "server"; actionId: AgentActionId }
  | { kind: "local"; undo: () => void };

export type UndoDrop = {
  target: UndoTarget;
  /** Temps déjà écoulé sur les 10 s, compté hors des moments figés. */
  elapsed: number;
  /** Depuis quand le temps court (ms epoch), `null` pendant la saisie, l'écoute ou la réflexion. */
  runningSince: number | null;
};

export type Confirmation = {
  actionId: AgentActionId;
  /** La suppression en cours d'abord, puis celles qui suivent (D-081). */
  queue: Pending[];
  /** Naissance de la goutte : elle est inerte un instant (D-094). */
  bornAt: number;
};

export type AgentSession = {
  mode: AgentMode;
  /** Ce qui est dans le champ ; une phrase refusée y revient (D-093). */
  draft: string;
  /** La phrase en réflexion, en italique au-dessus de l'agent (D-088). */
  sentence: string | null;
  /** La ligne de l'agent au bandeau, et son heure. */
  /** `sticky` : reste tant que l'agent est ouvert (le rappel du fil qui continue). */
  band: (BandLine & { at: number; sticky?: boolean }) | null;
  thread: Thread;
  undo: UndoDrop | null;
  confirm: Confirmation | null;
  /**
   * Une recette que l'agent vient d'écrire ou de corriger : le portail ramène au plat, qui la met au centre
   * (D-085), puis l'efface.
   */
  showRecipe: string | null;
  /** Les ingrédients secondaires qu'une correction vient d'ajouter, montrés en goutte 10 s (D-096). */
  addedIngredients: { recipe: string; keys: string[]; until: number } | null;
  /**
   * Une demande de cuisine comprise par l'agent (D-128) : cuisiner un plat, ou une commande que la cuisine exécute
   * elle-même, comme un geste. L'écran qui l'exécute l'efface.
   */
  cook: CookRequest | null;
};

export type CookRequest =
  | { kind: "cook"; recipe: string; meals: number | null }
  | {
      kind: "command";
      command:
        | "next"
        | "previous"
        | "startTimer"
        | "addMinute"
        | "stopTimer"
        | "exit"
        | "finish";
      timerTag: string | null;
      note: string | null;
    };

const INITIAL: AgentSession = {
  mode: "idle",
  draft: "",
  sentence: null,
  band: null,
  thread: EMPTY_THREAD,
  undo: null,
  confirm: null,
  showRecipe: null,
  addedIngredients: null,
  cook: null,
};

let session: AgentSession = INITIAL;
const listeners = new Set<() => void>();
let undoTimer: ReturnType<typeof setTimeout> | null = null;

/** Les 10 s de la goutte de retour se figent pendant la saisie, l'écoute et la réflexion (D-095). */
function frozen(mode: AgentMode): boolean {
  return (
    mode === "composing" ||
    mode === "thinking" ||
    mode === "listening" ||
    mode === "handsFree"
  );
}

/** Le temps qu'il reste à la goutte de retour. */
export function undoLeft(undo: UndoDrop, now: number): number {
  const running = undo.runningSince === null ? 0 : now - undo.runningSince;
  return Math.max(0, MOTION.dur.undo - undo.elapsed - running);
}

/** Fige ou relance le compte de la goutte de retour selon le mode, et programme sa fin. */
function scheduleUndo(next: AgentSession, now: number): AgentSession {
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = null;
  const undo = next.undo;
  if (!undo) return next;
  const stop = frozen(next.mode);
  const elapsed =
    undo.runningSince === null
      ? undo.elapsed
      : MOTION.dur.undo - undoLeft(undo, now);
  const updated: UndoDrop = {
    ...undo,
    elapsed,
    runningSince: stop ? null : now,
  };
  if (!stop)
    undoTimer = setTimeout(
      () => update((s) => ({ ...s, undo: null })),
      MOTION.dur.undo - elapsed,
    );
  return { ...next, undo: updated };
}

export function update(change: (s: AgentSession) => AgentSession) {
  const now = Date.now();
  const next = change(session);
  if (next === session) return;
  const timed =
    next.mode !== session.mode || next.undo !== session.undo
      ? scheduleUndo(next, now)
      : next;
  session = timed;
  listeners.forEach((listener) => {
    listener();
  });
}

export function getSession(): AgentSession {
  return session;
}

export function useAgentSession(): AgentSession {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => session,
  );
}

/** Une nouvelle goutte de retour, pleine (D-082). */
export function freshUndo(target: UndoTarget): UndoDrop {
  return { target, elapsed: 0, runningSince: null };
}

/** Un geste parle au bandeau : la dernière ligne de l'agent s'efface (une chose à la fois, D-073). */
export function quietAgent() {
  if (session.band) update((s) => ({ ...s, band: null }));
}

/** Le plat a mis la recette au centre : la demande s'efface. */
export function recipeShown() {
  if (session.showRecipe) update((s) => ({ ...s, showRecipe: null }));
}

/** La cuisine a exécuté la demande : elle s'efface. */
export function cookDone() {
  if (session.cook) update((s) => ({ ...s, cook: null }));
}
