import { useEffect, useRef } from "react";
import { useRecipes, useRecipesDemo } from "@/data/recipes";
import type { Locale } from "@/i18n/translate";
import { demoRecipes } from "./data/demoRecipes";

/**
 * Sur `dev`, un compte sans recette reçoit les 14 recettes de démo, écrites dans la langue du téléphone (D-053,
 * D-054). Sur `prod`, rien : la base vient de la session recettes. Convex refuse de jouer la démo deux fois.
 */
export function useDemoRecipes(locale: Locale): void {
  const recipes = useRecipes();
  const demo = useRecipesDemo();
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current || !demo.available || !recipes || recipes.length > 0)
      return;
    asked.current = true;
    demo.play(demoRecipes(locale));
  }, [recipes, demo, locale]);
}
