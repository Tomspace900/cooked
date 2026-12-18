import type { Usage } from "./cost";

/**
 * L'appel au modèle (D-077, D-078) : Gemini seul, par l'API Interactions, en sortie structurée. Pas d'adaptateur
 * pour un autre fournisseur tant qu'il ne sert à rien ; `CallModel` permet de le simuler en Jest.
 *
 * API lue sur ai.google.dev le 2026-11-18 : `POST /v1beta/interactions`, révision `2026-05-20`. La réponse est
 * stockée nulle part chez Google (`store: false`), et rien n'est écrit dans son cache implicite (D-185).
 */

/** Un morceau de l'entrée : du texte, ou l'audio brut de la voix (D-087), en base64. */
export type Part =
  | { type: "text"; text: string }
  | { type: "audio"; data: string; mime_type: string };

export type ModelInput = {
  /** Les consignes, stables d'un appel à l'autre : en tête, pour le cache implicite de Gemini. */
  system: string;
  parts: Part[];
  /** Le JSON Schema de la réponse (`modelSchema`). */
  schema: Record<string, unknown>;
  /** L'heure (ms epoch) après laquelle l'appel est abandonné : l'agent ne réfléchit pas des minutes. */
  deadlineAt: number;
};

export type ModelResult = {
  /** Le texte JSON rendu, `null` s'il n'y en a pas. */
  text: string | null;
  usage: Usage;
  /** Faux si le modèle s'est arrêté avant la fin (troncature) : la réponse peut être incomplète malgré un 200. */
  complete: boolean;
  latencyMs: number;
};

export type CallModel = (input: ModelInput) => Promise<ModelResult>;

/** Une erreur du fournisseur (réseau, clé, quota) : elle n'appelle pas de nouvel essai. */
export class ModelError extends Error {}

const ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
/** Erreurs passagères du fournisseur (surcharge, limite, panne brève), rejouées une fois. */
const TRANSIENT = [429, 500, 503];
const TRANSIENT_WAIT_MS = 800;
/** Le temps qu'il faut au moins laisser à un appel pour qu'il vaille la peine d'être tenté. */
export const ATTEMPT_MIN_MS = 6000;

type InteractionReply = {
  status?: string;
  steps?: {
    type?: string;
    content?: { type?: string; text?: string }[];
  }[];
  usage?: {
    total_input_tokens?: number;
    total_cached_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    input_tokens_by_modality?: { modality?: string; tokens?: number }[];
  };
};

/** Lit une réponse de l'API Interactions : le texte des sorties du modèle et les jetons comptés. */
export function readInteraction(
  reply: InteractionReply,
): Omit<ModelResult, "latencyMs"> {
  const texts = (reply.steps ?? [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .filter((content) => content.type === "text")
    .map((content) => content.text ?? "");
  const usage = reply.usage ?? {};
  return {
    text: texts.length ? texts.join("") : null,
    complete: reply.status === "completed",
    usage: {
      inputTokens: usage.total_input_tokens ?? 0,
      cachedTokens: usage.total_cached_tokens ?? 0,
      audioTokens: (usage.input_tokens_by_modality ?? [])
        .filter((m) => m.modality === "audio")
        .reduce((sum, m) => sum + (m.tokens ?? 0), 0),
      outputTokens: usage.total_output_tokens ?? 0,
      thoughtTokens: usage.total_thought_tokens ?? 0,
    },
  };
}

/** `structured()` pour Gemini : réflexion `low` partout (D-077), le modèle et la clé venant de Convex. */
export function structured(options: {
  model: string;
  apiKey: string;
  thinking: "low" | "medium" | "high";
}): CallModel {
  const send = (input: ModelInput) =>
    fetch(ENDPOINT, {
      signal: AbortSignal.timeout(Math.max(1, input.deadlineAt - Date.now())),
      method: "POST",
      headers: {
        "x-goog-api-key": options.apiKey,
        "Content-Type": "application/json",
        "Api-Revision": API_REVISION,
      },
      body: JSON.stringify({
        model: options.model,
        system_instruction: input.system,
        input: input.parts,
        generation_config: { thinking_level: options.thinking },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: input.schema,
        },
        store: false,
        // Chaque appel est unique : le cache implicite n'est jamais relu, et ses écritures coûtent 1,25× l'entrée
        // à partir du 12/01/2027 (D-185). Les lectures restent permises.
        cache_control: { mode: "off" },
      }),
    });
  return async (input) => {
    const startedAt = Date.now();
    let response: Response;
    try {
      response = await send(input);
      // Gemini débordé (« high demand ») ou passager : une seconde chance, courte, avant de le dire au bandeau.
      if (
        TRANSIENT.includes(response.status) &&
        input.deadlineAt - Date.now() > ATTEMPT_MIN_MS
      ) {
        await new Promise((resolve) => setTimeout(resolve, TRANSIENT_WAIT_MS));
        response = await send(input);
      }
    } catch (error) {
      throw new ModelError(`network: ${String(error)}`);
    }
    if (!response.ok)
      throw new ModelError(
        `http ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    const reply = (await response.json()) as InteractionReply;
    return { ...readInteraction(reply), latencyMs: Date.now() - startedAt };
  };
}
