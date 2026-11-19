import { MATTER } from "@/design/tokens";

const HOURS_PER_DAY = 24;

/** Erreur provoquée en mode développeur : une requête vers une fonction absente, ou un rendu qui échoue. */
export type Fault = "query" | "render";

export function parseFault(value: string | undefined): Fault | undefined {
  return value === "query" || value === "render" ? value : undefined;
}

/** Gluant du banc de chauffe : `0` sans, `full` ou `quarter` en pleine ou quart de résolution, demi sinon. */
export function parseGoo(
  value: string | undefined,
): "full" | "half" | "quarter" | "off" {
  if (value === "0") return "off";
  return value === "full" || value === "quarter" ? value : "half";
}

/** Intensité du liquide du banc, en pourcentage (`liquid=100`) : de 0 à 1, `MATTER.liquidAlpha` par défaut. */
export function parseLiquid(value: string | undefined): number {
  const percent = Number(value);
  if (value === undefined || value === "" || Number.isNaN(percent))
    return MATTER.liquidAlpha;
  return Math.min(1, Math.max(0, percent / 100));
}

/** Contour des bulles du banc : `on` (toujours), `0` (jamais), s'efface en se remplissant sinon. */
export function parseRim(value: string | undefined): "on" | "fade" | "off" {
  if (value === "0") return "off";
  return value === "on" ? "on" : "fade";
}

/** Heure simulée passée en paramètre de route (« 19.75 » ou « 19h45 »), ou rien. */
export function parseHour(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const match = value.match(/^(\d{1,2})(?:h(\d{2})?|\.(\d+))?$/);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = match[2]
    ? Number(match[2]) / 60
    : match[3]
      ? Number(`0.${match[3]}`)
      : 0;
  const hour = hours + minutes;
  return hour >= 0 && hour < HOURS_PER_DAY ? hour : undefined;
}
