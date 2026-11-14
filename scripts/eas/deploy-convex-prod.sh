#!/usr/bin/env bash
# Déploie Convex `prod` avant de compiler Cooked (D-060), comme geodoku le fait au build Vercel.
#
# Lancé par EAS après l'installation des dépendances (script `eas-build-post-install` de package.json).
# Ne déploie que sur un build EAS du profil `preview`, et seulement si la clé de déploiement de `prod`
# (`CONVEX_DEPLOY_KEY`, variable secrète de l'environnement EAS `production`, posée par Thomas) est là.
# Les builds `development` et les releases locales ne déploient rien.
#
# Garde-fou : la clé doit viser le déploiement de l'app (`EXPO_PUBLIC_CONVEX_URL` du profil), sinon le build
# s'arrête plutôt que de livrer un APK en décalage avec ses fonctions. La clé n'est jamais affichée.
#
# Essai à blanc en local (rien n'est déployé sans clé) :
#   EAS_BUILD=true EAS_BUILD_PROFILE=preview bash scripts/eas/deploy-convex-prod.sh
set -euo pipefail

if [ "${EAS_BUILD:-}" != "true" ] || [ "${EAS_BUILD_PROFILE:-}" != "preview" ]; then
  echo "Convex : pas un build EAS preview (profil « ${EAS_BUILD_PROFILE:-local} »), rien à déployer."
  exit 0
fi

if [ -z "${CONVEX_DEPLOY_KEY:-}" ]; then
  echo "Convex : pas de CONVEX_DEPLOY_KEY dans l'environnement EAS production, prod n'est pas déployé." >&2
  exit 0
fi

# Une clé de production s'écrit « prod:<déploiement>|<secret> » : seul le nom avant « | » est lu.
KEY_TARGET="${CONVEX_DEPLOY_KEY%%|*}"
KEY_DEPLOYMENT="${KEY_TARGET#prod:}"
APP_DEPLOYMENT="$(echo "${EXPO_PUBLIC_CONVEX_URL:-}" | sed -E 's#^https://([^.]+)\..*$#\1#')"

if [ "$KEY_TARGET" = "$KEY_DEPLOYMENT" ] || [ "$KEY_DEPLOYMENT" != "$APP_DEPLOYMENT" ]; then
  echo "Convex : la clé ne vise pas le prod de l'app ($APP_DEPLOYMENT). Build arrêté, rien n'est déployé." >&2
  exit 1
fi

echo "Convex : déploiement de prod ($APP_DEPLOYMENT) avant la compilation."
# Sans CONVEX_DEPLOYMENT : c'est la clé, et elle seule, qui choisit le déploiement.
env -u CONVEX_DEPLOYMENT pnpm exec convex deploy --typecheck enable
# Le catalogue de départ (D-063) : n'ajoute que les produits absents, n'écrase jamais ce que l'agent a complété.
env -u CONVEX_DEPLOYMENT pnpm exec convex run products:seed
