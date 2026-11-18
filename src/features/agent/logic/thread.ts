import { MOTION } from "@/design/tokens";

/**
 * Le fil de l'échange (D-080) : il vit tant que l'agent est ouvert, et 5 s après sa fermeture ; refermé par erreur
 * puis rouvert dans les 5 s, on continue. Une instruction exécutée le ferme. Rien n'est gardé d'un échange à l'autre,
 * et rien n'est stocké dans Convex : le fil repart avec chaque appel.
 */
export type Turn = { by: "you" | "agent"; text: string };
export type Question = { text: string; options: string[] };

export type Thread = {
  turns: Turn[];
  /** La question de l'agent qui attend une réponse (gouttes de réponse). */
  question: Question | null;
  /** Quand l'agent s'est refermé, `null` tant qu'il est ouvert. */
  closedAt: number | null;
};

/** Les derniers tours suffisent : un échange tient en quelques phrases. */
const MAX_TURNS = 6;

export const EMPTY_THREAD: Thread = {
  turns: [],
  question: null,
  closedAt: null,
};

/** L'agent se rouvre : le fil reprend s'il s'est refermé depuis moins de 5 s, sinon un nouvel échange commence. */
export function reopen(thread: Thread, now: number): Thread {
  if (
    thread.closedAt !== null &&
    now - thread.closedAt > MOTION.dur.threadGrace
  )
    return EMPTY_THREAD;
  return { ...thread, closedAt: null };
}

/** L'agent se referme : le fil attend 5 s. */
export function close(thread: Thread, now: number): Thread {
  return thread.closedAt === null ? { ...thread, closedAt: now } : thread;
}

/** Le fil est-il encore vivant (ouvert, ou refermé depuis moins de 5 s) ? */
export function isAlive(thread: Thread, now: number): boolean {
  return (
    thread.turns.length > 0 &&
    (thread.closedAt === null ||
      now - thread.closedAt <= MOTION.dur.threadGrace)
  );
}

/** Une phrase de plus dans le fil ; la question en attente s'en va (elle a sa réponse). */
export function said(thread: Thread, text: string): Thread {
  return {
    ...thread,
    turns: [...thread.turns, { by: "you" as const, text }].slice(-MAX_TURNS),
    question: null,
  };
}

/** L'agent répond ou demande : sa phrase entre dans le fil, et sa question attend. */
export function answered(
  thread: Thread,
  text: string,
  question: Question | null,
): Thread {
  return {
    ...thread,
    turns: [...thread.turns, { by: "agent" as const, text }].slice(-MAX_TURNS),
    question,
  };
}

/** Ce qui part avec l'appel suivant : le fil vivant, sans l'heure de fermeture. */
export function forCall(
  thread: Thread,
  now: number,
): { turns: Turn[]; question: Question | null } | null {
  if (!isAlive(thread, now)) return null;
  return { turns: thread.turns, question: thread.question };
}
