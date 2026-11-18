import type { z } from "zod";
import {
  ATTEMPT_MIN_MS,
  type CallModel,
  type ModelInput,
  type ModelResult,
} from "./gemini";
import { parseReply } from "./schemas";

/** Un appel au modèle et ce qu'il a donné : de quoi le noter dans `agentCalls`. */
export type Attempt<T> = {
  result: ModelResult | null;
  /** La réponse validée, `null` si elle a été refusée. */
  value: T | null;
  /** Pourquoi la réponse a été refusée (schéma, règle métier, fournisseur), `null` si elle a servi. */
  error: string | null;
};

/**
 * Un appel, et **un seul nouvel essai** si la réponse est refusée (D-078) : JSON incomplet, hors schéma, ou une
 * règle métier qui échoue (`check`, qui rend les problèmes en anglais). Le second appel reçoit l'erreur. Une erreur
 * du fournisseur (`ModelError`) remonte telle quelle, après avoir été notée.
 */
export async function askWithRetry<T>(
  call: CallModel,
  input: ModelInput,
  schema: z.ZodType<T>,
  check: (value: T) => string[],
  onAttempt: (attempt: Attempt<T>) => Promise<void>,
): Promise<T | null> {
  const once = async (
    parts: ModelInput["parts"],
  ): Promise<{
    value: T | null;
    error: string | null;
    text: string | null;
  }> => {
    let result: ModelResult;
    try {
      result = await call({ ...input, parts });
    } catch (error) {
      await onAttempt({ result: null, value: null, error: String(error) });
      throw error;
    }
    const parsed = parseReply(schema, result.text);
    const problems = parsed.ok ? check(parsed.value) : [];
    const error = !parsed.ok
      ? result.complete
        ? parsed.error
        : `the answer was cut off (${parsed.error})`
      : problems.length
        ? problems.join("; ")
        : null;
    const value = parsed.ok && !error ? parsed.value : null;
    await onAttempt({ result, value, error });
    return { value, error, text: result.text };
  };

  const first = await once(input.parts);
  if (!first.error) return first.value;
  // Plus assez de temps avant l'échéance de la phrase : le bandeau le dit plutôt que de faire attendre.
  if (input.deadlineAt - Date.now() < ATTEMPT_MIN_MS) return null;
  const second = await once([
    ...input.parts,
    {
      type: "text",
      text: `Your previous answer was rejected: ${first.error}.\nPrevious answer: ${first.text ?? "(none)"}\nAnswer again, complete and following the schema.`,
    },
  ]);
  return second.value;
}
