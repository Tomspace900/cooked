import { en } from "./locales/en";
import { fr, type MessageKey } from "./locales/fr";

export type Locale = "fr" | "en";
export type { MessageKey };
export type MessageParams = Record<string, string | number>;

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { fr, en };

/** La langue suit celle du téléphone : français si le téléphone est en français, anglais sinon (D-011). */
export function localeFromLanguageCode(
  languageCode: string | null | undefined,
): Locale {
  return languageCode === "fr" ? "fr" : "en";
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: MessageParams,
): string {
  const template = MESSAGES[locale][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

/** Joint une liste en langue naturelle : « poulet, crème et soja ». */
export function joinList(locale: Locale, items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")}${translate(locale, "list.and")}${items[items.length - 1]}`;
}

/** Un nombre et ce qui le suit restent sur la même ligne (« 250 g », « 2 oignons ») : une espace insécable. */
export function keepNumbersTogether(text: string): string {
  return text.replace(/(\d) (?=[\p{L}°%])/gu, "$1\u00A0");
}

/**
 * Les listes du bandeau restent courtes : les `max` premiers, puis « et 12 autres » (D-073). Un seul nom de plus
 * se dit en entier, jamais « et 1 autres ».
 */
export function shortList(
  locale: Locale,
  items: readonly string[],
  max = 3,
): string {
  if (items.length <= max + 1) return joinList(locale, items);
  return joinList(locale, [
    ...items.slice(0, max),
    translate(locale, "list.more", { count: items.length - max }),
  ]);
}
