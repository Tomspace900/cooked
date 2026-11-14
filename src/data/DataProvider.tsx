import { ConvexAuthProvider } from "@convex-dev/auth/react";
import type { ReactNode } from "react";
import { convex } from "./client";
import { ItemsSync } from "./ItemsSync";
import { ProductsSync } from "./products";
import { RecipesSync } from "./recipes";
import { secureStorage } from "./secureStorage";

export function DataProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={convex} storage={secureStorage}>
      <ItemsSync />
      <RecipesSync />
      <ProductsSync />
      {children}
    </ConvexAuthProvider>
  );
}
