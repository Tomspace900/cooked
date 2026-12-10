/**
 * Une ligne par produit (D-164) : ce qu'il y a chez toi (`home`) et sur la liste (`list`), et ce que chaque
 * écriture en fait. Fonctions pures partagées par Convex (`convex/items.ts`, les outils de l'agent) et par le
 * téléphone (la file hors ligne) : la vue montrée en attendant Convex et ce que Convex écrit ne peuvent pas diverger.
 *
 * Exception d'architecture : importé par `convex/`, ce module n'importe que des valeurs pures, par chemin relatif
 * (le bundler de Convex ne connaît pas l'alias `@/`). Ses types recopient les validateurs de `convex/schema.ts` :
 * `tsc` vérifie qu'ils restent d'accord là où Convex lui passe ses documents.
 */
import { DAY_MS } from "./shelfLife";

/** D'où le copilote sait qu'un produit est là, ou pourquoi il est sur la liste (D-167). */
export type WhySource =
  | "shopping"
  | "told"
  | "added"
  | "rebuy"
  | "recipe"
  | "cooked"
  | "finished";

/** Le pourquoi (D-167) : le téléphone en fait la phrase, dans sa langue et à son heure (`whyText`). */
export type Why = {
  source: WhySource;
  at: number;
  /** Source `recipe` : la clé de la recette, ou d'un assemblage (`assembly:<base>+…`). */
  recipe?: string;
};

export type LeftoverKind = "dish" | "ingredient";

/** Chez toi (D-164) : la bulle de l'écran Chez toi. */
export type Home = {
  /** 0..1 : taille (frais) ou niveau (réserve). */
  quantity: number;
  /** L'échéance fermée, la plus proche des paquets fusionnés (D-165) ; l'ouverture se calcule à part (`expiryOf`). */
  expiresAt?: number;
  /** La date a été dite (D-097) : elle prime sur tout calcul. */
  expiryTold?: boolean;
  /** Ouvert (D-179) : l'échéance devient la plus proche de la date fermée et de l'ouverture. */
  openedAt?: number;
  /** Entré chez toi : le début de sa trace (D-168). */
  since: number;
  why: Why;
  /** Un reste (D-135, D-136) : ses portions, et s'il fait un plat entier ou un ingrédient. */
  portions?: number;
  leftoverKind?: LeftoverKind;
  /** Une idée a été demandée pour le finir (D-142) : une fois par séjour chez toi. */
  ideaAskedAt?: number;
  /** La dernière écriture gagne, partie par partie (D-036, D-164). */
  updatedAt: number;
};

/** Sur la liste (D-164) : la bulle du magasin. */
export type ListPart = {
  state: "buy" | "taken";
  why: Why;
  updatedAt: number;
};

/** Une ligne d'items, vivante tant que `home` ou `list` existe. */
export type Row = { catalogKey: string; home?: Home; list?: ListPart };

/** Comment un produit sort de chez toi (D-169). */
export type Ending = "finished" | "cooked" | "thrown";

/** Un séjour chez toi, de l'entrée à la sortie (D-168). */
export type Trace = {
  catalogKey: string;
  since: number;
  endedAt: number;
  ending: Ending;
  why: Why;
  quantity: number;
  portions?: number;
  openedAt?: number;
};

/** Ce qu'un paquet apporte chez toi, rangé ou dit (D-165). */
export type Arrival = {
  why: Why;
  expiresAt?: number;
  expiryTold?: boolean;
  /** 1 par défaut : une bulle pleine. */
  quantity?: number;
  portions?: number;
  leftoverKind?: LeftoverKind;
};

/** Ce qu'une écriture veut faire d'une ligne (D-164). `at` est l'heure du geste ou de la phrase. */
export type Intent =
  /** Sur la liste (ajout, racheter) ; déjà dessus : rien ne change. */
  | { kind: "list"; why: Why }
  | { kind: "take" }
  | { kind: "untake" }
  /** Enlevé de la liste sans être acheté : aucune trace (D-169). */
  | { kind: "unlist" }
  /** Rangé : la liste est quittée, le paquet arrive chez toi ou s'y fond (D-165). */
  | { kind: "stow"; arrival: Arrival }
  /** Dit ou ajouté chez toi : la liste aussi est quittée (D-069). */
  | { kind: "have"; arrival: Arrival }
  /** Sorti de chez toi, avec une trace ; `relist` : une réserve finie repart vers la liste (D-028). */
  | { kind: "end"; ending: Ending; relist?: Why }
  /** L'ombre (D-168) : la ligne telle qu'elle était avant le geste, et la trace de cette sortie à retirer. */
  | { kind: "restore"; home?: Home; list?: ListPart; endedAt?: number }
  /** Taille ou niveau baissé sans finir : ouvre le produit s'il a une durée ouvert (D-179). */
  | { kind: "setLevel"; quantity: number }
  /** Des portions d'un reste mangées ; zéro : fini (D-135, D-169). */
  | { kind: "setPortions"; portions: number }
  /** Une date dite (D-097) ou recalculée (`told` faux). */
  | { kind: "setExpiry"; expiresAt?: number; told: boolean }
  /** Ouvert, dit à l'agent (D-179). */
  | { kind: "open"; openedAt: number };

