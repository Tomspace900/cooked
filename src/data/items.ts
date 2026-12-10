import { useMutation } from "convex/react";
import { getFunctionName } from "convex/server";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Intent, Row } from "@/features/fridge/logic/rows";
import { api } from "../../convex/_generated/api";
import { itemsStore } from "./itemsStore";
import { type Item, itemsOf, textKey, type ViewRow } from "./itemView";
import { useProducts } from "./products";
import { serverTrouble, useServerQuery } from "./serverTrouble";

export type { Item, ViewRow };

/** Les lignes (D-164) : Convex, ou ce que le téléphone a gardé (D-036) ; `undefined` si rien n'est encore connu. */
export function useRows(): ViewRow[] | undefined {
  return useSyncExternalStore(itemsStore.subscribe, itemsStore.getSnapshot);
}

/** Les bulles de chez toi et de la liste, lues avec leur produit (D-166) ; `undefined` si rien n'est encore connu. */
export function useItems(): Item[] | undefined {
  const rows = useRows();
  const catalog = useProducts();
  return useMemo(
    () => (rows ? itemsOf(rows, catalog) : undefined),
    [rows, catalog],
  );
}

/** Les lignes à l'instant d'un geste, écritures en attente comprises (le rendu React peut avoir une image de retard). */
export function rowsNow(): ViewRow[] {
  return itemsStore.getSnapshot() ?? [];
}

/** La ligne d'un produit à l'instant, qu'on la vise par sa clé ou par le mot tapé hors ligne qui l'est devenu. */
export function rowNow(catalogKey: string): ViewRow | undefined {
  const key = itemsStore.aliasOf(catalogKey);
  const rows = rowsNow();
  return (
    rows.find((r) => r.catalogKey === key) ??
    rows.find((r) => r.catalogKey === catalogKey)
  );
}

/** La clé de produit qu'a reçue un mot tapé hors ligne (`text:ail` → `garlic`) ; sinon la clé telle quelle. */
export function productKeyOf(catalogKey: string): string {
  return itemsStore.aliasOf(catalogKey);
}

/** Le produit et les mots tapés hors ligne qui le sont devenus : tout ce qui nomme ses bulles. */
export function productKeysOf(catalogKey: string): string[] {
  return itemsStore.keysOf(itemsStore.aliasOf(catalogKey));
}

/** Ce qu'une écriture vise : un produit connu, ou le mot tapé hors ligne (D-166). */
export type Target = { catalogKey?: string; text?: string };

/**
 * Écrire les gestes : chaque écriture vise un produit, dit une intention et porte l'heure du geste ; elle passe par
 * la file, gardée sur le téléphone tant que Convex ne l'a pas confirmée (D-036, D-164).
 */
export function useItemWriter(): {
  write: (target: Target, intent: Intent, at?: number) => void;
  undoable: (target: Target, intent: Intent, at?: number) => () => void;
} {
  return useMemo(() => {
    const write = (target: Target, intent: Intent, at = Date.now()) => {
      // Un mot tapé hors ligne garde son texte tant que Convex ne lui a pas donné de clé.
      const key = target.catalogKey
        ? itemsStore.aliasOf(target.catalogKey)
        : undefined;
      itemsStore.write({
        id: newClientId(),
        ...(key && !key.startsWith("text:")
          ? { catalogKey: key }
          : { text: target.text }),
        intent,
        at,
      });
    };
    return {
      write,
      /** Écrire, et rendre de quoi remettre la ligne telle qu'elle était (goutte de retour, D-082). */
      undoable: (target: Target, intent: Intent, at = Date.now()) => {
        const key = target.catalogKey ?? textKey(target.text ?? "");
        const before = rowNow(key);
        write(target, intent, at);
        return () =>
          write({ catalogKey: key, text: target.text }, restoreOf(before));
      },
    };
  }, []);
}

/** La ligne telle qu'elle était : ses parties d'avant, ou rien (elle s'efface). */
function restoreOf(row: ViewRow | undefined): Intent {
  return {
    kind: "restore",
    ...(row?.home ? { home: row.home } : {}),
    ...(row?.list ? { list: row.list } : {}),
  };
}

/** Démo du `dev` (D-034) : disponible ou non, et la jouer pour un compte vide. */
export function useDemo(): {
  available: boolean | undefined;
  play: (rows: Row[]) => void;
} {
  const available = useServerQuery(api.demo.available, {});
  const playDemo = useMutation(api.items.playDemo);
  const play = useCallback(
    (rows: Row[]) => {
      const source = getFunctionName(api.items.playDemo);
      playDemo({ rows }).then(
        () => serverTrouble.report(source, null),
        (error: unknown) => serverTrouble.report(source, error),
      );
    },
    [playDemo],
  );
  return { available, play };
}

const ID_RADIX = 36;
const ID_RANDOM = 10;

/** Identifiant d'une écriture créée sur le téléphone (D-036) : unique pour un seul téléphone qui écrit. */
export function newClientId(): string {
  return `${Date.now().toString(ID_RADIX)}-${Math.random()
    .toString(ID_RADIX)
    .slice(2, 2 + ID_RANDOM)}`;
}
