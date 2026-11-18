import { normalize } from "@/features/fridge/logic/matcher";

/**
 * Le pré-filtre local (D-084, D-093) : les quelques mots que l'app comprend seule, sans appeler le modèle. Tout le
 * reste, même un mot seul, part à l'agent ; hors ligne, rien ne part (Thomas, 2026-11-18) : un produit s'ajoute
 * alors par une goutte de suggestion. Fonction pure, en français et en anglais. Il lit aussi la transcription du
 * téléphone pour la voix (D-095).
 */
export type Prefiltered =
  | { kind: "empty" }
  /** « oui », « vas-y » : seulement quand une goutte de confirmation attend (D-081). */
  | { kind: "yes" }
  /** « non », « garde » : seulement quand une goutte de confirmation attend. */
  | { kind: "no" }
  /** « annule » : seulement tant que la goutte de retour est là (D-082). */
  | { kind: "undo" }
  /** Une des réponses proposées par la question en attente (D-093). */
  | { kind: "answer"; option: string }
  /** Tout le reste part au modèle ; hors ligne, il est refusé et reste dans le champ. */
  | { kind: "sentence"; text: string };

export type PrefilterContext = {
  /** Une goutte de confirmation attend son geste. */
  confirming: boolean;
  /** La goutte de retour est là. */
  undoable: boolean;
  /** Les réponses proposées par la question de l'agent qui attend, sinon rien. */
  options: readonly string[] | null;
};

/** Sans casse, sans accents, sans ponctuation de bord ni espaces doublés. */
function clean(text: string): string {
  return normalize(text)
    .replace(/[.!?,;:…«»"]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const YES = [
  "oui",
  "ouais",
  "vas-y",
  "vas y",
  "ok",
  "d'accord",
  "d’accord",
  "supprime",
  "yes",
  "yep",
  "sure",
  "go",
  "go ahead",
  "do it",
  "delete it",
].map(clean);
const NO = [
  "non",
  "nan",
  "garde",
  "garde-le",
  "garde la",
  "garde-la",
  "laisse",
  "no",
  "nope",
  "keep",
  "keep it",
].map(clean);
const UNDO = [
  "annule",
  "annuler",
  "annule ca",
  "annule tout",
  "laisse tomber",
  "undo",
  "cancel",
  "cancel that",
  "never mind",
  "nevermind",
].map(clean);

export function prefilter(input: string, ctx: PrefilterContext): Prefiltered {
  const text = clean(input);
  if (!text) return { kind: "empty" };
  if (ctx.confirming && YES.includes(text)) return { kind: "yes" };
  if (ctx.confirming && NO.includes(text)) return { kind: "no" };
  if (ctx.undoable && UNDO.includes(text)) return { kind: "undo" };
  const option = ctx.options?.find((o) => clean(o) === text);
  if (option) return { kind: "answer", option };
  return { kind: "sentence", text: input.trim() };
}
