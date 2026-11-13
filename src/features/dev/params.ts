const HOURS_PER_DAY = 24;

/** Erreur provoquée en mode développeur : une requête vers une fonction absente, ou un rendu qui échoue. */
export type Fault = "query" | "render";

export function parseFault(value: string | undefined): Fault | undefined {
  return value === "query" || value === "render" ? value : undefined;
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
