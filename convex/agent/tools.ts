import { ConvexError, v } from "convex/values";
import {
  linkedFields,
  unlinkedFields,
} from "../../src/features/dish/logic/variants";
import type { Row, Why } from "../../src/features/fridge/logic/rows";
import { shelfDaysOf } from "../../src/features/fridge/logic/shelfLife";
import { validateProduct } from "../../src/features/fridge/logic/validateProduct";
import type { Doc, Id } from "../_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { MAX_ROWS } from "../demo";
import { dropEphemeral } from "../ephemeral";
import { rowFromDoc, rowOf, rowsOf, traceAt, writeRow } from "../itemRows";
import { type FinishDraft, leftoverProblems } from "./finish";
import {
  type Change,
  type Effect,
  type ItemWrite,
  itemWritesFor,
  reexpire,
  type Table,
  undoStep,
} from "./plan";
import type { AgentAction, LeftoverDraft, ProductDraft } from "./schemas";

const DAY_MS = 86_400_000;

/**
 * Les outils de l'agent (D-062, D-081) : des mutations internes qui appliquent les actions validées, notent l'état
 * d'avant de chaque document dans `agentActions` (D-082), et mettent les suppressions en attente de leur goutte de
 * confirmation. Aucun outil ne touche à un minuteur (D-062).
 */

/** Ce que l'app reçoit d'une phrase exécutée. */
export type Execution = {
  actionId: Id<"agentActions"> | null;
  effects: Effect[];
  /** Les suppressions qui attendent leur goutte, dans l'ordre (D-081). */
  pending: { kind: "product" | "recipe"; key: string }[];
  /** Les suppressions refusées : un produit qu'une recette utilise (D-081). */
  refused: { product: string; recipes: string[] }[];
  /** Chaque ligne touchée, telle qu'elle est après (`null` : sortie) : la matière la montre (bulle qui part, arrive). */
  items: Touched[];
};

/** Une ligne touchée par l'agent (D-164), repérée par son produit. */
export type Touched = { catalogKey: string; row: Row | null };

/** Les lignes touchées, relues après les écritures. */
async function touchedItems(
  ctx: MutationCtx,
  userId: Id<"users">,
  changes: readonly Change[],
): Promise<Touched[]> {
  return await Promise.all(
    changes
      .filter((c) => c.table === "items")
      .map(async ({ key }) => {
        const doc = await rowOf(ctx, userId, key);
        return { catalogKey: key, row: doc ? rowFromDoc(doc) : null };
      }),
  );
}

const strip = <T extends { _id: unknown; _creationTime: unknown }>(doc: T) => {
  const { _id, _creationTime, ...rest } = doc;
  return rest;
};

/** Le journal d'une phrase : l'état d'avant d'un document n'est pris qu'à sa première écriture. */
function journal(already: readonly Change[] = []) {
  const changes: Change[] = [...already];
  return {
    changes,
    note(table: Table, key: string, before: unknown) {
      if (changes.some((c) => c.table === table && c.key === key)) return;
      changes.push({ table, key, before });
    },
  };
}

/** Une demande déjà écrite : la même, reçue deux fois, n'écrit qu'une fois. */
async function doneRequest(ctx: QueryCtx, requestId: string) {
  return await ctx.db
    .query("agentActions")
    .withIndex("by_requestId", (q) => q.eq("requestId", requestId))
    .first();
}

/** Une demande déjà écrite (pour l'action, avant d'appeler le modèle). */
export const requestDone = internalQuery({
  args: { requestId: v.string() },
  handler: async (ctx, { requestId }) =>
    (await doneRequest(ctx, requestId)) !== null,
});

async function rowsNow(ctx: MutationCtx, userId: Id<"users">) {
  return (await rowsOf(ctx, userId)).map(rowFromDoc);
}

