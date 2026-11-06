import { ConvexReactClient } from "convex/react";

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url)
  throw new Error(
    "EXPO_PUBLIC_CONVEX_URL is missing (.env.local or EAS profile).",
  );

/** L'adresse du déploiement : `dev` en développement, `prod` dans le profil EAS `preview` (D-007). */
export const deploymentUrl = url;

/** Un seul client pour toute l'app. */
export const convex = new ConvexReactClient(url, {
  unsavedChangesWarning: false,
});
