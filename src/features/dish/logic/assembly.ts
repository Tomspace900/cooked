import type { Item } from "@/data/items";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import { ASSEMBLY } from "@/design/tokens";
import type { CookStep } from "@/features/cook/logic/cookSession";
import { daysLeftOf } from "@/features/fridge/logic/fieldItems";
import { type Locale, translate } from "@/i18n/translate";

/**
 * Les assemblages (D-137 à D-147) : une base et ses accompagnements, composés par l'app à partir des préparations
 * des produits, sans recette enregistrée. Un assemblage prend la forme d'une recette : le classement, le plat, la
 * cuisine et l'écran de fin s'en servent sans le distinguer. Pur, lisible depuis le cache, sans appel.
 */

export type Role = NonNullable<Product["role"]>;
type Prep = NonNullable<Product["preps"]>[number];

/** Un produit et l'une de ses préparations (D-144). */
export type Part = { product: string; prep: string };

/** Une base, ses accompagnements (féculents, légumes) et au plus une garniture (D-145). */
export type Assembly = { base: Part; sides: Part[]; topping: Part | null };

/** Le préfixe de la clé d'un assemblage : `assembly:steak.panFried+potatoes.mashed`. */
export const ASSEMBLY_PREFIX = "assembly:";
/** Six gouttes au plus sous le noyau (D-104, D-147). */
const MAX_PARTS = 6;

const partKey = (part: Part) => `${part.product}.${part.prep}`;
const samePart = (a: Part, b: Part) =>
  a.product === b.product && a.prep === b.prep;

/** Ses éléments, la base d'abord. */
export function partsOf(assembly: Assembly): Part[] {
  return [
    assembly.base,
    ...assembly.sides,
    ...(assembly.topping ? [assembly.topping] : []),
  ];
}

/** Sa clé stable, faite de ses composants : la base, puis les accompagnements triés, puis la garniture. */
export function assemblyKey(assembly: Assembly): string {
  const sides = assembly.sides.map(partKey).sort();
  return `${ASSEMBLY_PREFIX}${[
    partKey(assembly.base),
    ...sides,
    ...(assembly.topping ? [partKey(assembly.topping)] : []),
  ].join("+")}`;
}

/** La clé d'une base seule : pousser un assemblage pousse sa base (D-139). */
export const baseKeyOf = (product: string) => `${ASSEMBLY_PREFIX}${product}`;

export const isAssemblyKey = (key: string) => key.startsWith(ASSEMBLY_PREFIX);

/** Relit une clé d'assemblage ; `null` si elle n'en est pas une. */
export function parseAssemblyKey(
  key: string,
  catalog: readonly Product[],
): Assembly | null {
  if (!isAssemblyKey(key)) return null;
  const parts = key
    .slice(ASSEMBLY_PREFIX.length)
    .split("+")
    .map((text): Part | null => {
      const [product, prep] = text.split(".");
      return product && prep ? { product, prep } : null;
    });
  if (parts.some((p) => p === null) || !parts.length) return null;
  const [base, ...rest] = parts as Part[];
  const roleOf = (part: Part) =>
    catalog.find((p) => p.key === part.product)?.role;
  return {
    base: base!,
    sides: rest.filter((part) => roleOf(part) !== "topping"),
    topping: rest.find((part) => roleOf(part) === "topping") ?? null,
  };
}

const productOf = (catalog: readonly Product[], key: string) =>
  catalog.find((p) => p.key === key);
const prepOf = (catalog: readonly Product[], part: Part): Prep | undefined =>
  productOf(catalog, part.product)?.preps?.find((p) => p.key === part.prep);

