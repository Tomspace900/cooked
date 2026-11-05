import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";
import { secureStorage } from "./secureStorage";

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url)
  throw new Error(
    "EXPO_PUBLIC_CONVEX_URL is missing (.env.local or EAS profile).",
  );

/** Un seul client pour toute l'app : `dev` en développement, `prod` dans le profil EAS `preview` (D-007). */
const convex = new ConvexReactClient(url, { unsavedChangesWarning: false });

export function DataProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={convex} storage={secureStorage}>
      {children}
    </ConvexAuthProvider>
  );
}