/** Ce que le produit apporte à une ligne : sa durée et son endroit une fois ouvert (D-179). */
export type RowProduct = { openedShelfLifeDays?: number; openedPlace?: string };

export type Applied = {
  /** `undefined` : plus rien chez toi ni sur la liste, la ligne s'efface. */
  row: Row | undefined;
  /** La trace d'une sortie de chez toi (D-168). */
  trace?: Trace;
  /** L'ombre : la sortie dont la trace s'efface, repérée par son heure. */
  untrace?: number;
};

const LIST_KINDS: ReadonlySet<Intent["kind"]> = new Set([
  "list",
  "take",
  "untake",
  "unlist",
]);

const after = (part: { updatedAt: number } | undefined, at: number) =>
  part === undefined || at >= part.updatedAt;

/**
 * Une écriture rejouée tard ne gagne que si rien de plus récent n'a touché sa partie (D-036, D-164) : une écriture
 * de la liste se compare à la liste seule (une coche faite hors ligne reste valable après une sortie de chez toi) ;
 * une écriture de chez toi se compare à `home` et à la dernière sortie du produit (`lastEndedAt`).
 */
export function isStale(
  row: Row | undefined,
  intent: Intent,
  at: number,
  lastEndedAt?: number,
): boolean {
  if (intent.kind === "restore") return false;
  if (LIST_KINDS.has(intent.kind)) return !after(row?.list, at);
  if (intent.kind === "stow") return row?.list === undefined;
  return (
    !after(row?.home, at) || (lastEndedAt !== undefined && at < lastEndedAt)
  );
}

/** L'échéance la plus proche ; sans date, plus loin que tout. */
function nearest(a: number | undefined, b: number | undefined) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return Math.min(a, b);
}

/**
 * Un paquet chez toi (D-165) : il naît, ou se fond dans celui qui est là. La bulle redevient pleine et garde la date
 * la plus proche (une date dite garde la priorité tant qu'elle est la plus proche), l'entrée du premier paquet et
 * son ouverture ; le pourquoi est le dernier connu ; les portions d'un même reste s'additionnent.
 */
export function arrive(
  home: Home | undefined,
  arrival: Arrival,
  at: number,
): Home {
  const fresh: Home = {
    quantity: arrival.quantity ?? 1,
    since: at,
    why: arrival.why,
    updatedAt: at,
    ...(arrival.expiresAt === undefined
      ? {}
      : { expiresAt: arrival.expiresAt }),
    ...(arrival.expiryTold ? { expiryTold: true } : {}),
    ...(arrival.portions === undefined ? {} : { portions: arrival.portions }),
    ...(arrival.leftoverKind ? { leftoverKind: arrival.leftoverKind } : {}),
  };
  if (!home) return fresh;
  const expiresAt = nearest(home.expiresAt, arrival.expiresAt);
  const told =
    (home.expiryTold === true && home.expiresAt === expiresAt) ||
    (arrival.expiryTold === true && arrival.expiresAt === expiresAt);
  const portions =
    home.portions === undefined && arrival.portions === undefined
      ? undefined
      : (home.portions ?? 0) + (arrival.portions ?? 0);
  const { expiresAt: _e, expiryTold: _t, portions: _p, ...kept } = home;
  return {
    ...kept,
    quantity: Math.max(home.quantity, arrival.quantity ?? 1),
    why: arrival.why,
    updatedAt: at,
    ...(expiresAt === undefined ? {} : { expiresAt }),
    ...(told ? { expiryTold: true } : {}),
    ...(portions === undefined ? {} : { portions }),
    ...(home.leftoverKind || arrival.leftoverKind
      ? { leftoverKind: home.leftoverKind ?? arrival.leftoverKind }
      : {}),
  };
}

function withParts(
  catalogKey: string,
  home: Home | undefined,
  list: ListPart | undefined,
): Row | undefined {
  if (!home && !list) return undefined;
  return {
    catalogKey,
    ...(home ? { home } : {}),
    ...(list ? { list } : {}),
  };
}