async function productByKey(ctx: MutationCtx, key: string) {
  return await ctx.db
    .query("products")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

async function recipeByKey(ctx: MutationCtx, userId: Id<"users">, key: string) {
  return await ctx.db
    .query("recipes")
    .withIndex("by_userId_and_key", (q) =>
      q.eq("userId", userId).eq("key", key),
    )
    .unique();
}

/** Les recettes du compte qui utilisent un produit : il ne se supprime pas (D-081). */
async function recipesUsing(
  ctx: MutationCtx,
  userId: Id<"users">,
  key: string,
): Promise<string[]> {
  const recipes = await ctx.db
    .query("recipes")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .take(MAX_ROWS);
  return recipes
    .filter((r) => r.ingredients.some((i) => i.catalogKey === key))
    .map((r) => r.title);
}

/** Les clés qui sont des accompagnements connus (D-137, D-145), sans doublon ni la base elle-même, dans l'ordre. */
async function sidesAmong(
  ctx: MutationCtx,
  keys: readonly string[],
  base: string,
): Promise<string[]> {
  const unique = [...new Set(keys)].filter((key) => key !== base);
  const roles = await Promise.all(
    unique.map(async (key) => (await productByKey(ctx, key))?.role),
  );
  return unique.filter((_, i) => roles[i] !== undefined && roles[i] !== "base");
}

/** Un produit que l'agent a complété (D-086) : `validateProduct` en garde-fou, une clé qui n'existe pas encore. */
export function productFromDraft(
  draft: ProductDraft,
): Omit<Doc<"products">, "_id" | "_creationTime" | "updatedAt"> {
  return {
    key: draft.key,
    aisle: draft.aisle,
    place: draft.place,
    color: draft.color,
    name: { fr: draft.nameFr, en: draft.nameEn },
    keywords: { fr: draft.keywordsFr, en: draft.keywordsEn },
    ...(draft.isReserve ? { isReserve: true } : {}),
    ...(draft.staple ? { staple: true } : {}),
    ...(draft.shelfLifeDays === null
      ? {}
      : { shelfLifeDays: draft.shelfLifeDays }),
  };
}

/**
 * Un produit renommé (D-083) : son nom, et le nom court de sa bulle. Un nom court ancien ne survit pas à un
 * renommage : sans nom court donné, la bulle prend le nouveau nom (« Avoine » restait sur le lait d'avoine).
 */
export function renamed(
  product: Pick<Doc<"products">, "name" | "short">,
  change: {
    nameFr: string | null;
    nameEn: string | null;
    shortFr: string | null;
    shortEn: string | null;
  },
): Partial<Pick<Doc<"products">, "name" | "short">> {
  const touched =
    change.nameFr !== null ||
    change.nameEn !== null ||
    change.shortFr !== null ||
    change.shortEn !== null;
  if (!touched) return {};
  const name = {
    fr: change.nameFr ?? product.name.fr,
    en: change.nameEn ?? product.name.en,
  };
  const shortOf = (locale: "fr" | "en") =>
    (locale === "fr" ? change.shortFr : change.shortEn) ??
    ((locale === "fr" ? change.nameFr : change.nameEn) !== null
      ? name[locale]
      : (product.short?.[locale] ?? name[locale]));
  return { name, short: { fr: shortOf("fr"), en: shortOf("en") } };
}

/** Les problèmes d'une réponse, au-delà du schéma : de quoi demander au modèle un nouvel essai (D-078). */
export function draftProblems(actions: readonly AgentAction[]): string[] {
  return actions.flatMap((action) => {
    if (
      (action.type === "linkVariant" || action.type === "unlinkVariant") &&
      action.recipe === action.variant
    )
      return [`${action.type}: a recipe is not its own variant`];
    if (action.type === "leftover") return leftoverProblems(action.leftover);
    if (
      (action.type !== "toBuy" && action.type !== "have") ||
      !action.newProduct
    )
      return [];
    const draft = action.newProduct;
    return [
      ...(action.product === draft.key
        ? []
        : [`product must be newProduct.key (${draft.key})`]),
      ...validateProduct(productFromDraft(draft)).map(
        (problem) => `newProduct ${draft.key}: ${problem}`,
      ),
    ];
  });
}

/** Une clé du journal pour une trace (D-168) ou une cuisine (D-170) : `<clé>@<heure>`. */
const atKey = (key: string, at: number) => `${key}@${at}`;

/**
 * Applique des écritures d'items (D-164) l'une après l'autre (deux écritures peuvent viser le même produit), et
 * note dans le journal la ligne d'avant, la trace créée ou retirée (D-082, D-168).
 */
async function writeItems(
  ctx: MutationCtx,
  userId: Id<"users">,
  writes: readonly ItemWrite[],
  now: number,
  note: (table: Table, key: string, before: unknown) => void,
) {
  // Exception au style (`forEach`) : chaque écriture voit la ligne laissée par la précédente.
  for (const write of writes) {
    const change = await writeRow(
      ctx,
      userId,
      write.catalogKey,
      write.intent,
      now,
    );
    note(
      "items",
      write.catalogKey,
      change.before ? { userId, ...change.before } : null,
    );
    if (change.traced)
      note("itemHistory", atKey(write.catalogKey, change.traced.endedAt), null);
    if (change.untraced)
      note("itemHistory", atKey(write.catalogKey, change.untraced.endedAt), {
        userId,
        ...change.untraced,
      });
  }
}

const pendingKind = v.union(v.literal("product"), v.literal("recipe"));

/**
 * Exécute les actions d'une phrase, dans l'ordre : produits nouveaux ou corrigés, items, puis les suppressions
 * mises en attente. Les réponses (`answer`, `ask`) et les recettes (étape 5) ne passent pas par ici.
 */
export const execute = internalMutation({
  args: {
    userId: v.id("users"),
    locale: v.union(v.literal("fr"), v.literal("en")),
    /** Validées par zod dans l'action `agent:ask` (D-078). */
    actions: v.array(v.any()),
    requestId: v.string(),
  },
  handler: async (ctx, { userId, actions, requestId }): Promise<Execution> => {
    const done = await doneRequest(ctx, requestId);
    if (done)
      return {
        actionId: done._id,
        effects: [],
        pending: [],
        refused: [],
        items: [],
      };
    const now = Date.now();
    const log = journal();
    const effects: Effect[] = [];
    const pending: Execution["pending"] = [];
    const refused: Execution["refused"] = [];
    // Exception au style (`forEach`) : les actions s'appliquent l'une après l'autre, chacune voit l'état laissé
    // par la précédente (« j'ai fini la crème et rachète-en »).
    for (const action of actions as AgentAction[]) {
      // Un produit inconnu arrive complété dans l'action (D-097) : il naît avant son item.
      if (
        (action.type === "toBuy" || action.type === "have") &&
        action.newProduct
      ) {
        const existing = await productByKey(ctx, action.newProduct.key);
        if (!existing) {
          log.note("products", action.newProduct.key, null);
          await ctx.db.insert("products", {
            ...productFromDraft(action.newProduct),
            updatedAt: now,
          });
        }
      }
      // Un plat fait maison, hors de l'app : un reste, comme à la fin d'une cuisine (D-161).
      if (action.type === "leftover") {
        const stored = await storeLeftover(
          ctx,
          userId,
          log.note,
          action.leftover,
          {
            short: { fr: action.shortFr, en: action.shortEn },
            portions: Math.max(1, Math.round(action.portions)),
            leftoverOf: null,
            why: { source: "told", at: now },
            now,
          },
        );
        effects.push({
          kind: "leftover",
          product: stored.product,
          short: { fr: action.shortFr, en: action.shortEn },
          portions: Math.max(1, Math.round(action.portions)),
        });
        continue;
      }
      // « C'est plutôt 12 min » sur une étape d'assemblage : la préparation du produit, pour toujours (D-140).
      if (action.type === "prepTimer") {
        const product = await productByKey(ctx, action.product);
        const preps = product?.preps;
        const prep = preps?.find((p) => p.key === action.prep) ?? preps?.[0];
        const timed = prep?.steps.findLastIndex((step) => step.timerSec > 0);
        if (product && preps && prep && timed !== undefined && timed >= 0) {
          const seconds = Math.max(1, Math.round(action.timerSec));
          log.note("products", product.key, strip(product));
          await ctx.db.patch("products", product._id, {
            preps: preps.map((p) =>
              p.key !== prep.key
                ? p
                : {
                    ...p,
                    steps: p.steps.map((step, i) =>
                      i === timed ? { ...step, timerSec: seconds } : step,
                    ),
                  },
            ),
            updatedAt: now,
          });
          effects.push({
            kind: "product",
            product: product.key,
            place: null,
            shelfLifeDays: null,
            name: null,
          });
        }
        continue;
      }
      if (action.type === "updateProduct" || action.type === "setExpiry") {
        const product = await productByKey(ctx, action.product);
        if (product) {
          // Les accords d'une base ne nomment que des accompagnements connus (D-137) : le reste est ignoré.
          const pairs =
            action.type === "updateProduct" &&
            action.pairsWith !== null &&
            product.role === "base"
              ? await sidesAmong(ctx, action.pairsWith, product.key)
              : null;
          const patch =
            action.type === "setExpiry"
              ? action.shelfLifeDays === null
                ? {}
                : { shelfLifeDays: action.shelfLifeDays }
              : {
                  ...(action.aisle === null ? {} : { aisle: action.aisle }),
                  ...(action.place === null ? {} : { place: action.place }),
                  ...(action.color === null ? {} : { color: action.color }),
                  ...(action.shelfLifeDays === null
                    ? {}
                    : { shelfLifeDays: action.shelfLifeDays }),
                  ...(action.openedShelfLifeDays === null
                    ? {}
                    : { openedShelfLifeDays: action.openedShelfLifeDays }),
                  ...(action.openedPlace === null
                    ? {}
                    : { openedPlace: action.openedPlace }),
                  ...(action.staple === null ? {} : { staple: action.staple }),
                  ...(pairs === null ? {} : { pairsWith: pairs }),
                  ...renamed(product, action),
                };
          if (Object.keys(patch).length) {
            log.note("products", product.key, strip(product));
            await ctx.db.patch("products", product._id, {
              ...patch,
              updatedAt: now,
            });
            effects.push({
              kind: "product",
              product: product.key,
              place: "place" in patch ? (patch.place ?? null) : null,
              shelfLifeDays:
                "shelfLifeDays" in patch ? (patch.shelfLifeDays ?? null) : null,
              name: "name" in patch ? (patch.name ?? null) : null,
            });
            // Sa conservation a changé : l'échéance de ses items chez toi suit, sauf une date dite (D-097).
            const oldDays = shelfDaysOf(product.aisle, product);
            const newDays = shelfDaysOf(
              "aisle" in patch && patch.aisle ? patch.aisle : product.aisle,
              {
                shelfLifeDays:
                  "shelfLifeDays" in patch
                    ? patch.shelfLifeDays
                    : product.shelfLifeDays,
              },
            );
            const home = (await rowOf(ctx, userId, product.key))?.home;
            const redated = home
              ? [reexpire(home, oldDays, newDays)].flatMap((expiresAt) =>
                  expiresAt === null ? [] : [{ expiresAt }],
                )
              : [];
            await writeItems(
              ctx,
              userId,
              redated.map(({ expiresAt }) => ({
                catalogKey: product.key,
                intent: {
                  kind: "setExpiry" as const,
                  ...(expiresAt === undefined ? {} : { expiresAt }),
                  told: false,
                },
              })),
              now,
              log.note,
            );
            const first = redated[0];
            if (first)
              effects.push({
                kind: "dated",
                product: product.key,
                expiresAt: first.expiresAt ?? null,
              });
          }
        }
      }
      if (action.type === "deleteProduct") {
        const recipes = await recipesUsing(ctx, userId, action.product);
        if (recipes.length) refused.push({ product: action.product, recipes });
        else if (await productByKey(ctx, action.product))
          pending.push({ kind: "product", key: action.product });
      }
      if (
        action.type === "deleteRecipe" &&
        (await recipeByKey(ctx, userId, action.recipe))
      )
        pending.push({ kind: "recipe", key: action.recipe });
      if (action.type === "linkVariant" || action.type === "unlinkVariant") {
        const linking = action.type === "linkVariant";
        const one = await recipeByKey(ctx, userId, action.recipe);
        const other = await recipeByKey(ctx, userId, action.variant);
        if (one && other && one.key !== other.key) {
          // Un lien s'écrit des deux côtés, et se défait des deux côtés (D-105).
          const sides: [Doc<"recipes">, string][] = [
            [one, other.key],
            [other, one.key],
          ];
          await Promise.all(
            sides.map(async ([recipe, key]) => {
              log.note("recipes", recipe.key, strip(recipe));
              await ctx.db.patch("recipes", recipe._id, {
                ...(linking
                  ? linkedFields(recipe, key)
                  : unlinkedFields(recipe, key)),
                updatedAt: now,
              });
            }),
          );
          effects.push({
            kind: linking ? "linked" : "unlinked",
            recipe: one.key,
            variant: other.key,
          });
        }
      }

      const products = await ctx.db.query("products").take(MAX_ROWS * 4);
      const planned = itemWritesFor(action, {
        now,
        rows: await rowsNow(ctx, userId),
        products,
      });
      await writeItems(ctx, userId, planned.writes, now, log.note);
      if (planned.effect) effects.push(planned.effect);
    }

    // Un reste fini ou jeté par l'agent : les idées autour de lui s'effacent (D-136).
    await dropEphemeral(ctx, userId);
    const actionId =
      log.changes.length || pending.length
        ? await ctx.db.insert("agentActions", {
            userId,
            at: now,
            changes: log.changes,
            pending,
            undone: false,
            requestId,
          })
        : null;
    return {
      actionId,
      effects,
      pending,
      refused,
      items: await touchedItems(ctx, userId, log.changes),
    };
  },
});

/** Supprime ce qu'une goutte de confirmation a accepté (D-081), dans le même journal que la phrase (D-094). */
export async function confirmDeletion(
  ctx: MutationCtx,
  userId: Id<"users">,
  actionId: Id<"agentActions">,
  deletion: { kind: "product" | "recipe"; key: string },
): Promise<{ deleted: boolean; recipes: string[]; items: Touched[] }> {
  const action = await ctx.db.get("agentActions", actionId);
  if (!action || action.userId !== userId || action.undone)
    throw new ConvexError("unknownAction");
  if (
    !action.pending.some(
      (p) => p.kind === deletion.kind && p.key === deletion.key,
    )
  )
    return { deleted: false, recipes: [], items: [] };
  const log = journal(action.changes as Change[]);
  if (deletion.kind === "recipe") {
    const recipe = await recipeByKey(ctx, userId, deletion.key);
    if (recipe) {
      log.note("recipes", recipe.key, strip(recipe));
      await ctx.db.delete("recipes", recipe._id);
    }
  } else {
    const recipes = await recipesUsing(ctx, userId, deletion.key);
    if (recipes.length) return { deleted: false, recipes, items: [] };
    const product = await productByKey(ctx, deletion.key);
    if (product) {
      log.note("products", product.key, strip(product));
      await ctx.db.delete("products", product._id);
    }
    // Sa ligne part avec lui, sans trace (D-169) : elle revient si on annule.
    const row = await rowOf(ctx, userId, deletion.key);
    if (row) {
      const { _id, _creationTime, ...before } = row;
      log.note("items", deletion.key, before);
      await ctx.db.delete("items", _id);
    }
  }
  await ctx.db.patch("agentActions", action._id, {
    changes: log.changes,
    pending: action.pending.filter(
      (p) => !(p.kind === deletion.kind && p.key === deletion.key),
    ),
  });
  return {
    deleted: true,
    recipes: [],
    items: await touchedItems(
      ctx,
      userId,
      log.changes.filter((c) => !action.changes.some((a) => a.key === c.key)),
    ),
  };
}

/** Garder (D-081, D-094) : la suppression sort de l'attente, définitivement. */
export async function keepDeletion(
  ctx: MutationCtx,
  userId: Id<"users">,
  actionId: Id<"agentActions">,
  deletion: { kind: "product" | "recipe"; key: string },
) {
  const action = await ctx.db.get("agentActions", actionId);
  if (!action || action.userId !== userId) return;
  await ctx.db.patch("agentActions", action._id, {
    pending: action.pending.filter(
      (p) => !(p.kind === deletion.kind && p.key === deletion.key),
    ),
  });
}

/**
 * La goutte de retour (D-082) : remet chaque document touché par la phrase tel qu'il était, y compris une ligne
 * sortie, une trace retirée, un produit ou une recette supprimés ; retire ce que la phrase a créé (une trace, une
 * cuisine, D-168, D-170).
 */
export async function undoAction(
  ctx: MutationCtx,
  userId: Id<"users">,
  actionId: Id<"agentActions">,
): Promise<{ undone: boolean; items: Touched[] }> {
  const action = await ctx.db.get("agentActions", actionId);
  if (!action || action.userId !== userId || action.undone)
    return { undone: false, items: [] };
  const now = Date.now();
  // Exception au style : un document à la fois, dans l'ordre du journal.
  for (const change of action.changes as Change[]) {
    const current = await currentOf(ctx, userId, change);
    const step = undoStep(change, current !== null, now);
    if (step.op === "delete" && current)
      await ctx.db.delete(change.table, current._id);
    if (step.op === "replace" && current)
      await ctx.db.replace(change.table, current._id, step.doc as never);
    if (step.op === "insert")
      await ctx.db.insert(change.table, step.doc as never);
  }
  await ctx.db.patch("agentActions", action._id, { undone: true, pending: [] });
  return {
    undone: true,
    items: await touchedItems(ctx, userId, action.changes as Change[]),
  };
}

/** Le document qu'un changement du journal désigne, tel qu'il est maintenant. */
async function currentOf(
  ctx: MutationCtx,
  userId: Id<"users">,
  change: Change,
): Promise<{ _id: Id<Table> } | null> {
  const at = Number(change.key.slice(change.key.lastIndexOf("@") + 1));
  const key = change.key.slice(0, change.key.lastIndexOf("@"));
  switch (change.table) {
    case "items":
      return await rowOf(ctx, userId, change.key);
    case "itemHistory":
      return await traceAt(ctx, userId, key, at);
    case "cooks":
      return (
        (
          await ctx.db
            .query("cooks")
            .withIndex("by_userId_and_at", (q) =>
              q.eq("userId", userId).eq("at", at),
            )
            .take(MAX_ROWS)
        ).find((cook) => cook.dish === key) ?? null
      );
    case "products":
      return await productByKey(ctx, change.key);
    case "recipes":
      return await recipeByKey(ctx, userId, change.key);
  }
}

export const pendingValidator = v.object({
  kind: pendingKind,
  key: v.string(),
});

/**
 * Enregistre une recette écrite ou corrigée par l'agent (D-085), avec les produits qui lui manquaient, dans le
 * journal de la goutte de retour (D-082). Écrire : une clé neuve (suffixée si elle existe déjà) ; corriger : la
 * recette de même clé est remplacée, sa date de cuisine gardée.
 */
export const saveRecipe = internalMutation({
  args: {
    userId: v.id("users"),
    kind: v.union(v.literal("write"), v.literal("edit")),
    /** Validés par zod et `validateRecipe` dans l'action `agent:recipe` (D-078). */
    recipe: v.any(),
    newProducts: v.array(v.any()),
    requestId: v.string(),
    /** Mettre aussi sur la liste ce qui manque chez toi (« et ajoute les ingrédients au panier »). */
    listMissing: v.boolean(),
    locale: v.union(v.literal("fr"), v.literal("en")),
    /** La recette dont la nouvelle est une variante (D-105) : le lien s'écrit des deux côtés. */
    variantOf: v.union(v.string(), v.null()),
  },
  handler: async (
    ctx,
    { userId, kind, recipe, newProducts, requestId, listMissing, variantOf },
  ): Promise<{
    actionId: Id<"agentActions">;
    key: string;
    added: string[];
    listed: string[];
    /** Le titre de la recette d'origine, quand la nouvelle en est une variante. */
    variantOf: string | null;
  }> => {
    const done = await doneRequest(ctx, requestId);
    if (done)
      return {
        actionId: done._id,
        key: done.changes.find((c) => c.table === "recipes")?.key ?? "",
        added: [],
        listed: [],
        variantOf: null,
      };
    const now = Date.now();
    const log = journal();
    let added: string[] = [];
    let linkedTo: string | null = null;
    await Promise.all(
      (newProducts as ProductDraft[]).map(async (draft) => {
        if (await productByKey(ctx, draft.key)) return;
        log.note("products", draft.key, null);
        await ctx.db.insert("products", {
          ...productFromDraft(draft),
          updatedAt: now,
        });
      }),
    );
    const fields = recipe as Omit<
      Doc<"recipes">,
      "_id" | "_creationTime" | "userId" | "lastCookedAt" | "updatedAt"
    >;
    const existing = await recipeByKey(ctx, userId, fields.key);
    if (kind === "edit" && existing) {
      // Les ingrédients secondaires ajoutés : le plat les montre en goutte un moment (D-096).
      added = fields.ingredients
        .filter(
          (i) =>
            !i.main &&
            !existing.ingredients.some(
              (old) => old.catalogKey === i.catalogKey,
            ),
        )
        .map((i) => i.catalogKey);
      log.note("recipes", existing.key, strip(existing));
      // Le modèle ne réécrit ni la date de cuisine ni les variantes : elles restent (D-105).
      await ctx.db.replace("recipes", existing._id, {
        ...fields,
        userId,
        ...(existing.lastCookedAt === undefined
          ? {}
          : { lastCookedAt: existing.lastCookedAt }),
        ...(existing.variantKeys === undefined
          ? {}
          : { variantKeys: existing.variantKeys }),
        updatedAt: now,
      });
    } else {
      let key = fields.key;
      let n = 2;
      while (await recipeByKey(ctx, userId, key)) key = `${fields.key}${n++}`;
      // La recette d'origine d'une variante (D-105) : notée avant d'être liée, la goutte de retour la remet.
      const origin =
        kind === "write" && variantOf
          ? await recipeByKey(ctx, userId, variantOf)
          : null;
      log.note("recipes", key, null);
      await ctx.db.insert("recipes", {
        ...fields,
        key,
        userId,
        ...(origin ? { variantKeys: [origin.key] } : {}),
        updatedAt: now,
      });
      if (origin) {
        log.note("recipes", origin.key, strip(origin));
        await ctx.db.patch("recipes", origin._id, {
          ...linkedFields(origin, key),
          updatedAt: now,
        });
        linkedTo = origin.title;
      }
      fields.key = key;
    }
    // Ce qui manque chez toi part sur la liste, dans la même action (une seule annulation, D-082) : ni les
    // placards toujours là, ni ce qui est déjà chez toi ou sur la liste.
    const listed = listMissing
      ? await listIngredients(ctx, userId, fields, now, log.note)
      : [];
    const actionId = await ctx.db.insert("agentActions", {
      userId,
      at: now,
      changes: log.changes,
      pending: [],
      undone: false,
      requestId,
    });
    return { actionId, key: fields.key, added, listed, variantOf: linkedTo };
  },
});

async function listIngredients(
  ctx: MutationCtx,
  userId: Id<"users">,
  recipe: { key: string; ingredients: { catalogKey: string }[] },
  now: number,
  note: (table: Table, key: string, before: unknown) => void,
): Promise<string[]> {
  const rows = await rowsNow(ctx, userId);
  const why: Why = { source: "recipe", at: now, recipe: recipe.key };
  const writes = (
    await Promise.all(
      recipe.ingredients.map(async ({ catalogKey }) => {
        const product = await productByKey(ctx, catalogKey);
        if (!product || product.staple) return null;
        if (rows.some((row) => row.catalogKey === catalogKey)) return null;
        return { catalogKey, intent: { kind: "list" as const, why } };
      }),
    )
  ).filter((write) => write !== null);
  await writeItems(ctx, userId, writes, now, note);
  return writes.map((write) => write.catalogKey);
}

/** La recette à corriger et les clés connues, pour l'écriture d'une recette. */
export const recipeContext = internalQuery({
  args: { userId: v.id("users"), key: v.union(v.string(), v.null()) },
  handler: async (ctx, { userId, key }) => {
    const recipe = key
      ? await ctx.db
          .query("recipes")
          .withIndex("by_userId_and_key", (q) =>
            q.eq("userId", userId).eq("key", key),
          )
          .unique()
      : null;
    if (!recipe) return { recipe: null };
    const {
      _id,
      _creationTime,
      userId: _u,
      lastCookedAt,
      updatedAt,
      ...fields
    } = recipe;
    return { recipe: fields };
  },
});

/**
 * Un reste (D-136, D-141, D-161) : un produit écarté des suggestions, dont la préparation est le réchauffage, et
 * son item au frigo, avec ses parts. Une clé déjà prise par un produit qui n'est pas un reste prend « Leftover ».
 */
async function storeLeftover(
  ctx: MutationCtx,
  userId: Id<"users">,
  note: (table: Table, key: string, before: unknown) => void,
  l: LeftoverDraft,
  options: {
    short: { fr: string; en: string };
    portions: number;
    /** La recette d'où il vient ; `null` pour un assemblage ou un plat fait maison. */
    leftoverOf: string | null;
    why: Why;
    now: number;
  },
): Promise<{ product: string; color: string }> {
  const { short, portions, leftoverOf, why, now } = options;
  const existing = await productByKey(ctx, l.key);
  const key = existing && !existing.leftover ? `${l.key}Leftover` : l.key;
  const product = {
    key,
    aisle: "grocery" as const,
    place: "fridge" as const,
    color: l.color,
    name: { fr: l.nameFr, en: l.nameEn },
    short,
    keywords: { fr: [], en: [] },
    shelfLifeDays: l.shelfLifeDays,
    leftover: true,
    ...(leftoverOf ? { leftoverOf } : {}),
    ...(l.role ? { role: l.role } : {}),
    preps: [
      {
        key: "reheat",
        name: { fr: "Réchauffé", en: "Reheated" },
        quantity: 1,
        unit: "unit" as const,
        moods: [],
        ingredients: [],
        steps: [
          {
            text: { fr: l.reheat.textFr, en: l.reheat.textEn },
            timerSec: Math.max(0, Math.round(l.reheat.timerSec)),
            timerTag: { fr: l.reheat.tagFr, en: l.reheat.tagEn },
            plannedStartSec: 0,
            workSec: 30,
            station: l.reheat.station,
            visual: l.reheat.visual,
            heat: { fr: l.reheat.heatFr, en: l.reheat.heatEn },
            ingredients: [key],
          },
        ],
      },
    ],
  };
  const current = await productByKey(ctx, key);
  note("products", key, current ? strip(current) : null);
  if (current)
    await ctx.db.replace("products", current._id, {
      ...product,
      updatedAt: now,
    });
  else await ctx.db.insert("products", { ...product, updatedAt: now });
  // Le même plat recuisiné se fond dans son reste : les portions s'additionnent (D-165).
  await writeItems(
    ctx,
    userId,
    [
      {
        catalogKey: key,
        intent: {
          kind: "have",
          arrival: {
            why,
            expiresAt: now + l.shelfLifeDays * DAY_MS,
            portions,
            leftoverKind: l.kind,
          },
        },
      },
    ],
    now,
    note,
  );
  return { product: key, color: l.color };
}

/** Ce que la fin d'une cuisine a écrit (D-133) : la matière de l'écran de fin le montre. */
export type FinishResult = {
  actionId: Id<"agentActions"> | null;
  finished: string[];
  lowered: string[];
  /** Le produit des restes, s'il y en a. */
  leftover: { product: string; color: string } | null;
  items: Touched[];
};

/**
 * La fin d'une cuisine (D-125, D-133, D-136, D-141) : le stock que l'agent a jugé (fini, cuisiné jusqu'au bout, ou
 * un niveau plus bas, qui ouvre le produit, D-179), le produit des restes et sa ligne, la date de cuisine d'une
 * recette et la trace de la cuisine (D-170). Une seule entrée du journal : la goutte de retour annule tout.
 */
export const finishWrite = internalMutation({
  args: {
    userId: v.id("users"),
    locale: v.union(v.literal("fr"), v.literal("en")),
    /** La recette cuisinée ; un assemblage n'a pas de document (D-140). */
    recipeKey: v.string(),
    /** Validé par zod et `finishProblems` dans l'action `agent:finishCooking` (D-078). */
    draft: v.any(),
    /** Les repas cuisinés (D-170). */
    meals: v.number(),
    portions: v.number(),
    /** Le nom court du plat : celui de la bulle des restes, chez toi (le nom complet déborde). */
    shortName: v.string(),
    requestId: v.string(),
  },
  handler: async (
    ctx,
    { userId, recipeKey, draft, meals, portions, shortName, requestId },
  ): Promise<FinishResult> => {
    const done = await doneRequest(ctx, requestId);
    if (done)
      return {
        actionId: done._id,
        finished: [],
        lowered: [],
        leftover: null,
        items: [],
      };
    const now = Date.now();
    const log = journal();
    const result = draft as FinishDraft;
    const finished: string[] = [];
    const lowered: string[] = [];

    // Exception au style (`forEach`) : chaque écriture voit l'état laissé par la précédente.
    for (const change of result.stock) {
      const home = (await rowOf(ctx, userId, change.product))?.home;
      if (!home) continue;
      const level = change.finished
        ? 0
        : change.level === null
          ? null
          : Math.min(home.quantity, Math.max(0, change.level));
      if (level === null) continue;
      // Consommé jusqu'au bout : une trace `cooked` (D-169) ; une réserve repart vers la liste (D-028).
      if (level <= 0) {
        const product = await productByKey(ctx, change.product);
        await writeItems(
          ctx,
          userId,
          [
            {
              catalogKey: change.product,
              intent: {
                kind: "end",
                ending: "cooked",
                ...(product?.isReserve
                  ? { relist: { source: "finished" as const, at: now } }
                  : {}),
              },
            },
          ],
          now,
          log.note,
        );
        finished.push(change.product);
        continue;
      }
      await writeItems(
        ctx,
        userId,
        [
          {
            catalogKey: change.product,
            intent: { kind: "setLevel", quantity: level },
          },
        ],
        now,
        log.note,
      );
      lowered.push(change.product);
    }

    // Les restes : un produit (D-136), sa préparation est son réchauffage (D-141), et un item au frigo.
    const leftover: FinishResult["leftover"] =
      result.leftover && portions > 0
        ? await storeLeftover(ctx, userId, log.note, result.leftover, {
            short: { fr: shortName, en: shortName },
            portions,
            leftoverOf: recipeKey.startsWith("assembly:") ? null : recipeKey,
            why: { source: "cooked", at: now },
            now,
          })
        : null;

    // La trace de la cuisine (D-170), assemblages compris.
    log.note("cooks", atKey(recipeKey, now), null);
    await ctx.db.insert("cooks", {
      userId,
      dish: recipeKey,
      at: now,
      meals,
      leftovers: leftover ? portions : 0,
    });

    // La dernière cuisine d'une recette (D-127) ; un assemblage n'a pas de document (D-140).
    const recipe = await recipeByKey(ctx, userId, recipeKey);
    if (recipe) {
      log.note("recipes", recipe.key, strip(recipe));
      await ctx.db.patch("recipes", recipe._id, { lastCookedAt: now });
    }

    const actionId = log.changes.length
      ? await ctx.db.insert("agentActions", {
          userId,
          at: now,
          changes: log.changes,
          pending: [],
          undone: false,
          requestId,
        })
      : null;
    return {
      actionId,
      finished,
      lowered,
      leftover,
      items: await touchedItems(ctx, userId, log.changes),
    };
  },
});

/** Les ingrédients d'une cuisine qui sont chez toi, avec leur taille ou leur niveau (D-125). */
export const finishContext = internalQuery({
  args: { userId: v.id("users"), products: v.array(v.string()) },
  handler: async (ctx, { userId, products }) => {
    const rows = (await rowsOf(ctx, userId)).filter(
      (row) => row.home !== undefined && products.includes(row.catalogKey),
    );
    return await Promise.all(
      rows.map(async (row) => {
        const product = await ctx.db
          .query("products")
          .withIndex("by_key", (q) => q.eq("key", row.catalogKey))
          .unique();
        return {
          product: row.catalogKey,
          quantity: row.home!.quantity,
          reserve: product?.isReserve ?? false,
        };
      }),
    );
  },
});
