import { type Locale, translate } from "@/i18n/translate";

/**
 * L'équivalent accessible des gestes de l'agent et de ses gouttes (D-059) : chaque geste a une action nommée pour
 * TalkBack. Vérifié par test : chaque geste a son action, chaque libellé existe en fr et en.
 */
export const AGENT_GESTURES = {
  /** Toucher l'agent = écrire ; maintenir = parler (D-087). */
  agent: { touch: "activate", hold: "talk" },
  /** Toucher une goutte de réponse = répondre (D-080). */
  answerDrop: { touch: "activate" },
  /** Toucher ou jeter = supprimer ; toucher dehors ou l'agent = garder ; maintenir = dire ce qu'elle fera (D-081). */
  confirmDrop: {
    touch: "delete",
    throw: "delete",
    touchOutside: "keep",
    touchAgent: "keep",
    hold: "details",
  },
  /** Toucher la goutte de retour = annuler la dernière action de l'agent (D-082). */
  undoDrop: { touch: "activate" },
} as const;

export type AgentA11yAction =
  | "activate"
  | "talk"
  | "delete"
  | "keep"
  | "details";

export type AgentA11yElement = {
  label: string;
  actions: { name: AgentA11yAction; label: string }[];
};

export function agentA11y(locale: Locale): AgentA11yElement {
  const label = translate(locale, "a11y.agent.open");
  return {
    label,
    actions: [
      { name: "activate", label },
      { name: "talk", label: translate(locale, "a11y.action.talk") },
    ],
  };
}

export function answerDropA11y(
  locale: Locale,
  option: string,
): AgentA11yElement {
  const label = translate(locale, "a11y.answerDrop", { option });
  return { label, actions: [{ name: "activate", label }] };
}

export function confirmDropA11y(
  locale: Locale,
  question: string,
): AgentA11yElement {
  return {
    label: translate(locale, "a11y.confirmDrop", { question }),
    actions: [
      { name: "delete", label: translate(locale, "a11y.action.delete") },
      { name: "keep", label: translate(locale, "a11y.action.keep") },
      { name: "details", label: translate(locale, "a11y.action.details") },
    ],
  };
}

export function undoDropA11y(locale: Locale): AgentA11yElement {
  const label = translate(locale, "a11y.undoDrop");
  return { label, actions: [{ name: "activate", label }] };
}
