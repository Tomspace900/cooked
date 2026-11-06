import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Deux apps côte à côte sur le Pixel (choix de Thomas, fin de Phase 1) : la vraie, sur `prod`, et « Cooked dev »,
 * branchée sur `dev` (profil EAS `development`, ou `APP_VARIANT=development` en local). Identifiant et schéma de
 * liens propres à chacune, pour qu'elles ne se remplacent pas et que `cooked://` aille toujours à la vraie.
 */
const isDev = process.env.APP_VARIANT === "development";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: isDev ? "Cooked dev" : "Cooked",
  slug: "cooked",
  scheme: isDev ? "cookeddev" : "cooked",
  android: {
    ...config.android,
    package: isDev ? "fr.thomasgendron.cooked.dev" : "fr.thomasgendron.cooked",
  },
});
