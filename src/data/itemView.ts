import { AISLES, type AisleId } from "@/design/tokens";
import { normalize } from "@/features/fridge/logic/matcher";
import {
  expiryOf,
  isOpened,
  type LeftoverKind,
  type Row,
  type Why,
} from "@/features/fridge/logic/rows";
import type { Product } from "./products";

/** Une ligne telle que le téléphone la montre : un mot tapé hors ligne garde son texte jusqu'à Convex (D-166). */
export type ViewRow = Row & { text?: string };

/**
 * Une bulle (D-164) : une partie d'une ligne, chez toi ou sur la liste, avec ce qu'elle lit de son produit (rayon,
 * couleur, réserve, D-166). C'est ce que les écrans lisent ; seules les écritures connaissent les lignes.
 */
export type Item = {
  /** `<catalogKey>:home` ou `<catalogKey>:list` : la clé de sa bulle. */
  key: string;
  /** La clé du produit ; un mot tapé hors ligne : `text:<mot>` jusqu'à Convex. */
  catalogKey: string;
  /** Le mot tapé, tant qu'il n'est pas un produit. */
  text?: string;
  state: "have" | "buy" | "taken";
  aisle: AisleId;
  color: string;
  /** Une réserve (D-028) ; ouverte, elle se montre comme un frais (D-183). */
  isReserve: boolean;
  /** 0..1 : taille ou niveau ; 0 sur la liste. */
  quantity: number;
  /** L'échéance montrée, ouverture comprise (D-179). */
  expiresAt?: number;
  expiryTold?: boolean;
  /** Ouvert, quand l'ouverture change quelque chose à son produit (D-179). */
  openedAt?: number;
  why: Why;
  portions?: number;
  leftoverKind?: LeftoverKind;
  ideaAskedAt?: number;
};

const UNKNOWN_AISLE: AisleId = "grocery";

/** La clé de la bulle d'une partie (D-164). */
export function bubbleKey(catalogKey: string, part: "home" | "list"): string {
  return `${catalogKey}:${part}`;
}

/** La clé d'une ligne visée par un mot tapé hors ligne : comme `identityOf` du matcher. */
export function textKey(text: string): string {
  return `text:${normalize(text)}`;
}

/** Les bulles des lignes : chez toi d'abord, puis la liste, dans l'ordre des lignes. */
export function itemsOf(
  rows: readonly ViewRow[],
  catalog: readonly Product[],
): Item[] {
  const unknown = AISLES.find((a) => a.id === UNKNOWN_AISLE)!;
  return rows.flatMap((row) => {
    const product = catalog.find((p) => p.key === row.catalogKey);
    const traits = {
      catalogKey: row.catalogKey,
      ...(row.text ? { text: row.text } : {}),
      aisle: product?.aisle ?? unknown.id,
      color: product?.color ?? unknown.color,
      isReserve: product?.isReserve ?? false,
    };
    const home = row.home;
    const list = row.list;
    const expiresAt = home ? expiryOf(home, product) : undefined;
    const opened = home?.openedAt !== undefined && isOpened(home, product);
    return [
      ...(home
        ? [
            {
              key: bubbleKey(row.catalogKey, "home"),
              ...traits,
              state: "have" as const,
              // Une réserve ouverte se montre comme un frais : sa date, l'orange quand elle approche (D-183).
              isReserve: traits.isReserve && !opened,
              quantity: home.quantity,
              ...(expiresAt === undefined ? {} : { expiresAt }),
              ...(home.expiryTold ? { expiryTold: true } : {}),
              ...(opened ? { openedAt: home.openedAt } : {}),
              why: home.why,
              ...(home.portions === undefined
                ? {}
                : { portions: home.portions }),
              ...(home.leftoverKind ? { leftoverKind: home.leftoverKind } : {}),
              ...(home.ideaAskedAt === undefined
                ? {}
                : { ideaAskedAt: home.ideaAskedAt }),
            },
          ]
        : []),
      ...(list
        ? [
            {
              key: bubbleKey(row.catalogKey, "list"),
              ...traits,
              state: list.state,
              quantity: 0,
              why: list.why,
            },
          ]
        : []),
    ];
  });
}
