import { createMMKV } from "react-native-mmkv";
import type { CookSession } from "@/features/cook/logic/cookSession";
import type { Row } from "@/features/fridge/logic/rows";
import { deploymentUrl } from "./client";
import type { PendingWrite } from "./outbox";
import type { Product } from "./products";
import type { Recipe } from "./recipes";

/**
 * Ce que le téléphone garde pour démarrer sans réseau (D-005, D-036) : la dernière liste reçue de Convex, les
 * écritures en attente, les recettes (en lecture seule, D-052), et le fait qu'une session a été ouverte. Clés propres au déploiement : les données de
 * `dev` ne se montrent jamais dans une build `prod`.
 */
const storage = createMMKV({ id: "cooked" });

/** Les plats poussés du moment (D-050) : écartés jusqu'au moment suivant, même si l'app est relancée. */
export type PushedDishes = { stamp: string; keys: string[] };

const scope = deploymentUrl.replace(/[^a-zA-Z0-9]/g, "");
const KEYS = {
  // Versionnées (D-164) : le cache et la file de l'ancienne forme sont abandonnés au premier lancement.
  known: `${scope}.items.rows.v2`,
  pending: `${scope}.items.pending.v2`,
  session: `${scope}.session.open`,
  recipes: `${scope}.recipes.known`,
  pushed: `${scope}.dish.pushed`,
  products: `${scope}.products.known`,
  cook: `${scope}.cook.session`,
} as const;

function read<T>(key: string): T | null {
  const raw = storage.getString(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const localStore = {
  /** `null` : rien reçu de Convex sur ce téléphone pour l'instant. */
  readKnown: (): Row[] | null => read<Row[]>(KEYS.known),
  saveKnown: (rows: readonly Row[]) =>
    storage.set(KEYS.known, JSON.stringify(rows)),
  readPending: (): PendingWrite[] => read<PendingWrite[]>(KEYS.pending) ?? [],
  savePending: (pending: readonly PendingWrite[]) =>
    storage.set(KEYS.pending, JSON.stringify(pending)),
  /** `null` : aucune liste de recettes reçue sur ce téléphone. */
  readRecipes: (): Recipe[] | null => read<Recipe[]>(KEYS.recipes),
  saveRecipes: (recipes: readonly Recipe[]) =>
    storage.set(KEYS.recipes, JSON.stringify(recipes)),
  /** `null` : aucun catalogue reçu sur ce téléphone. */
  readProducts: (): Product[] | null => read<Product[]>(KEYS.products),
  saveProducts: (products: readonly Product[]) =>
    storage.set(KEYS.products, JSON.stringify(products)),
  readPushed: (): PushedDishes | null => read<PushedDishes>(KEYS.pushed),
  savePushed: (pushed: PushedDishes) =>
    storage.set(KEYS.pushed, JSON.stringify(pushed)),
  /** La séance de cuisine en cours (D-127) : `null` sans séance. */
  readCookSession: (): CookSession | null => read<CookSession>(KEYS.cook),
  saveCookSession: (session: CookSession | null) =>
    session
      ? storage.set(KEYS.cook, JSON.stringify(session))
      : storage.remove(KEYS.cook),
  hasSession: (): boolean => storage.getBoolean(KEYS.session) ?? false,
  setSession: (open: boolean) => storage.set(KEYS.session, open),
};
