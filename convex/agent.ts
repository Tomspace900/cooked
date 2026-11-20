import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { validateRecipe } from "../src/features/dish/logic/validateRecipe";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, mutation } from "./_generated/server";
import { budgetOf, isCutOff } from "./agent/cost";
import { ModelError, structured } from "./agent/gemini";
import { partsOf, recipeSystemOf, systemOf, todayOf } from "./agent/prompt";
import {
  RECIPE_INSTRUCTIONS,
  type RecipeFields,
  recipeOf,
  recipeSchema,
} from "./agent/recipe";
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
/** Écrire une recette prend plus longtemps : le bandeau dit ce que l'agent fait pendant ce temps (D-088). */
const RECIPE_DEADLINE_MS = 55_000;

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
    /** Créé sur le téléphone : la même phrase reçue deux fois ne s'exécute qu'une fois. */
    requestId: v.string(),
  },
  handler: async (ctx, args): Promise<AskResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("signedOut");
    if (
      await ctx.runQuery(internal.agent.tools.requestDone, {
        requestId: args.requestId,
      })
    )
      return { ok: false, reason: "failed" };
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
        {
          userId,
          locale: args.locale,
          actions: reply.actions,
          requestId: args.requestId,
        },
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

/** Ce que l'app reçoit d'une recette écrite ou corrigée. */
export type RecipeResult =
  | {
      ok: true;
      actionId: Id<"agentActions">;
      recipe: RecipeFields;
      /** Les ingrédients secondaires qu'une correction a ajoutés. */
      added: string[];
      /** Les ingrédients mis sur la liste. */
      listed: string[];
      /** Le titre de la recette dont elle est une variante (D-105). */
      variantOf: string | null;
    }
  | { ok: false; reason: "budget" | "failed" | "server" };

/**
 * Le second appel d'une recette (D-085) : après l'intention (`ask` rend `writeRecipe` ou `editRecipe` et le titre
 * que le bandeau dit), le modèle écrit la recette entière au format D-064. Garde-fous : zod, `validateRecipe` et
 * `validateProduct` pour les produits qui manquaient, un seul nouvel essai. Puis la recette et ses produits sont
 * enregistrés dans le journal de la goutte de retour.
 */
export const recipe = action({
  args: {
    kind: v.union(v.literal("write"), v.literal("edit")),
    /** Ce qui a été demandé : la recette à écrire, ou la correction. */
    request: v.string(),
    /** La recette à corriger. */
    key: v.union(v.string(), v.null()),
    locale: v.union(v.literal("fr"), v.literal("en")),
    /** Créé sur le téléphone : la même recette demandée deux fois ne s'écrit qu'une fois. */
    requestId: v.string(),
    /** Mettre aussi sur la liste ce qui manque chez toi. */
    listMissing: v.boolean(),
    /** La recette dont la nouvelle est une variante (D-105), donnée par le premier appel. */
    variantOf: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args): Promise<RecipeResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("signedOut");
    if (
      await ctx.runQuery(internal.agent.tools.requestDone, {
        requestId: args.requestId,
      })
    )
      return { ok: false, reason: "failed" };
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
    const current = await ctx.runQuery(internal.agent.tools.recipeContext, {
      userId,
      key: args.kind === "edit" ? args.key : null,
    });
    if (args.kind === "edit" && !current.recipe)
      return { ok: false, reason: "failed" };
    const known = new Set(data.products.map((p) => p.key));
    const text =
      args.kind === "write"
        ? `Write this recipe: ${args.request}\nApp language: ${args.locale}.`
        : `Change this recipe: ${args.request}\nKeep its key, its language and everything that is not asked. The recipe:\n${JSON.stringify(current.recipe)}`;
    try {
      const draft = await askWithRetry(
        structured({ model, apiKey, thinking: "low" }),
        {
          system: recipeSystemOf(RECIPE_INSTRUCTIONS, data.products),
          parts: [{ type: "text", text }],
          schema: modelSchema(recipeSchema),
          deadlineAt: now + RECIPE_DEADLINE_MS,
        },
        recipeSchema,
        (value) => {
          const fields = recipeOf(value);
          const keys = new Set([
            ...known,
            ...value.newProducts.map((p) => p.key),
          ]);
          return [
            ...validateRecipe(fields, keys),
            ...value.newProducts.flatMap((p) =>
              draftProblems([{ type: "have", product: p.key, newProduct: p }]),
            ),
            ...(args.kind === "edit" && fields.key !== args.key
              ? [`key must stay ${args.key}`]
              : []),
          ];
        },
        async ({ result, value, error }) => {
          await ctx.runMutation(internal.agent.calls.record, {
            userId,
            model,
            purpose: "recipe",
            intent: value ? args.kind : "",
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
      if (!draft) return { ok: false, reason: "failed" };
      const fields = recipeOf(draft);
      const saved: {
        actionId: Id<"agentActions">;
        key: string;
        added: string[];
        listed: string[];
        variantOf: string | null;
      } = await ctx.runMutation(internal.agent.tools.saveRecipe, {
        userId,
        kind: args.kind,
        recipe: fields,
        newProducts: draft.newProducts,
        requestId: args.requestId,
        listMissing: args.listMissing,
        locale: args.locale,
        variantOf: args.variantOf,
      });
      return {
        ok: true,
        actionId: saved.actionId,
        recipe: { ...fields, key: saved.key },
        added: saved.added,
        listed: saved.listed,
        variantOf: saved.variantOf,
      };
    } catch (error) {
      if (error instanceof ModelError) return { ok: false, reason: "server" };
      throw error;
    }
  },
});
