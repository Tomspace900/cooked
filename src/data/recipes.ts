import { useConvexAuth, useMutation } from "convex/react";
import { getFunctionName } from "convex/server";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { localStore, type PushedDishes } from "./localStore";
import { serverTrouble, useServerQuery } from "./serverTrouble";

/** Une recette telle que l'app la lit (sans les champs internes de Convex). */
export type Recipe = Omit<Doc<"recipes">, "_id" | "_creationTime" | "userId">;
/** Une recette telle qu'un fichier d'import ou la démo la décrit (D-052, D-054). */
export type RecipeInput = Omit<Recipe, "lastCookedAt" | "updatedAt">;
export type RecipeStep = Recipe["steps"][number];

type Listener = () => void;

/**
 * Les recettes côté téléphone : la dernière liste reçue de Convex, gardée sur le disque pour que le plat marche
 * hors ligne et au démarrage sans réseau (D-052). En lecture seule : rien ne s'écrit hors ligne.
 *
 * Exception d'architecture : un magasin au niveau du module, comme `itemsStore`, lu avant tout rendu.
 */
let known: Recipe[] | null = localStore.readRecipes();
const listeners = new Set<Listener>();

const recipesStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): Recipe[] | null => known,
  setKnown(recipes: Recipe[]) {
    known = recipes;
    localStore.saveRecipes(recipes);
    listeners.forEach((listener) => {
      listener();
    });
  },
};

/** Les recettes : Convex, ou ce que le téléphone a gardé ; `undefined` si rien n'est encore connu. */
export function useRecipes(): Recipe[] | undefined {
  return (
    useSyncExternalStore(recipesStore.subscribe, recipesStore.getSnapshot) ??
    undefined
  );
}

/** Relie les recettes du téléphone à Convex : chaque nouvelle liste devient la copie gardée. Ne dessine rien. */
export function RecipesSync() {
  const { isAuthenticated } = useConvexAuth();
  const docs = useServerQuery(api.recipes.list, isAuthenticated ? {} : "skip");
  useEffect(() => {
    if (!docs) return;
    recipesStore.setKnown(
      docs.map(({ _id, _creationTime, userId, ...recipe }) => recipe),
    );
  }, [docs]);
  return null;
}

/** Démo du `dev` (D-034, D-053) : disponible ou non, et jouer les recettes pour un compte qui n'en a pas. */
export function useRecipesDemo(): {
  available: boolean | undefined;
  play: (recipes: RecipeInput[]) => void;
} {
  const available = useServerQuery(api.demo.available, {});
  const playDemo = useMutation(api.recipes.playDemo);
  const play = useCallback(
    (recipes: RecipeInput[]) => {
      const source = getFunctionName(api.recipes.playDemo);
      playDemo({ recipes }).then(
        () => serverTrouble.report(source, null),
        (error: unknown) => serverTrouble.report(source, error),
      );
    },
    [playDemo],
  );
  return { available, play };
}

/** Les plats poussés, gardés sur le téléphone (D-050). */
export function usePushedDishes(): [
  PushedDishes | null,
  (pushed: PushedDishes) => void,
] {
  const [pushed, setPushed] = useState(() => localStore.readPushed());
  const save = useCallback((next: PushedDishes) => {
    localStore.savePushed(next);
    setPushed(next);
  }, []);
  return [pushed, save];
}
