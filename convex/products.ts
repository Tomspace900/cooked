import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, type Infer, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  query,
} from "./_generated/server";
import { reexpire } from "./agent/plan";
import type { aisle } from "./schema";
import { place as placeValidator, productFields } from "./schema";
import { SEED_PRODUCTS } from "./seed/catalog";

/** Assez pour un catalogue qui grandit avec l'agent ; à paginer s'il dépasse un jour. */
const MAX_PRODUCTS = 2000;
/** Un mot inconnu devient un produit d'épicerie, comme en Phase 1 (D-063), rangé au placard (D-069). */
const UNKNOWN_AISLE = "grocery";
const UNKNOWN_COLOR = "#E3C07A";

const productInput = v.object(productFields);

type Aisle = Infer<typeof aisle>;
type Place = Infer<typeof placeValidator>;

/**
 * L'endroit par défaut d'un produit selon son rayon (D-069), quand rien ne le dit : un mot inconnu (épicerie) va
 * au placard. Même table que `DEFAULT_PLACE` dans src/features/fridge/logic/places.ts (l'app ne lit pas Convex).
 */
export const DEFAULT_PLACE: Record<Aisle, Place> = {
  produce: "fridge",
  dairy: "fridge",
  meat: "fridge",
  grocery: "cupboard",
  household: "household",
};

/** Les produits. `null` tant que la session n'est pas confirmée : la copie du téléphone reste intacte. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return null;
    return await ctx.db.query("products").take(MAX_PRODUCTS);
  },
});

/** Les clés connues et leur rôle, pour valider un fichier de recettes ou de produits avant import. */
export const keys = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query("products").take(MAX_PRODUCTS)).map((p) => ({
      key: p.key,
      role: p.role,
    })),
});

/**
 * Amorce le catalogue (`pnpm products:seed`, et le build `preview` après le déploiement de `prod`) : n'ajoute que
 * les clés absentes ; un produit complété par l'agent n'est jamais écrasé.
 */
export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const added = await Promise.all(
      SEED_PRODUCTS.map(async (product) => {
        const existing = await ctx.db
          .query("products")
          .withIndex("by_key", (q) => q.eq("key", product.key))
          .unique();
        if (existing) return 0;
        await ctx.db.insert("products", { ...product, updatedAt: now });
        return 1;
      }),
    );
    return { added: added.reduce((a: number, b: number) => a + b, 0) };
  },
});

/**
 * Renomme la clé d'un produit (D-070 : `penne` → `pasta`), sans perte : le produit, les items et les recettes de
 * tous les comptes (ingrédients et renvois des étapes). Si la nouvelle clé existe déjà (amorcée avant la migration),
 * elle est gardée, reçoit les mots-clés de l'ancienne, et l'ancien produit est retiré. Rejouable : sans l'ancienne
 * clé nulle part, rien ne change. Lit les tables entières (`collect`) : une migration ponctuelle ne doit rien oublier.
 */
export const renameKey = internalMutation({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    const now = Date.now();
    const byKey = (key: string) =>
      ctx.db
        .query("products")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique();
    const source = await byKey(from);
    const target = await byKey(to);
    if (source && target) {
      const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])];
      await ctx.db.patch("products", target._id, {
        keywords: {
          fr: merge(target.keywords.fr, source.keywords.fr),
          en: merge(target.keywords.en, source.keywords.en),
        },
        updatedAt: now,
      });
      await ctx.db.delete("products", source._id);
    } else if (source)
      await ctx.db.patch("products", source._id, { key: to, updatedAt: now });

    const items = (await ctx.db.query("items").collect()).filter(
      (item) => item.catalogKey === from,
    );
    await Promise.all(
      items.map((item) =>
        ctx.db.patch("items", item._id, { catalogKey: to, updatedAt: now }),
      ),
    );

    const swap = (key: string) => (key === from ? to : key);
    const recipes = (await ctx.db.query("recipes").collect()).filter(
      (recipe) =>
        recipe.ingredients.some((i) => i.catalogKey === from) ||
        recipe.steps.some((step) => step.ingredients.includes(from)),
    );
    await Promise.all(
      recipes.map((recipe) =>
        ctx.db.patch("recipes", recipe._id, {
          ingredients: recipe.ingredients.map((i) => ({
            ...i,
            catalogKey: swap(i.catalogKey),
          })),
          steps: recipe.steps.map((step) => ({
            ...step,
            ingredients: step.ingredients.map(swap),
          })),
          updatedAt: now,
        }),
      ),
    );
    return {
      product: source ? (target ? "merged" : "renamed") : "absent",
      items: items.length,
      recipes: recipes.map((r) => r.key),
    };
  },
});