/** Le nom d'un élément : le nom court du produit, ou celui de sa préparation quand il en a plusieurs (« Purée »). */
function partName(
  catalog: readonly Product[],
  part: Part,
  locale: Locale,
): string {
  const product = productOf(catalog, part.product);
  if (!product) return part.product;
  if ((product.preps?.length ?? 0) > 1) {
    const prep = prepOf(catalog, part);
    if (prep) return prep.name[locale];
  }
  return product.short?.[locale] ?? product.name[locale];
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** « Poisson pané, courgettes et riz » : la base, puis les autres, dans la langue de l'app. */
export function assemblyTitle(
  assembly: Assembly,
  catalog: readonly Product[],
  locale: Locale,
): string {
  const [base, ...rest] = partsOf(assembly).map((part) =>
    partName(catalog, part, locale),
  );
  if (!rest.length) return base!;
  const tail =
    rest.length === 1
      ? lower(rest[0]!)
      : `${rest.slice(0, -1).map(lower).join(", ")}${translate(locale, "list.and")}${lower(rest.at(-1)!)}`;
  return `${base}, ${tail}`;
}

/** La durée d'une préparation, en secondes : la fin de sa dernière étape. */
function prepLength(prep: Prep): number {
  return prep.steps.reduce(
    (end, step) =>
      Math.max(
        end,
        step.plannedStartSec + Math.max(step.workSec, step.timerSec),
      ),
    0,
  );
}

/**
 * Les étapes d'un assemblage (D-140) : chaque élément garde l'ordre de sa préparation ; le plus long commence à 0,
 * les autres démarrent pour finir en même temps. Chaque étape garde le produit dont elle vient.
 */
export function assemblySteps(
  assembly: Assembly,
  catalog: readonly Product[],
  locale: Locale,
): CookStep[] {
  const preps = partsOf(assembly).flatMap((part) => {
    const prep = prepOf(catalog, part);
    return prep ? [{ part, prep, length: prepLength(prep) }] : [];
  });
  const longest = Math.max(0, ...preps.map((p) => p.length));
  return preps
    .flatMap(({ part, prep, length }) =>
      prep.steps.map(
        (step): CookStep => ({
          text: step.text[locale],
          timerSec: step.timerSec,
          timerTag: step.timerTag[locale],
          plannedStartSec: longest - length + step.plannedStartSec,
          workSec: step.workSec,
          station: step.station,
          visual: step.visual,
          heat: step.heat[locale],
          ingredients: step.ingredients,
          fromProduct: part.product,
        }),
      ),
    )
    .map((step, order) => ({ step, order }))
    .sort(
      (a, b) =>
        a.step.plannedStartSec - b.step.plannedStartSec || a.order - b.order,
    )
    .map(({ step }) => step);
}

/** Les ingrédients pour un repas : chaque élément est principal, ses ingrédients en plus ne le sont pas. */
function assemblyIngredients(
  assembly: Assembly,
  catalog: readonly Product[],
): Recipe["ingredients"] {
  const all = partsOf(assembly).flatMap((part) => {
    const prep = prepOf(catalog, part);
    if (!prep) return [];
    return [
      {
        catalogKey: part.product,
        quantity: prep.quantity,
        unit: prep.unit,
        main: true,
      },
      ...prep.ingredients.map((extra) => ({
        catalogKey: extra.catalogKey,
        quantity: extra.quantity,
        unit: extra.unit,
        main: false,
      })),
    ];
  });
  // Le même produit dans deux préparations (le sel des pâtes et des haricots) : une ligne, quantités additionnées.
  const keys = all
    .map((i) => i.catalogKey)
    .filter((key, n, list) => list.indexOf(key) === n);
  return keys.map((key) => {
    const same = all.filter((i) => i.catalogKey === key);
    const first = same[0]!;
    const summable = same.every(
      (i) => i.quantity !== undefined && i.unit === first.unit,
    );
    return stripped({
      catalogKey: key,
      main: same.some((i) => i.main),
      unit: first.unit,
      quantity: summable
        ? same.reduce((sum, i) => sum + (i.quantity ?? 0), 0)
        : first.quantity,
    });
  });
}

/** Une quantité ou une unité absente n'est pas écrite (Convex refuse `undefined`). */
function stripped(
  ingredient: Recipe["ingredients"][number],
): Recipe["ingredients"][number] {
  return {
    catalogKey: ingredient.catalogKey,
    main: ingredient.main,
    ...(ingredient.quantity === undefined
      ? {}
      : { quantity: ingredient.quantity }),
    ...(ingredient.unit === undefined ? {} : { unit: ingredient.unit }),
  };
}

/**
 * Un assemblage en forme de recette (D-137) : clé faite de ses composants, nom fait de leurs noms, la couleur de
 * sa base au noyau, seule (D-163). Il se multiplie toujours, un repas par défaut ; il porte Flemme, plus les humeurs
 * de ses préparations (D-144).
 */
export function composeAssembly(
  assembly: Assembly,
  catalog: readonly Product[],
  locale: Locale,
): Recipe {
  const base =
    productOf(catalog, assembly.base.product)?.color ?? ASSEMBLY.fallback;
  const moods = new Set<Recipe["moods"][number]>(["lazy"]);
  partsOf(assembly).forEach((part) => {
    prepOf(catalog, part)?.moods.forEach((mood) => {
      moods.add(mood);
    });
  });
  const title = assemblyTitle(assembly, catalog, locale);
  return {
    key: assemblyKey(assembly),
    locale,
    title,
    short: title,
    moments: [],
    moods: [...moods],
    meals: 1,
    scalable: true,
    ingredients: assemblyIngredients(assembly, catalog),
    colors: {
      aura: base,
      aura2: base,
      ink: ASSEMBLY.ink,
      // Un seul dégradé : le cœur clair, puis la couleur de la base, seule (D-163).
      gradients: [
        {
          ...ASSEMBLY.center,
          stops: [
            { color: ASSEMBLY.light, at: 0 },
            { color: base, at: ASSEMBLY.baseStop },
            { color: base, at: 1 },
          ],
        },
      ],
    },
    steps: assemblySteps(assembly, catalog, locale),
    updatedAt: 0,
  };
}

/** Ce qu'on sait d'un produit pour le choisir : à finir (jours restants), chez toi, au placard, ou à acheter. */
export type Stock = {
  items: readonly Item[];
  now: number;
  staples: ReadonlySet<string>;
  urgentDays: number;
};

/** Le rang d'un produit : à finir d'abord, puis ce qui est chez toi, puis les placards, puis ce qui manque. */
export function availability(product: string, stock: Stock): number {
  const have = stock.items.filter(
    (item) => item.catalogKey === product && item.state === "have",
  );
  if (have.length) {
    const days = Math.min(...have.map((item) => daysLeftOf(item, stock.now)));
    return days <= stock.urgentDays ? 0 : 1;
  }
  return stock.staples.has(product) ? 2 : 3;
}

/** Les éléments possibles d'un rôle autour d'une base : ses accords, chaque préparation, les plus faisables d'abord. */
function candidates(
  base: Product,
  role: Role,
  catalog: readonly Product[],
  stock: Stock,
): Part[] {
  // Un reste au rôle simple chez toi va avec toute base, sans accord écrit (D-141).
  const leftovers = catalog
    .filter(
      (p) =>
        p.leftover &&
        p.role === role &&
        !base.pairsWith?.includes(p.key) &&
        availability(p.key, stock) <= 1,
    )
    .map((p) => p.key);
  return [...(base.pairsWith ?? []), ...leftovers]
    .flatMap((key, order) => {
      const product = productOf(catalog, key);
      if (!product || product.role !== role) return [];
      return (product.preps ?? []).map((prep, prepOrder) => ({
        part: { product: key, prep: prep.key },
        rank: availability(key, stock),
        order,
        prepOrder,
      }));
    })
    .sort(
      (a, b) =>
        a.rank - b.rank || a.order - b.order || a.prepOrder - b.prepOrder,
    )
    .map(({ part }) => part);
}

const firstPrep = (product: Product): Part | null =>
  product.preps?.[0]
    ? { product: product.key, prep: product.preps[0].key }
    : null;

/**
 * Le choix par défaut autour d'une base (D-137, D-145, D-156, D-174) : un reste prêt chez toi d'abord, féculent ou
 * légume, même s'il n'est pas à finir, et il prend la place du féculent par défaut ; sinon le féculent le plus
 * faisable. Un légume et une garniture crus n'entrent que s'ils sont à finir : ne rien jeter.
 */
export function defaultAssembly(
  base: Product,
  catalog: readonly Product[],
  stock: Stock,
): Assembly | null {
  const part = firstPrep(base);
  if (!part) return null;
  const ready = (role: Role) =>
    candidates(base, role, catalog, stock).find(
      (p) =>
        productOf(catalog, p.product)?.leftover &&
        availability(p.product, stock) <= 1,
    );
  const readyStarch = ready("starch");
  const readyVegetable = ready("vegetable");
  const starch =
    readyStarch ??
    (readyVegetable
      ? undefined
      : candidates(base, "starch", catalog, stock)[0]);
  const urgent = (p: Part | undefined) =>
    p && availability(p.product, stock) === 0 ? p : undefined;
  const vegetable =
    readyVegetable ?? urgent(candidates(base, "vegetable", catalog, stock)[0]);
  const topping = urgent(candidates(base, "topping", catalog, stock)[0]);
  return {
    base: part,
    sides: [starch, vegetable].filter((p): p is Part => p !== undefined),
    topping: topping ?? null,
  };
}

/**
 * Jeter une goutte (D-147) : elle est remplacée par un autre élément du même rôle, le reste est gardé. Une base
 * est remplacée par une autre base dont les accords couvrent les accompagnements gardés ; une garniture n'a pas
 * d'équivalent, elle s'en va. `null` : rien pour la remplacer.
 */
export function replacePart(
  assembly: Assembly,
  product: string,
  catalog: readonly Product[],
  stock: Stock,
): Assembly | null {
  if (assembly.topping?.product === product)
    return { ...assembly, topping: null };
  if (assembly.base.product === product) {
    const kept = [
      ...assembly.sides,
      ...(assembly.topping ? [assembly.topping] : []),
    ];
    const next = catalog
      .filter(
        (p) =>
          p.role === "base" &&
          p.key !== product &&
          kept.every((part) => p.pairsWith?.includes(part.product)),
      )
      .map((p, order) => ({ p, rank: availability(p.key, stock), order }))
      .sort((a, b) => a.rank - b.rank || a.order - b.order)
      .map(({ p }) => firstPrep(p))
      .find((part): part is Part => part !== null);
    return next ? { ...assembly, base: next } : null;
  }
  const side = assembly.sides.find((part) => part.product === product);
  const base = productOf(catalog, assembly.base.product);
  const role = productOf(catalog, product)?.role;
  if (!side || !base || !role) return null;
  const taken = partsOf(assembly);
  const next = candidates(base, role, catalog, stock).find(
    (part) =>
      !samePart(part, side) &&
      !taken.some((t) => t.product === part.product && !samePart(t, side)),
  );
  return next
    ? {
        ...assembly,
        sides: assembly.sides.map((part) => (part === side ? next : part)),
      }
    : null;
}

/**
 * Maintenir le noyau (D-147) : un élément de ses accords qui n'y est pas encore, ce qui est à finir d'abord, puis
 * ce qui est chez toi (un légume, une garniture), six gouttes au plus. `null` : plus rien à ajouter, l'agent
 * inventera (D-142).
 */
export function addPart(
  assembly: Assembly,
  catalog: readonly Product[],
  stock: Stock,
): Assembly | null {
  const base = productOf(catalog, assembly.base.product);
  if (!base || partsOf(assembly).length >= MAX_PARTS) return null;
  const taken = new Set(partsOf(assembly).map((part) => part.product));
  const next = (base.pairsWith ?? [])
    .flatMap((key, order) => {
      const product = productOf(catalog, key);
      const part = product ? firstPrep(product) : null;
      if (!product || !part || taken.has(key)) return [];
      if (product.role === "topping" && assembly.topping) return [];
      const rank = availability(key, stock);
      // Seulement ce qui est chez toi : un ajout n'envoie pas aux courses.
      return rank <= 1 ? [{ part, role: product.role, rank, order }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order)[0];
  if (!next) return null;
  return next.role === "topping"
    ? { ...assembly, topping: next.part }
    : { ...assembly, sides: [...assembly.sides, next.part] };
}

/** Met un produit dans un assemblage : une garniture, ou à la place de l'accompagnement du même rôle. */
function withProduct(assembly: Assembly, product: Product): Assembly {
  const part = firstPrep(product);
  if (!part) return assembly;
  if (product.role === "topping") return { ...assembly, topping: part };
  return { ...assembly, sides: [...assembly.sides, part] };
}

/**
 * Les assemblages du deck (D-139) : un par produit à finir, base ou accompagnement (une base manquante s'il le
 * faut, elle viendra en goutte pâle), et un autour d'une base présente même quand rien n'urge. Jamais deux de la
 * même base.
 */
export function proposedAssemblies(
  catalog: readonly Product[],
  stock: Stock,
): Assembly[] {
  const live = stock.items
    .filter(
      (item) =>
        item.state === "have" &&
        item.catalogKey !== undefined &&
        productOf(catalog, item.catalogKey)?.role !== undefined,
    )
    .sort((a, b) => daysLeftOf(a, stock.now) - daysLeftOf(b, stock.now));
  const found: Assembly[] = [];
  const add = (assembly: Assembly | null) => {
    if (
      !assembly ||
      found.some((a) => a.base.product === assembly.base.product)
    )
      return;
    found.push(assembly);
  };
  live
    .filter(
      (item) =>
        !item.isReserve && daysLeftOf(item, stock.now) <= stock.urgentDays,
    )
    .forEach((item) => {
      const product = productOf(catalog, item.catalogKey!)!;
      if (product.role === "base") {
        add(defaultAssembly(product, catalog, stock));
        return;
      }
      // Un accompagnement à finir cherche sa base par les accords : une base présente d'abord.
      const base = catalog
        .filter(
          (b) =>
            b.role === "base" &&
            b.pairsWith?.includes(product.key) &&
            !found.some((a) => a.base.product === b.key),
        )
        .map((b, order) => ({ b, rank: availability(b.key, stock), order }))
        .sort((x, y) => x.rank - y.rank || x.order - y.order)[0]?.b;
      const around = base ? defaultAssembly(base, catalog, stock) : null;
      if (!around) return;
      add(
        partsOf(around).some((part) => part.product === product.key)
          ? around
          : product.role === "starch"
            ? {
                ...around,
                sides: [
                  ...around.sides.filter(
                    (part) =>
                      productOf(catalog, part.product)?.role !== "starch",
                  ),
                  firstPrep(product)!,
                ],
              }
            : withProduct(around, product),
      );
    });
  const present = live.find(
    (item) =>
      productOf(catalog, item.catalogKey!)?.role === "base" &&
      !found.some((a) => a.base.product === item.catalogKey),
  );
  if (present)
    add(
      defaultAssembly(productOf(catalog, present.catalogKey!)!, catalog, stock),
    );
  return found;
}

/**
 * Une humeur dans la famille d'un assemblage (D-138, D-156) : chacune prend ce que les données marquent de son
 * humeur, sans produit à part. Léger ajoute un légume léger ; Gourmand prend un féculent gourmand (la purée), et une
 * garniture chez toi seulement si sa préparation est marquée gourmande ; Flemme garde la base et le féculent le plus
 * rapide. `null` : l'humeur ne change rien ici, elle cherche ailleurs.
 */
export function moodAssembly(
  assembly: Assembly,
  mood: Recipe["moods"][number],
  catalog: readonly Product[],
  stock: Stock,
): Assembly | null {
  const base = productOf(catalog, assembly.base.product);
  if (!base) return null;
  const carries = (part: Part) =>
    prepOf(catalog, part)?.moods.includes(mood) ?? false;
  const roleOf = (part: Part) => productOf(catalog, part.product)?.role;
  if (mood === "light") {
    if (partsOf(assembly).some(carries)) return null;
    const vegetable = candidates(base, "vegetable", catalog, stock).find(
      carries,
    );
    return vegetable
      ? {
          ...assembly,
          sides: [
            ...assembly.sides.filter((part) => roleOf(part) !== "vegetable"),
            vegetable,
          ],
        }
      : null;
  }
  if (mood === "indulgent") {
    const starch = assembly.sides.find((part) => roleOf(part) === "starch");
    const rich =
      starch && carries(starch)
        ? starch
        : candidates(base, "starch", catalog, stock).find(carries);
    const topping =
      assembly.topping ??
      candidates(base, "topping", catalog, stock).find(
        (part) => carries(part) && availability(part.product, stock) <= 1,
      ) ??
      null;
    const next: Assembly = {
      ...assembly,
      sides: rich
        ? [...assembly.sides.filter((part) => roleOf(part) !== "starch"), rich]
        : assembly.sides,
      topping,
    };
    return assemblyKey(next) === assemblyKey(assembly) ? null : next;
  }
  // Flemme : la base et le féculent le plus rapide, sans courses.
  const fastest = candidates(base, "starch", catalog, stock)
    .filter((part) => availability(part.product, stock) <= 2)
    .map((part) => ({ part, length: prepLength(prepOf(catalog, part)!) }))
    .sort((a, b) => a.length - b.length)[0]?.part;
  const next: Assembly = {
    base: assembly.base,
    sides: fastest ? [fastest] : [],
    topping: null,
  };
  return assemblyKey(next) === assemblyKey(assembly) ? null : next;
}

/**
 * Complète une clé d'assemblage dite par l'agent (« steak », « steak+pasta », « potatoes.mashed ») : la première
 * préparation d'un produit sans préparation dite, chaque produit à son rôle ; sans accompagnement, le choix par
 * défaut de la base. `null` : la base n'en est pas une.
 */
export function resolveAssemblyKey(
  loose: string,
  catalog: readonly Product[],
  stock: Stock,
): Assembly | null {
  if (!isAssemblyKey(loose)) return null;
  const parts = loose
    .slice(ASSEMBLY_PREFIX.length)
    .split("+")
    .flatMap((text): Part[] => {
      const [key, prepKey] = text.split(".");
      const product = key ? productOf(catalog, key) : undefined;
      const prep =
        product?.preps?.find((p) => p.key === prepKey) ?? product?.preps?.[0];
      return product && prep ? [{ product: product.key, prep: prep.key }] : [];
    });
  const [base, ...rest] = parts;
  const baseProduct = base ? productOf(catalog, base.product) : undefined;
  if (!base || baseProduct?.role !== "base") return null;
  if (!rest.length) return defaultAssembly(baseProduct, catalog, stock);
  const roleOf = (part: Part) => productOf(catalog, part.product)?.role;
  return {
    base,
    sides: rest.filter((part) => {
      const role = roleOf(part);
      return role === "starch" || role === "vegetable";
    }),
    topping: rest.find((part) => roleOf(part) === "topping") ?? null,
  };
}

/**
 * Des restes « plat entier » au plat (D-141) : un assemblage d'un seul composant, sa base, un produit de reste.
 * Toucher le réchauffe ; le tirer vers l'agent veut dire « mangé » (D-135).
 */
export function leftoverDishOf(
  key: string,
  catalog: readonly Product[],
): Product | null {
  const assembly = parseAssemblyKey(key, catalog);
  if (!assembly || assembly.sides.length || assembly.topping) return null;
  const base = productOf(catalog, assembly.base.product);
  return base?.leftover ? base : null;
}

/**
 * Le plat cité par un pourquoi (« Pour pâtes carbo », D-167) : le nom court d'une recette, dans sa langue (D-053),
 * ou le nom composé d'un assemblage (D-163) ; `undefined` si la recette a disparu.
 */
export function dishNameOf(
  key: string,
  recipes: readonly { key: string; short: string }[],
  catalog: readonly Product[],
  locale: Locale,
): string | undefined {
  const assembly = parseAssemblyKey(key, catalog);
  const name = assembly
    ? assemblyTitle(assembly, catalog, locale)
    : recipes.find((r) => r.key === key)?.short;
  return name === undefined ? undefined : lower(name);
}
