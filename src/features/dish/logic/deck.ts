import type { Item } from "@/data/items";
import type { PushedDishes } from "@/data/localStore";
import type { Recipe } from "@/data/recipes";
import { decimalHour, type Moment, momentAt } from "@/design/light";
import { FRESHNESS, MOMENT_BOUNDS } from "@/design/tokens";
import { variantKeysOf } from "@/features/dish/logic/variants";
import { daysLeftOf } from "@/features/fridge/logic/fieldItems";
import { ASSEMBLY_PREFIX, isAssemblyKey } from "./assembly";

/**
 * Le deck du moment, sans IA (D-048 à D-051) : des fonctions pures sur le vrai frigo. L'IA prendra le relais
 * en Phase 4 ; la variété (`lastCookedAt`) arrive en Phase 3.
 */

/** Un plat entre dans le deck s'il lui manque au plus deux ingrédients (D-049). */
export const MAX_MISSING = 2;
/** Le noyau et deux satellites. */
export const DECK_SIZE = 3;

export type Mood = Recipe["moods"][number];
export const MOODS: readonly Mood[] = ["lazy", "light", "indulgent"];

/** Ce qu'un plat fait du frigo. */
export type DishFit = {
  recipe: Recipe;
  /** Les items du frigo qu'il utilise, un par ingrédient (le plus urgent), dans l'ordre de la recette. */
  present: Item[];
  /** Les clés du catalogue qui manquent, dans l'ordre de la recette. */
  missing: string[];
  /** Jours avant la fin du produit orange le plus urgent qu'il sauve ; `null` s'il n'en sauve aucun. */
  saves: number | null;
};

/** Un produit orange : au frigo, pas une réserve, à finir sous 2 jours (handoff/docs/06). */
export function isOrange(item: Item, now: number): boolean {
  return (
    item.state === "have" &&
    !item.isReserve &&
    daysLeftOf(item, now) <= FRESHNESS.urgentDays
  );
}

const isLive = (item: Item) => item.removedAt === undefined;

/** Les ingrédients principaux d'une recette (D-048) : ceux marqués `main` dans sa liste (D-064). */
export function usesOf(recipe: Pick<Recipe, "ingredients">): string[] {
  return recipe.ingredients
    .filter((ingredient) => ingredient.main)
    .map((ingredient) => ingredient.catalogKey);
}

/**
 * Ce que le plat utilise et ce qui lui manque : un ingrédient est là s'il y a un item `have` du même produit
 * (D-063). Un produit toujours au placard (huile, sel, D-064) ne manque jamais.
 */
export function fitDish(
  recipe: Recipe,
  items: readonly Item[],
  now: number,
  staples: ReadonlySet<string>,
): DishFit {
  const have = items.filter((item) => item.state === "have" && isLive(item));
  const uses = usesOf(recipe);
  const found = uses.map((key) =>
    have
      .filter((item) => item.catalogKey === key)
      .sort((a, b) => daysLeftOf(a, now) - daysLeftOf(b, now))
      .at(0),
  );
  const present = found.filter((item): item is Item => item !== undefined);
  const orange = present
    .filter((item) => isOrange(item, now))
    .map((item) => daysLeftOf(item, now));
  return {
    recipe,
    present,
    missing: uses.filter((key, i) => !found[i] && !staples.has(key)),
    saves: orange.length ? Math.min(...orange) : null,
  };
}

/**
 * Ce qu'on pousse quand on pousse un plat : sa clé, ou la base d'un assemblage (D-139) ; sinon la donne suivante
 * resservirait la même base avec un autre féculent.
 */
export function pushKeyOf(key: string): string {
  if (!isAssemblyKey(key)) return key;
  const base = key.slice(ASSEMBLY_PREFIX.length).split(/[.+]/)[0];
  return `${ASSEMBLY_PREFIX}${base}`;
}

const isPushed = (pushed: readonly string[], key: string) =>
  pushed.includes(pushKeyOf(key));

/**
 * Classement (D-048) : 1. sauve un produit orange, le plus urgent d'abord ; 2. moins d'ingrédients manquants ;
 * 3. à rang égal, une recette passe devant un assemblage (D-139) ; 4. recette marquée pour le moment ; 5. ordre
 * stable par clé.
 */
