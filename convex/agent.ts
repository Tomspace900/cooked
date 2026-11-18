import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, mutation } from "./_generated/server";
import { budgetOf, isCutOff } from "./agent/cost";
import { ModelError, structured } from "./agent/gemini";
import { partsOf, systemOf, todayOf } from "./agent/prompt";
import { askWithRetry } from "./agent/retry";
import { type AgentAction, modelSchema, replySchema } from "./agent/schemas";
import {
  confirmDeletion,
  draftProblems,
  type Execution,
  keepDeletion,
  pendingValidator,
  undoAction,
} from "./agent/tools";
import { requireUser } from "./items";

const thread = v.object({
  turns: v.array(
    v.object({
      by: v.union(v.literal("you"), v.literal("agent")),
      text: v.string(),
    }),
  ),
  question: v.union(
    v.object({ text: v.string(), options: v.array(v.string()) }),
    v.null(),
  ),
});

/**
 * Le temps que l'agent se donne pour comprendre une phrase, nouvel essai compris (D-078) : au-delà, le bandeau dit
 * l'échec. L'app attend un peu plus longtemps, pour ne jamais lâcher une phrase que le serveur exécuterait ensuite.
 */
const REPLY_DEADLINE_MS = 25_000;

/** Ce que l'app reçoit : les actions comprises, ou pourquoi il n'y en a pas (D-092 : ces refus sont des erreurs). */
export type AskResult =
  | ({ ok: true; actions: AgentAction[] } & Execution)
  | { ok: false; reason: "budget" | "failed" | "server" };

function isoDay(at: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at));
}

/**
 * L'agent (D-078) : une phrase tapée ou dite, le contexte de l'écran, et le fil de l'échange. Vérifie le plafond
 * du mois (D-079), appelle Gemini en sortie structurée, valide la réponse (un seul nouvel essai), note chaque
 * appel dans `agentCalls`, puis exécute les actions par les outils (`agent/tools`) : les suppressions attendent leur
 * goutte de confirmation (D-081).
 */
export const ask = action({
  args: {
    text: v.union(v.string(), v.null()),
    /** L'audio brut de la voix, en base64 (D-087) : jamais la transcription du téléphone. */
    audio: v.union(
      v.object({ data: v.string(), mimeType: v.string() }),
      v.null(),
    ),
    locale: v.union(v.literal("fr"), v.literal("en")),
    screen: v.union(v.literal("dish"), v.literal("home"), v.literal("store")),
    centerRecipe: v.union(v.string(), v.null()),
    thread: v.union(thread, v.null()),
  },
  handler: async (ctx, args): Promise<AskResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("signedOut");
    const message = args.audio
      ? { audio: args.audio.data, mimeType: args.audio.mimeType }
      : args.text?.trim()
        ? { text: args.text.trim() }
        : null;
    if (!message) return { ok: false, reason: "failed" };

    const now = Date.now();
    const spent = await ctx.runQuery(internal.agent.calls.spentThisMonth, {
      at: now,
    });
    if (isCutOff(spent, budgetOf(process.env.AGENT_BUDGET_EUR)))
      return { ok: false, reason: "budget" };

    const model = process.env.AGENT_MODEL;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!model || !apiKey) return { ok: false, reason: "server" };

    const data = await ctx.runQuery(internal.agent.calls.context, { userId });
    const parts = partsOf(
      {
        locale: args.locale,
        today: todayOf(now),
        screen: args.screen,
        centerRecipe: args.centerRecipe,
        products: data.products,
        recipes: data.recipes,
        items: data.items.map((item) => ({
          product: item.product,
          state: item.state,
          expiresOn: item.expiresAt === null ? null : isoDay(item.expiresAt),
        })),
        thread: args.thread,
      },
      message,
    );
    try {
      const reply = await askWithRetry(
        structured({ model, apiKey, thinking: "low" }),
        {
          system: systemOf(data.products),
          parts,
          schema: modelSchema(replySchema),
          deadlineAt: now + REPLY_DEADLINE_MS,
        },
        replySchema,
        (value) => draftProblems(value.actions),
        async ({ result, value, error }) => {
          await ctx.runMutation(internal.agent.calls.record, {
            userId,
            model,
            purpose: "reply",
            intent: value?.actions.map((a) => a.type).join(",") ?? "",
            usage: result?.usage ?? {
              inputTokens: 0,
              cachedTokens: 0,
              audioTokens: 0,
              outputTokens: 0,
              thoughtTokens: 0,
            },
            latencyMs: result?.latencyMs ?? 0,
            error,
          });
        },
      );
      if (!reply) return { ok: false, reason: "failed" };
      const execution: Execution = await ctx.runMutation(
        internal.agent.tools.execute,
        { userId, locale: args.locale, actions: reply.actions },
      );
      return { ok: true, actions: reply.actions, ...execution };
    } catch (error) {
      if (error instanceof ModelError) return { ok: false, reason: "server" };
      throw error;
    }
  },
});

/** Toucher ou jeter la goutte de confirmation, ou dire « oui » : la suppression se fait (D-081). */
export const confirm = mutation({
  args: { actionId: v.id("agentActions"), deletion: pendingValidator },
  handler: async (ctx, { actionId, deletion }) =>
    confirmDeletion(ctx, await requireUser(ctx), actionId, deletion),
});

/** Toucher dehors, toucher l'agent, le fermer, dire « non » : on garde, définitivement (D-094). */
export const keep = mutation({
  args: { actionId: v.id("agentActions"), deletion: pendingValidator },
  handler: async (ctx, { actionId, deletion }) => {
    await keepDeletion(ctx, await requireUser(ctx), actionId, deletion);
    return null;
  },
});

/** La goutte de retour, ou « annule » : défait toute la phrase (D-082). */
export const undo = mutation({
  args: { actionId: v.id("agentActions") },
  handler: async (ctx, { actionId }) =>
    undoAction(ctx, await requireUser(ctx), actionId),
});
