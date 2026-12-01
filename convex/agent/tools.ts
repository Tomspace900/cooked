import { ConvexError, v } from "convex/values";
import {
  linkedFields,
  unlinkedFields,
} from "../../src/features/dish/logic/variants";
import { shelfDaysOf } from "../../src/features/fridge/logic/shelfLife";
import { validateProduct } from "../../src/features/fridge/logic/validateProduct";
import { translate } from "../../src/i18n/translate";
import type { Doc, Id } from "../_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { MAX_ROWS } from "../demo";
import { dropEphemeral } from "../ephemeral";
import { type FinishDraft, leftoverProblems } from "./finish";
import {
  type Change,
  type Effect,
  type ItemWrite,
  itemWritesFor,
  type PlanItem,
  reexpire,
  shortDate,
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
  /** Chaque item touché, tel qu'il est après (`null` : enlevé) : la matière le montre (bulle qui part, arrive). */
  items: Touched[];
};

export type Touched = { clientId: string; item: PlanItem | null };

/** Les items touchés, relus après les écritures. */
async function touchedItems(
  ctx: MutationCtx,
  userId: Id<"users">,
  changes: readonly Change[],
): Promise<Touched[]> {
  return await Promise.all(
    changes
      .filter((c) => c.table === "items")
      .map(async ({ key }) => {
        const doc = await ctx.db
          .query("items")
          .withIndex("by_userId_and_clientId", (q) =>
            q.eq("userId", userId).eq("clientId", key),
          )
          .unique();
        if (!doc || doc.removedAt !== undefined)
          return { clientId: key, item: null };
        const { _id, _creationTime, userId: _user, ...item } = doc;
        return { clientId: key, item };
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

async function itemsOf(ctx: MutationCtx, userId: Id<"users">) {
  return await ctx.db
    .query("items")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .take(MAX_ROWS);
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

async function writeItems(
  ctx: MutationCtx,
  userId: Id<"users">,
  items: readonly Doc<"items">[],
  writes: readonly ItemWrite[],
  now: number,
  note: (table: Table, key: string, before: unknown) => void,
) {
  await Promise.all(
    writes.map(async (w) => {
      if (w.kind === "create") {
        note("items", w.item.clientId, null);
        await ctx.db.insert("items", { ...w.item, userId, updatedAt: now });
        return;
      }
      const item = items.find((i) => i.clientId === w.clientId);
      if (!item) return;
      note("items", item.clientId, strip(item));
      const { expiresAt, removedAt, ...rest } = w.patch;
      await ctx.db.patch("items", item._id, {
        ...rest,
        ...(expiresAt === undefined
          ? {}
          : { expiresAt: expiresAt ?? undefined }),
        ...(removedAt === undefined
          ? {}
          : { removedAt: removedAt ?? undefined }),
        updatedAt: now,
      });
    }),
  );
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
  handler: async (
    ctx,
    { userId, locale, actions, requestId },
  ): Promise<Execution> => {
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
    let ids = 0;
    const newId = () => `agent-${now.toString(36)}-${ids++}`;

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
            why: translate(locale, "why.toldOn", { date: shortDate(now) }),
            clientId: newId(),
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
            const items = (await itemsOf(ctx, userId)).filter(
              (item) =>
                item.catalogKey === product.key && item.removedAt === undefined,
            );
            const redated = items.flatMap((item) => {
              const expiresAt = reexpire(item, oldDays, newDays);
              return expiresAt === null
                ? []
                : [{ clientId: item.clientId, expiresAt }];
            });
            await writeItems(
              ctx,
              userId,
              items,
              redated.map(({ clientId, expiresAt }) => ({
                kind: "patch" as const,
                clientId,
                patch: { expiresAt: expiresAt ?? null },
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

      const items = await itemsOf(ctx, userId);
      const products = await ctx.db.query("products").take(MAX_ROWS * 4);
      const planned = itemWritesFor(action, {
        now,
        locale,
        items: items as PlanItem[],
        products,
        newId,
      });
      await writeItems(ctx, userId, items, planned.writes, now, log.note);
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
  const now = Date.now();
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
    // Ses bulles partent avec lui : elles reviennent si on annule.
    const items = (await itemsOf(ctx, userId)).filter(
      (item) =>
        item.catalogKey === deletion.key && item.removedAt === undefined,
    );
    await writeItems(
      ctx,
      userId,
      items,
      items.map((item) => ({
        kind: "patch" as const,
        clientId: item.clientId,
        patch: { removedAt: now },
      })),
      now,
      log.note,
    );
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
 * La goutte de retour (D-082) : remet chaque document touché par la phrase tel qu'il était, y compris un item
 * purgé (recréé avec son `clientId`), un produit ou une recette supprimés ; retire ce que la phrase a créé.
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
    const current =
      change.table === "items"
        ? await ctx.db
            .query("items")
            .withIndex("by_userId_and_clientId", (q) =>
              q.eq("userId", userId).eq("clientId", change.key),
            )
            .unique()
        : change.table === "products"
          ? await productByKey(ctx, change.key)
          : await recipeByKey(ctx, userId, change.key);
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
    {
      userId,
      kind,
      recipe,
      newProducts,
      requestId,
      listMissing,
      locale,
      variantOf,
    },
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
      ? await listIngredients(ctx, userId, fields, locale, now, log.note)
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
  recipe: { key: string; title: string; ingredients: { catalogKey: string }[] },
  locale: "fr" | "en",
  now: number,
  note: (table: Table, key: string, before: unknown) => void,
): Promise<string[]> {
  const items = (await itemsOf(ctx, userId)).filter(
    (item) => item.removedAt === undefined,
  );
  const why = translate(locale, "why.recipe", { recipe: recipe.title });
  const writes = (
    await Promise.all(
      recipe.ingredients.map(async ({ catalogKey }, i) => {
        const product = await productByKey(ctx, catalogKey);
        if (!product || product.staple) return null;
        if (items.some((item) => item.catalogKey === catalogKey)) return null;
        return {
          kind: "create" as const,
          item: {
            clientId: `agent-${now.toString(36)}-r${i}`,
            catalogKey,
            aisle: product.aisle,
            state: "buy" as const,
            color: product.color,
            quantity: 0,
            isReserve: product.isReserve ?? false,
            why,
            source: "recipe" as const,
          },
        };
      }),
    )
  ).filter((write) => write !== null);
  await writeItems(ctx, userId, items, writes, now, note);
  return writes.map((write) => write.item.catalogKey);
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
    why: string;
    clientId: string;
    now: number;
  },
): Promise<{ clientId: string; product: string; color: string }> {
  const { short, portions, leftoverOf, why, clientId, now } = options;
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
  await writeItems(
    ctx,
    userId,
    await itemsOf(ctx, userId),
    [
      {
        kind: "create",
        item: {
          clientId,
          catalogKey: key,
          aisle: "grocery",
          state: "have",
          color: l.color,
          quantity: 1,
          isReserve: false,
          expiresAt: now + l.shelfLifeDays * DAY_MS,
          why,
          source: "recipe",
          portions,
          leftoverKind: l.kind,
        },
      },
    ],
    now,
    note,
  );
  return { clientId, product: key, color: l.color };
}

/** Ce que la fin d'une cuisine a écrit (D-133) : la matière de l'écran de fin le montre. */
export type FinishResult = {
  actionId: Id<"agentActions"> | null;
  finished: string[];
  lowered: string[];
  /** L'item des restes, s'il y en a. */
  leftover: { clientId: string; product: string; color: string } | null;
  items: Touched[];
};

/**
 * La fin d'une cuisine (D-125, D-133, D-136, D-141) : le stock que l'agent a jugé (fini, ou un niveau plus bas), le
 * produit des restes et son item, la date de cuisine d'une recette. Une seule entrée du journal : la goutte de
 * retour annule tout, stock et restes.
 */
export const finishWrite = internalMutation({
  args: {
    userId: v.id("users"),
    locale: v.union(v.literal("fr"), v.literal("en")),
    /** La recette cuisinée ; un assemblage n'a pas de document (D-140). */
    recipeKey: v.string(),
    /** Validé par zod et `finishProblems` dans l'action `agent:finishCooking` (D-078). */
    draft: v.any(),
    portions: v.number(),
    /** Le nom court du plat : celui de la bulle des restes, chez toi (le nom complet déborde). */
    shortName: v.string(),
    requestId: v.string(),
  },
  handler: async (
    ctx,
    { userId, locale, recipeKey, draft, portions, shortName, requestId },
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
    let ids = 0;
    const newId = () => `agent-${now.toString(36)}-${ids++}`;

    // Exception au style (`forEach`) : chaque écriture voit l'état laissé par la précédente.
    for (const change of result.stock) {
      const items = await itemsOf(ctx, userId);
      const products = await ctx.db.query("products").take(MAX_ROWS * 4);
      if (change.finished) {
        const planned = itemWritesFor(
          { type: "finished", product: change.product },
          { now, locale, items: items as PlanItem[], products, newId },
        );
        await writeItems(ctx, userId, items, planned.writes, now, log.note);
        if (planned.writes.length) finished.push(change.product);
        continue;
      }
      const item = items
        .filter(
          (i) =>
            i.catalogKey === change.product &&
            i.state === "have" &&
            i.removedAt === undefined,
        )
        .sort((a, b) => (a.expiresAt ?? 0) - (b.expiresAt ?? 0))[0];
      if (!item || change.level === null) continue;
      const level = Math.min(item.quantity, Math.max(0, change.level));
      await writeItems(
        ctx,
        userId,
        items,
        [
          {
            kind: "patch",
            clientId: item.clientId,
            patch: { quantity: level },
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
            why: translate(locale, "why.cookedOn", { date: shortDate(now) }),
            clientId: newId(),
            now,
          })
        : null;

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

/** Les items chez toi des ingrédients d'une cuisine, avec leur taille ou leur niveau (D-125). */
export const finishContext = internalQuery({
  args: { userId: v.id("users"), products: v.array(v.string()) },
  handler: async (ctx, { userId, products }) =>
    (
      await ctx.db
        .query("items")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .take(MAX_ROWS)
    )
      .filter(
        (item) =>
          item.state === "have" &&
          item.removedAt === undefined &&
          item.catalogKey !== undefined &&
          products.includes(item.catalogKey),
      )
      .map((item) => ({
        product: item.catalogKey!,
        quantity: item.quantity,
        reserve: item.isReserve,
      })),
});
