import { useRouter } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecipes } from "@/data/recipes";
import { useServerTrouble } from "@/data/serverTrouble";
import {
  DESTINATIONS,
  FONTS,
  FRAME,
  MATTER,
  THEMES,
  TYPE,
} from "@/design/tokens";
import { ambientVoice } from "@/features/trouble/troubleMessages";
import { useLocale } from "@/i18n/useLocale";
import { Band } from "@/ui/Band";
import { GooCanvas } from "@/ui/matter/GooCanvas";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { DISH_DROPS, DISH_INK } from "./data/dishDemo";
import { useDemoRecipes } from "./useDemoRecipes";

const TITLE = { x: 195, y: 300, width: 200, size: 24 } as const;
const MOODS = [
  { key: "mood.lazy", x: 80, y: 700 },
  { key: "mood.light", x: 195, y: 680 },
  { key: "mood.sweetPotato", x: 310, y: 705 },
] as const;
const MOOD_WIDTH = 76;
const MOOD_SIZE = 11.5;
const FRIDGE_SEED = { x: 347, y: 26, size: 13, hit: 56 } as const;

/**
 * Plat du moment, version Phase 0 : un plat de démonstration en goo continu (mesure de chauffe) et le point
 * du frigo pour ouvrir le frigo. Le vrai plat arrive en Phase 2.
 */
export function DishPlaceholder({ hour }: { hour?: number }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const serverStuck = useServerTrouble();
  useDemoRecipes(locale);
  // En attendant l'écran du plat (étape 6) : la première recette connue, pour voir le cache hors ligne.
  const firstRecipe = useRecipes()?.[0];
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const daylight = useDaylight(hour);
  const { calm } = useAccessibilityPreferences();
  const th = THEMES[daylight.theme];
  const k = width / FRAME.width;
  const top = insets.top;
  const fridge = DESTINATIONS.fridge[daylight.theme];

  return (
    <View style={[styles.root, { backgroundColor: th.band }]}>
      <GooCanvas
        drops={DISH_DROPS}
        light={daylight.light}
        calm={calm}
        width={width}
        height={height}
        originY={top}
      />
      <Band
        theme={daylight.theme}
        scale={k}
        top={top}
        message={ambientVoice(
          locale,
          t("dish.placeholderWhisper"),
          serverStuck,
        )}
        emphasis={false}
      />
      <Text
        android_hyphenationFrequency="none"
        textBreakStrategy="simple"
        style={{
          position: "absolute",
          left: (TITLE.x - TITLE.width / 2) * k,
          top: top + (TITLE.y - TITLE.size * 1.6) * k,
          width: TITLE.width * k,
          textAlign: "center",
          fontFamily: FONTS.displayBold,
          fontSize: TITLE.size * k,
          lineHeight: TITLE.size * 1.1 * k,
          color: DISH_INK,
        }}
      >
        {firstRecipe?.short ?? t("dish.placeholderTitle")}
      </Text>
      {MOODS.map((m) => (
        <Text
          key={m.key}
          style={{
            position: "absolute",
            left: (m.x - MOOD_WIDTH / 2) * k,
            top: top + (m.y - MOOD_SIZE) * k,
            width: MOOD_WIDTH * k,
            textAlign: "center",
            fontFamily: FONTS.uiSemiBold,
            fontSize: MOOD_SIZE * k,
            color: MATTER.darkInk,
          }}
        >
          {t(m.key)}
        </Text>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("destination.goTo", {
          place: t("destination.fridge"),
        })}
        onPress={() => router.push("/fridge")}
        style={{
          position: "absolute",
          left: (FRIDGE_SEED.x - FRIDGE_SEED.hit / 2) * k,
          top: top + (FRIDGE_SEED.y - FRIDGE_SEED.hit / 2) * k,
          width: FRIDGE_SEED.hit * k,
          height: FRIDGE_SEED.hit * k,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: FRIDGE_SEED.size * k,
            height: FRIDGE_SEED.size * k,
            borderRadius: FRIDGE_SEED.size * k,
            backgroundColor: fridge.color,
            boxShadow: `0 0 ${16 * k}px ${6 * k}px ${fridge.glow}`,
          }}
        />
        <Text
          style={{
            marginTop: 6 * k,
            fontFamily: FONTS.ui,
            fontSize: TYPE.seedLabel * k,
            color: th.sub,
          }}
        >
          {t("destination.fridge")}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
