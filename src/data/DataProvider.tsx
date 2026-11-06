import { ConvexAuthProvider } from "@convex-dev/auth/react";
import type { ReactNode } from "react";
import { convex } from "./client";
import { ItemsSync } from "./ItemsSync";
import { secureStorage } from "./secureStorage";

export function DataProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={convex} storage={secureStorage}>
      <ItemsSync />
      {children}
    </ConvexAuthProvider>
  );
}