export function rankDishes(
  recipes: readonly Recipe[],
  items: readonly Item[],
  now: number,
  moment: Moment,
  staples: ReadonlySet<string>,
): DishFit[] {
  const forMoment = (fit: DishFit) =>
    fit.recipe.moments.includes(moment) ? 0 : 1;
  return recipes
    .map((recipe) => fitDish(recipe, items, now, staples))
    .sort(
      (a, b) =>
        (a.saves ?? Number.POSITIVE_INFINITY) -
          (b.saves ?? Number.POSITIVE_INFINITY) ||
        a.missing.length - b.missing.length ||
        Number(isAssemblyKey(a.recipe.key)) -
          Number(isAssemblyKey(b.recipe.key)) ||
        forMoment(a) - forMoment(b) ||
        a.recipe.key.localeCompare(b.recipe.key),
    );
}

/**
 * Le deck : 1 à 3 plats parmi ceux qui ne sont pas poussés, à au plus deux manquants ; jamais vide tant que la
 * base a une recette (le mieux classé seul). Quand toute la base est poussée, c'est une nouvelle fournée : la
 * liste des plats poussés se vide (D-049, D-050).
 */
export function dealDeck(
  ranked: readonly DishFit[],
  pushed: readonly string[],
): { deck: DishFit[]; renewed: boolean } {
  if (!ranked.length) return { deck: [], renewed: false };
  const left = ranked.filter((fit) => !isPushed(pushed, fit.recipe.key));
  const renewed = left.length === 0;
  const pool = renewed ? ranked : left;
  const eligible = pool.filter((fit) => fit.missing.length <= MAX_MISSING);
  return {
    deck: eligible.length ? eligible.slice(0, DECK_SIZE) : [pool[0]!],
    renewed,
  };
}

/** Met un plat au centre (satellite touché, humeur, variante), sans doublon, trois au plus. */
export function withCore(deck: readonly DishFit[], core: DishFit): DishFit[] {
  return [
    core,
    ...deck.filter((fit) => fit.recipe.key !== core.recipe.key),
  ].slice(0, DECK_SIZE);
}

/**
 * Le deck montré : les plats choisis par un geste (satellite au centre, humeur, variante) d'abord, puis la donne
 * du classement, sans les plats poussés, trois au plus. Sans choix, la donne seule.
 */
export function arrangeDeck(
  ranked: readonly DishFit[],
  dealt: readonly DishFit[],
  chosen: readonly string[] | null,
  pushed: readonly string[],
): DishFit[] {
  if (!chosen) return [...dealt];
  const picked = chosen.flatMap((key) => {
    const fit = ranked.find((f) => f.recipe.key === key);
    return fit && !isPushed(pushed, key) ? [fit] : [];
  });
  return [
    ...picked,
    ...dealt.filter((fit) => !chosen.includes(fit.recipe.key)),
  ].slice(0, DECK_SIZE);
}

/**
 * Maintenir le noyau (D-105) : la variante suivante du plat de départ (`origin`), la mieux faisable d'abord (l'ordre
 * de `ranked`), puis le plat de départ, et ainsi de suite. Le cycle reste dans la famille du plat de départ, plats
 * poussés compris : maintenir est une demande explicite, l'écran les ramène (`withoutPushed`). Il repart du noyau
 * quand celui-ci n'en fait plus partie. `null` : aucune variante, le plat frémit et le bandeau le dit.
 */
export function nextVariant(
  ranked: readonly DishFit[],
  core: DishFit,
  origin: string | null,
): { fit: DishFit; origin: string } | null {
  const recipes = ranked.map((fit) => fit.recipe);
  const family = (key: string): string[] => {
    const recipe = recipes.find((r) => r.key === key);
    const variants = recipe ? variantKeysOf(recipe, recipes) : [];
    return [
      key,
      ...recipes.filter((r) => variants.includes(r.key)).map((r) => r.key),
    ];
  };
  const from =
    origin !== null && family(origin).includes(core.recipe.key)
      ? origin
      : core.recipe.key;
  const keys = family(from);
  if (keys.length < 2) return null;
  const next = keys[(keys.indexOf(core.recipe.key) + 1) % keys.length];
  const fit = ranked.find((f) => f.recipe.key === next);
  return fit ? { fit, origin: from } : null;
}

/** La variante prend la place du noyau. */
export function swapToVariant(
  deck: readonly DishFit[],
  variant: DishFit,
): DishFit[] {
  return withCore(deck.slice(1), variant);
}

/**
 * Les humeurs à montrer (D-051) : chacune amène le mieux classé de son étiquette parmi les plats non poussés (même
 * seuil que le deck, repli sur le mieux classé de l'étiquette). Une humeur sans recette n'apparaît pas.
 */