function traceOf(
  catalogKey: string,
  home: Home,
  ending: Ending,
  at: number,
): Trace {
  return {
    catalogKey,
    since: home.since,
    endedAt: at,
    ending,
    why: home.why,
    quantity: home.quantity,
    ...(home.portions === undefined ? {} : { portions: home.portions }),
    ...(home.openedAt === undefined ? {} : { openedAt: home.openedAt }),
  };
}

/**
 * Ce qu'une écriture fait d'une ligne (D-164 à D-169, D-179). Une écriture périmée (`isStale`) ne change rien ;
 * une écriture qui vise une partie absente non plus (cocher ce qui n'est plus sur la liste, finir ce qui n'est plus
 * là) : la même écriture rejouée deux fois n'écrit qu'une fois.
 */
export function applyIntent(
  catalogKey: string,
  row: Row | undefined,
  intent: Intent,
  at: number,
  options: { product?: RowProduct; lastEndedAt?: number } = {},
): Applied {
  const same: Applied = { row };
  if (isStale(row, intent, at, options.lastEndedAt)) return same;
  const home = row?.home;
  const list = row?.list;
  const keep = (h: Home | undefined, l: ListPart | undefined): Applied => ({
    row: withParts(catalogKey, h, l),
  });

  switch (intent.kind) {
    case "list":
      return list
        ? same
        : keep(home, { state: "buy", why: intent.why, updatedAt: at });
    case "take":
    case "untake": {
      if (!list) return same;
      const state = intent.kind === "take" ? "taken" : "buy";
      return keep(home, { ...list, state, updatedAt: at });
    }
    case "unlist":
      return list ? keep(home, undefined) : same;
    case "stow":
      return keep(arrive(home, intent.arrival, at), undefined);
    case "have":
      return keep(
        arrive(home, intent.arrival, at),
        after(list, at) ? undefined : list,
      );
    case "end": {
      if (!home) return same;
      const relist =
        intent.relist && !list
          ? { state: "buy" as const, why: intent.relist, updatedAt: at }
          : list;
      return {
        row: withParts(catalogKey, undefined, relist),
        trace: traceOf(catalogKey, home, intent.ending, at),
      };
    }
    case "restore":
      return {
        row: withParts(catalogKey, intent.home, intent.list),
        ...(intent.endedAt === undefined ? {} : { untrace: intent.endedAt }),
      };
    case "setLevel": {
      if (!home) return same;
      const opens =
        options.product?.openedShelfLifeDays !== undefined &&
        home.openedAt === undefined &&
        home.portions === undefined &&
        intent.quantity < home.quantity;
      return keep(
        {
          ...home,
          quantity: intent.quantity,
          ...(opens ? { openedAt: at } : {}),
          updatedAt: at,
        },
        list,
      );
    }
    case "setPortions": {
      if (!home) return same;
      if (intent.portions <= 0)
        return applyIntent(
          catalogKey,
          row,
          { kind: "end", ending: "finished" },
          at,
          options,
        );
      return keep({ ...home, portions: intent.portions, updatedAt: at }, list);
    }
    case "setExpiry": {
      if (!home) return same;
      const { expiresAt: _e, expiryTold: _t, ...rest } = home;
      return keep(
        {
          ...rest,
          ...(intent.expiresAt === undefined
            ? {}
            : { expiresAt: intent.expiresAt }),
          ...(intent.told ? { expiryTold: true } : {}),
          updatedAt: at,
        },
        list,
      );
    }
    case "open":
      if (!home || home.portions !== undefined) return same;
      return keep({ ...home, openedAt: intent.openedAt, updatedAt: at }, list);
  }
}

/**
 * L'échéance qu'on montre (D-179) : une date dite prime ; sinon la plus proche de la date fermée et de l'ouverture
 * plus la durée ouvert du produit. Sans date : `undefined`.
 */
export function expiryOf(
  home: Pick<Home, "expiresAt" | "expiryTold" | "openedAt">,
  product?: RowProduct,
): number | undefined {
  const days = product?.openedShelfLifeDays;
  if (home.expiryTold || home.openedAt === undefined || days === undefined)
    return home.expiresAt;
  return nearest(home.expiresAt, home.openedAt + days * DAY_MS);
}

/** Une ligne ouverte compte quand l'ouverture change quelque chose à son produit (D-179). Un reste n'en a pas. */
export function isOpened(
  home: Pick<Home, "openedAt" | "portions">,
  product?: RowProduct,
): boolean {
  return (
    home.openedAt !== undefined &&
    home.portions === undefined &&
    (product?.openedShelfLifeDays !== undefined ||
      product?.openedPlace !== undefined)
  );
}
