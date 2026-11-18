import type { Product } from "@/data/products";
import { AISLES, type AisleId } from "@/design/tokens";
import type { Locale } from "@/i18n/translate";

/** Sans casse ni accents, œ → oe, espaces de bord retirés (handoff/maquettes/CopiloteFrigo, `norm`). */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/g, "oe")
    .trim();
}

const WORD_SPLIT = /[\s'’-]+/;
const KEYWORD_MIN = 3;

/**
 * Score d'un nom ou d'un mot-clé pour ce qui est tapé (même échelle que la maquette) : 5 nom exact, 4 nom qui
 * commence par la saisie, 3 un mot du nom, 2 un mot-clé qui commence par la saisie, 1 la saisie commence par un
 * mot-clé d'au moins 3 lettres (« poulet fermier » → Poulet). -1 si rien ne correspond.
 */
function scoreIn(
  query: string,
  name: string,
  keywords: readonly string[],
): number {
  const n = normalize(name);
  const kws = keywords.map(normalize).filter(Boolean);
  if (n === query) return 5;
  if (n.startsWith(query)) return 4;
  if (n.split(WORD_SPLIT).some((w) => w.startsWith(query))) return 3;
  if (kws.some((k) => k.startsWith(query))) return 2;
  if (kws.some((k) => k.length >= KEYWORD_MIN && query.startsWith(k))) return 1;
  return -1;
}

const LOCALES: Locale[] = ["fr", "en"];

/** Meilleur score du produit dans les deux langues, quelle que soit celle du téléphone (D-032). */
function scoreOf(query: string, product: Product): number {
  return Math.max(
    ...LOCALES.map((locale) =>
      scoreIn(query, product.name[locale], product.keywords[locale]),
    ),
  );
}

/** Les produits qui correspondent à la saisie, le meilleur d'abord (ordre du catalogue à égalité). */
export function matchProducts(
  query: string,
  catalog: readonly Product[],
): Product[] {
  const q = normalize(query);
  if (!q) return [];
  return catalog
    .map((product, index) => ({ product, index, score: scoreOf(q, product) }))
    .filter((m) => m.score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((m) => m.product);
}

/** Nom d'un produit dans la langue du téléphone ; `short` pour le texte de la bulle. */
export function productName(
  product: Pick<Product, "name" | "short">,
  locale: Locale,
  short = false,
): string {
  return (short ? product.short?.[locale] : undefined) ?? product.name[locale];
}

/** Ce que l'agent ajoute : un produit connu, ou le mot tapé, rangé en épicerie ; Convex en fera un produit (D-063). */
export type TypedProduct = {
  catalogKey?: string;
  text?: string;
  aisle: AisleId;
  color: string;
  isReserve: boolean;
  /** La conservation du produit connu (D-089) ; un mot inconnu n'en a pas encore. */
  shelfLifeDays?: number;
};

const UNKNOWN_AISLE: AisleId = "grocery";

/** Entrée à l'agent : la meilleure suggestion, sinon le texte tapé (première lettre en capitale) en épicerie. */
export function resolveTyped(
  query: string,
  catalog: readonly Product[],
): TypedProduct | null {
  const text = query.trim();
  if (!text) return null;
  const best = matchProducts(text, catalog)[0];
  if (best)
    return {
      catalogKey: best.key,
      aisle: best.aisle,
      color: best.color,
      isReserve: best.isReserve ?? false,
      shelfLifeDays: best.shelfLifeDays,
    };
  const aisle = AISLES.find((a) => a.id === UNKNOWN_AISLE)!;
  return {
    text: text.charAt(0).toUpperCase() + text.slice(1),
    aisle: aisle.id,
    color: aisle.color,
    isReserve: false,
  };
}

/** Ce qu'il faut d'un item pour savoir s'il est déjà sur la liste. */
export type ListedItem = {
  catalogKey?: string;
  text?: string;
  state: "have" | "buy" | "taken";
  removedAt?: number;
};

/** Identité d'un produit : sa clé du catalogue, sinon le texte tapé normalisé. */
function identityOf(item: { catalogKey?: string; text?: string }): string {
  return item.catalogKey ?? `text:${normalize(item.text ?? "")}`;
}

/** L'item du même produit déjà à prendre ou dans le panier, s'il y en a un. */
export function listedItemOf<T extends ListedItem>(
  items: readonly T[],
  candidate: { catalogKey?: string; text?: string },
): T | undefined {
  const id = identityOf(candidate);
  return items.find(
    (item) =>
      item.state !== "have" &&
      item.removedAt === undefined &&
      identityOf(item) === id,
  );
}

/** Le même produit est déjà à prendre ou dans le panier : on ne l'ajoute pas deux fois (handoff/docs/06). */
export function isAlreadyListed(
  items: readonly ListedItem[],
  candidate: { catalogKey?: string; text?: string },
): boolean {
  return listedItemOf(items, candidate) !== undefined;
}
