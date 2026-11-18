import { useEffect, useState } from "react";
import type { Pending } from "@/data/agent";
import { MOTION } from "@/design/tokens";
import type { Locale } from "@/i18n/translate";
import type { AgentLayerState } from "@/ui/AgentLayer";
import { confirmDropA11y } from "./agentA11y";
import {
  type AgentNames,
  type BandLine,
  confirmQuestion,
} from "./agentMessages";
import { type AgentSession, undoLeft } from "./agentSession";

/** Le temps de lecture d'une ligne de l'agent : celui d'un retour de geste, plus pour une longue réponse. */
const READ_MS_PER_CHAR = 55;

/** Une ligne reste le temps de la lire ; une question reste tant qu'elle attend (D-080). */
export function lineDuration(line: BandLine): number {
  return Math.max(MOTION.dur.toast, line.text.length * READ_MS_PER_CHAR);
}

/** La ligne de l'agent à montrer au bandeau maintenant, et la relecture quand elle expire. */
export function useAgentLine(session: AgentSession): BandLine | null {
  const [, setTick] = useState(0);
  const band = session.band;
  const waiting =
    session.mode === "asking" ||
    session.mode === "confirming" ||
    (session.mode === "composing" && band?.sticky === true);
  const expiresIn = band ? band.at + lineDuration(band) - Date.now() : 0;
  useEffect(() => {
    if (!band || waiting || expiresIn <= 0) return;
    const timer = setTimeout(() => setTick((n) => n + 1), expiresIn);
    return () => clearTimeout(timer);
  }, [band, waiting, expiresIn]);
  if (!band) return null;
  if (waiting || expiresIn > 0) return { text: band.text, error: band.error };
  return null;
}

/** Ce que la couche de l'agent montre, tiré de sa session. */
export function layerState(
  session: AgentSession,
  locale: Locale,
  names: AgentNames,
  look: (pending: Pending) => { label: string; color: string },
): AgentLayerState {
  const now = Date.now();
  const pending = session.confirm?.queue[0];
  return {
    mode: session.mode,
    draft: session.draft,
    sentence: session.sentence,
    options: session.thread.question?.options ?? [],
    undo: session.undo
      ? {
          left: undoLeft(session.undo, now),
          frozen: session.undo.runningSince === null,
        }
      : null,
    confirm:
      session.confirm && pending
        ? {
            key: `${pending.kind}:${pending.key}`,
            ...look(pending),
            bornAt: session.confirm.bornAt,
            accessibility: confirmDropA11y(
              locale,
              confirmQuestion(locale, pending, names),
            ),
          }
        : null,
  };
}

/** Les noms que l'agent dit : un produit dans la langue de l'app, une recette par son titre. */
export function agentNames(
  locale: Locale,
  catalog: readonly {
    key: string;
    name: { fr: string; en: string };
    short?: { fr: string; en: string };
  }[],
  recipes: readonly { key: string; title: string }[],
): AgentNames {
  return {
    product: (key) => {
      const product = catalog.find((p) => p.key === key);
      return product ? (product.short?.[locale] ?? product.name[locale]) : key;
    },
    recipe: (key) => recipes.find((r) => r.key === key)?.title ?? key,
  };
}
