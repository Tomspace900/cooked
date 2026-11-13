import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONTS, FRAME, THEMES, TYPE } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import { useLocale } from "@/i18n/useLocale";
import { Band } from "@/ui/Band";
import { useDaylight } from "@/ui/useDaylight";
import { troubleMessage } from "./troubleMessages";

const HINT_FROM_BOTTOM = 128;

/**
 * Limite d'erreur d'expo-router (export `ErrorBoundary` de `_layout` et de chaque route) : une erreur de rendu ne
 * ferme plus l'app. La lumière de l'heure, le bandeau qui dit que quelque chose a coincé, et toucher l'écran,
 * n'importe où, rejoue l'écran. Les données ne sont pas perdues : le frigo et la file d'écritures vivent hors
 * des écrans (D-036). Le retour Android garde son sens : il quitte l'écran qui a coincé.
 */
export function TroubleScreen({ error, retry }: ErrorBoundaryProps) {
  const { locale, t } = useLocale();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const daylight = useDaylight();
  const th = THEMES[daylight.theme];
  const k = width / FRAME.width;
  useEffect(() => {
    console.warn("A screen got stuck.", error);
  }, [error]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("a11y.trouble.resume")}
      onPress={() => {
        haptic("confirm");
        void retry();
      }}
      style={[styles.root, { backgroundColor: th.band }]}
    >
      <Band
        theme={daylight.theme}
        scale={k}
        top={insets.top}
        message={troubleMessage(locale, "screen")}
        emphasis
      />
      <Text
        importantForAccessibility="no"
        style={[
          styles.hint,
          {
            bottom: HINT_FROM_BOTTOM * k,
            fontSize: TYPE.hint * k,
            color: th.sub,
          },
        ]}
      >
        {t("hint.trouble")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hint: {
    position: "absolute",
    left: 20,
    right: 20,
    textAlign: "center",
    fontFamily: FONTS.ui,
  },
});
