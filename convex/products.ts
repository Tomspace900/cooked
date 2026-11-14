import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  query,
} from "./_generated/server";
import { productFields } from "./schema";
import { SEED_PRODUCTS } from "./seed/catalog";

/** Assez pour un catalogue qui grandit avec l'agent ; à paginer s'il dépasse un jour. */
const MAX_PRODUCTS = 2000;
/** Un mot inconnu devient un produit d'épicerie, comme en Phase 1 (D-063). */
const UNKNOWN_COLOR = "#E3C07A";

const productInput = v.object(productFields);

/** Les produits. `null` tant que la session n'est pas confirmée : la copie du téléphone reste intacte. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return null;
    return await ctx.db.query("products").take(MAX_PRODUCTS);
  },
});

/** Les clés connues, pour valider un fichier de recettes avant import. */
export const keys = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query("products").take(MAX_PRODUCTS)).map((p) => p.key),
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
 * Le produit d'un mot tapé au souffle (D-063) : un produit connu de ce nom ou mot-clé, sinon un nouveau produit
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
    aisle: "grocery",
    color: UNKNOWN_COLOR,
    name: { fr: name, en: name },
    keywords: { fr: [], en: [] },
    updatedAt: Date.now(),
  });
  return key;
}
