import { applyIntent, type Intent } from "@/features/fridge/logic/rows";
import { textKey, type ViewRow } from "./itemView";
import type { Product } from "./products";

/**
 * Une écriture en attente (D-036, D-164) : créée sur le téléphone, gardée tant que Convex ne l'a pas confirmée,
 * rejouée après une coupure ou une relance. Elle vise un produit (sa clé, ou le mot tapé hors ligne) et dit une
 * intention ; `at` est l'heure du geste : rejouée tard, elle ne gagne que si rien de plus récent n'a touché sa partie.
 */
export type PendingWrite = {
  id: string;
  catalogKey?: string;
  text?: string;
  intent: Intent;
  at: number;
};

/** La ligne qu'une écriture vise : sa clé, la clé que Convex a donnée au mot tapé, sinon le mot lui-même. */
export function targetOf(
  write: Pick<PendingWrite, "catalogKey" | "text">,
  aliases: ReadonlyMap<string, string> = new Map(),
): string {
  if (write.catalogKey) return write.catalogKey;
  const key = textKey(write.text ?? "");
  return aliases.get(key) ?? key;
}

/**
 * Ce que l'app montre : les dernières lignes connues de Convex, avec les écritures en attente rejouées dans l'ordre,
 * par les mêmes fonctions que Convex (`applyIntent`). Une écriture déjà prise en compte ne change rien de plus.
 */
export function applyPending(
  known: readonly ViewRow[],
  pending: readonly PendingWrite[],
  options: {
    catalog?: readonly Product[];
    aliases?: ReadonlyMap<string, string>;
  } = {},
): ViewRow[] {
  const byKey = new Map(known.map((row) => [row.catalogKey, row]));
  pending.forEach((write) => {
    const key = targetOf(write, options.aliases);
    const row = byKey.get(key);
    const applied = applyIntent(key, row, write.intent, write.at, {
      product: options.catalog?.find((p) => p.key === key),
    }).row;
    if (!applied) {
      byKey.delete(key);
      return;
    }
    const text = row?.text ?? (write.catalogKey ? undefined : write.text);
    byKey.set(
      key,
      text && key.startsWith("text:") ? { ...applied, text } : applied,
    );
  });
  return [...byKey.values()];
}

/** Retire de la file les écritures confirmées par Convex. */
export function withoutConfirmed(
  pending: readonly PendingWrite[],
  confirmed: ReadonlySet<string>,
): PendingWrite[] {
  return pending.filter((write) => !confirmed.has(write.id));
}