export function moodChoices(
  ranked: readonly DishFit[],
  pushed: readonly string[],
  /** La famille du plat au centre passe d'abord (D-138) : ses variantes, ou les assemblages de sa base. */
  family: Partial<Record<Mood, DishFit>> = {},
): { mood: Mood; fit: DishFit }[] {
  return MOODS.flatMap((mood) => {
    const near = family[mood];
    if (near) return [{ mood, fit: near }];
    const tagged = ranked.filter((fit) => fit.recipe.moods.includes(mood));
    const left = tagged.filter((fit) => !isPushed(pushed, fit.recipe.key));
    const pool = left.length ? left : tagged;
    const fit = pool.find((f) => f.missing.length <= MAX_MISSING) ?? pool.at(0);
    return fit ? [{ mood, fit }] : [];
  });
}

const PAD = 2;

/**
 * Le moment réel d'un instant, daté : « 2026-11-14:evening ». La nuit qui passe minuit garde la date de la veille,
 * pour rester un seul moment. Les plats poussés restent sous leur vrai moment, même pendant un scrub (D-058).
 */
export function momentStamp(date: Date): string {
  const hour = decimalHour(date);
  const moment = momentAt(hour);
  const day = new Date(date);
  if (moment === "night" && hour < MOMENT_BOUNDS.morning)
    day.setDate(day.getDate() - 1);
  const ymd = [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(PAD, "0"),
    String(day.getDate()).padStart(PAD, "0"),
  ].join("-");
  return `${ymd}:${moment}`;
}

/** Les plats poussés valables à ce moment : ceux d'un autre moment sont revenus. */
export function pushedNow(
  stored: PushedDishes | null,
  stamp: string,
): string[] {
  return stored?.stamp === stamp ? stored.keys : [];
}

export function withPushed(
  stored: PushedDishes | null,
  stamp: string,
  key: string,
): PushedDishes {
  const keys = pushedNow(stored, stamp);
  return { stamp, keys: keys.includes(key) ? keys : [...keys, key] };
}

/** Un plat amené au centre par une demande explicite (maintenir, le nommer) n'est plus poussé (D-105). */
export function withoutPushed(
  stored: PushedDishes | null,
  stamp: string,
  key: string,
): PushedDishes {
  return { stamp, keys: pushedNow(stored, stamp).filter((k) => k !== key) };
}

/** Une goutte du frigo accrochée au plat (handoff/docs/05). */
export type HangingDrop =
  | { kind: "present"; catalogKey: string; item: Item; orange: boolean }
  /** `listed` : déjà à prendre ou dans le panier. */
  | { kind: "missing"; catalogKey: string; listed: Item | null };

/**
 * Une goutte par ingrédient principal, autant que la recette en a : les produits orange qu'il sauve, puis ce qui
 * manque, puis ce qui est là. Au-delà de six (ajouts de l'agent compris, D-096), l'arc sous le noyau n'a plus la place.
 */
export const MAX_DROPS = 6;

export function hangingDrops(
  fit: DishFit,
  items: readonly Item[],
  now: number,
  /** Des ingrédients secondaires qu'une correction vient d'ajouter : montrés d'abord, un moment (D-096). */
  added: readonly string[] = [],
): HangingDrop[] {
  const presentDrop = (item: Item): HangingDrop => ({
    kind: "present",
    catalogKey: item.catalogKey!,
    item,
    orange: isOrange(item, now),
  });
  const orange = fit.present
    .filter((item) => isOrange(item, now))
    .sort((a, b) => daysLeftOf(a, now) - daysLeftOf(b, now))
    .map(presentDrop);
  const calm = fit.present
    .filter((item) => !isOrange(item, now))
    .map(presentDrop);
  const missing: HangingDrop[] = fit.missing.map((key) => ({
    kind: "missing",
    catalogKey: key,
    listed:
      items.find(
        (item) =>
          item.catalogKey === key &&
          isLive(item) &&
          (item.state === "buy" || item.state === "taken"),
      ) ?? null,
  }));
  const fresh: HangingDrop[] = added.map((key) => {
    const item = items.find(
      (i) => i.catalogKey === key && isLive(i) && i.state === "have",
    );
    if (item) return presentDrop(item);
    return {
      kind: "missing",
      catalogKey: key,
      listed:
        items.find(
          (i) =>
            i.catalogKey === key &&
            isLive(i) &&
            (i.state === "buy" || i.state === "taken"),
        ) ?? null,
    };
  });
  const shown = new Set(added);
  return [
    ...fresh,
    ...[...orange, ...missing, ...calm].filter(
      (drop) => !shown.has(drop.catalogKey),
    ),
  ].slice(0, MAX_DROPS);
}

/** Les produits toujours au placard (D-064), qui ne manquent jamais. */
export function staplesOf(
  catalog: readonly { key: string; staple?: boolean }[],
): ReadonlySet<string> {
  return new Set(catalog.filter((p) => p.staple).map((p) => p.key));
}
