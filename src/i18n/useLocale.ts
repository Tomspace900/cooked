import { useLocales } from "expo-localization";
import { useCallback } from "react";
import {
  type Locale,
  localeFromLanguageCode,
  type MessageKey,
  type MessageParams,
  translate,
} from "./translate";

/** Langue du téléphone et fonction de traduction liée (D-011). */
export function useLocale(): {
  locale: Locale;
  t: (key: MessageKey, params?: MessageParams) => string;
} {
  const locale = localeFromLanguageCode(useLocales()[0]?.languageCode);
  const t = useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
  return { locale, t };
}