/** Importe des produits déjà validés (`pnpm recipes:import`) : chacun remplace celui de même clé. */
export const importProducts = internalMutation({
  args: { products: v.array(productInput) },
  handler: async (ctx, { products }) => {
    const now = Date.now();
    await Promise.all(
      products.map(async (product) => {
        const existing = await ctx.db
          .query("products")
          .withIndex("by_key", (q) => q.eq("key", product.key))
          .unique();
        if (existing)
          await ctx.db.replace("products", existing._id, {
            ...product,
            updatedAt: now,
          });
        else await ctx.db.insert("products", { ...product, updatedAt: now });
      }),
    );
    return products.length;
  },
});

/**
 * Écrit les durées de conservation relues par Thomas (D-175) et redate les items chez toi dont le produit change de
 * durée (Thomas, 2026-12-03 : « Oui, redate-les ») : leur échéance est recalculée depuis leur rangement (`reexpire`,
 * D-097), une date dite gardant la priorité. `datedWith` : les durées par rayon avec lesquelles ces items ont été
 * datés, celles d'avant D-175 pour un stock rangé avant.
 *
 *   npx convex run products:setShelfLives '{"days": {...}, "datedWith": {...}}'
 */
export const setShelfLives = internalMutation({
  args: {
    days: v.record(v.string(), v.number()),
    datedWith: v.record(v.string(), v.number()),
  },
  handler: async (ctx, { days, datedWith }) => {
    const now = Date.now();
    const products = await ctx.db.query("products").take(MAX_PRODUCTS);
    const items = await ctx.db.query("items").collect();
    const changed = products.filter(
      (p) => days[p.key] !== undefined && days[p.key] !== p.shelfLifeDays,
    );
    const redated = await Promise.all(
      changed.map(async (product) => {
        const newDays = days[product.key]!;
        const oldDays = product.shelfLifeDays ?? datedWith[product.aisle] ?? 0;
        await ctx.db.patch("products", product._id, {
          shelfLifeDays: newDays,
          updatedAt: now,
        });
        const moved = items.flatMap((item) => {
          if (item.catalogKey !== product.key || item.removedAt) return [];
          const expiresAt = reexpire(item, oldDays, newDays);
          return expiresAt === null ? [] : [{ item, expiresAt }];
        });
        await Promise.all(
          moved.map(({ item, expiresAt }) =>
            ctx.db.patch("items", item._id, { expiresAt, updatedAt: now }),
          ),
        );
        return moved.length;
      }),
    );
    return {
      products: changed.length,
      items: redated.reduce((sum, n) => sum + n, 0),
      unknown: Object.keys(days).filter(
        (key) => !products.some((p) => p.key === key),
      ),
    };
  },
});

/** Texte comparable : minuscules, sans accents, « œ » → « oe », espaces resserrés. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** « haricots verts » → « haricotsVerts » : une clé anglaise n'est pas devinable, l'agent pourra la corriger. */
function keyOf(text: string): string {
  const words = normalize(text)
    .replace(/[^a-z0-9 ]/g, " ")
    .split(" ")
    .filter(Boolean);
  const key = words
    .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join("");
  return /^[a-z]/.test(key) ? key : `product${key}`;
}

/**
 * Le produit d'un mot tapé à l'agent (D-063) : un produit connu de ce nom ou mot-clé, sinon un nouveau produit
 * d'épicerie, que l'agent complétera (rayon, couleur, conservation). Hors ligne, l'item garde son texte et ce
 * produit naît quand la file d'écritures arrive.
 */
export async function productForText(
  ctx: MutationCtx,
  text: string,
): Promise<string> {
  const wanted = normalize(text);
  const all = await ctx.db.query("products").take(MAX_PRODUCTS);
  const known = all.find((p) =>
    [
      p.name.fr,
      p.name.en,
      p.short?.fr ?? "",
      p.short?.en ?? "",
      ...p.keywords.fr,
      ...p.keywords.en,
    ].some((word) => word && normalize(word) === wanted),
  );
  if (known) return known.key;
  const base = keyOf(text);
  const taken = new Set(all.map((p) => p.key));
  const key = taken.has(base)
    ? `${base}${Array.from({ length: all.length + 1 }, (_, i) => i + 2).find((n) => !taken.has(`${base}${n}`))}`
    : base;
  const name = text.trim();
  await ctx.db.insert("products", {
    key,
    aisle: UNKNOWN_AISLE,
    place: DEFAULT_PLACE[UNKNOWN_AISLE],
    color: UNKNOWN_COLOR,
    name: { fr: name, en: name },
    keywords: { fr: [], en: [] },
    updatedAt: Date.now(),
  });
  return key;
}

/**
 * Chez toi, une bulle déposée sur le tas d'un autre endroit (D-162, modifie D-069) : son produit change d'endroit,
 * pour toutes ses bulles. Le champ a déjà bougé ; le catalogue du téléphone suit à la synchronisation.
 */
export const setPlace = mutation({
  args: { key: v.string(), place: placeValidator },
  handler: async (ctx, { key, place }) => {
    if (!(await getAuthUserId(ctx))) throw new ConvexError("signedOut");
    const product = await ctx.db
      .query("products")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (!product || product.place === place) return;
    await ctx.db.patch("products", product._id, {
      place,
      updatedAt: Date.now(),
    });
  },
});
