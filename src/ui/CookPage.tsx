import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { COOK, FONTS, MOTION, TYPE } from "@/design/tokens";

type Props = {
  scale: number;
  originY: number;
  ink: string;
  calm: boolean;
  eyebrow: string;
  delay: string | null;
  title: string;
  heat: string;
  ingredients: string[];
  /** « dans 12 min », ou rien quand c'est le moment (D-154). */
  startsIn: string | null;
  text: string;
  /** Le visuel du poste, à gauche des ingrédients. */
  visual?: ReactNode;
  /** La partition, en bas. */
  score?: ReactNode;
  /** Le bas de la colonne des minuteurs (cadre 390) : le visuel et ses ingrédients commencent en dessous. */
  clearTop: number;
  /** Change à chaque étape : la page monte en place. */
  stepKey: string;
};

/**
 * La page d'une étape (captures 05 et 06), sans consigne de geste (D-123) : en haut l'étape et « prêt vers », le
 * plat, le visuel, le feu et les ingrédients, puis « dans 12 min » s'il le faut et l'étape, la partition en bas. Le minuteur de
 * l'étape est une bulle en haut à droite, et l'étape suivante ne s'écrit plus : un glissement y mène (Thomas,
 * 2026-11-27 : « il faut les informations directement à l'écran, pas besoin de plus »). Les gestes sont ceux de la
 * surface qui la porte.
 */
export function CookPage({
  scale: k,
  originY,
  ink,
  calm,
  eyebrow,
  delay,
  title,
  heat,
  ingredients,
  startsIn,
  text,
  visual,
  score,
  clearTop,
  stepKey,
}: Props) {
  const enter = calm
    ? undefined
    : FadeIn.duration(COOK.rise.ms).easing(Easing.bezier(...MOTION.settle));
  const color = { color: ink };

  return (
    <View
      style={[
        styles.page,
        {
          paddingTop: originY + COOK.pad.top * k,
          paddingHorizontal: COOK.pad.side * k,
          paddingBottom: COOK.pad.bottom * k,
          gap: COOK.gap * k,
        },
      ]}
      pointerEvents="none"
    >
      <View
        style={{
          gap: COOK.gap * k,
          minHeight: Math.max(0, clearTop - COOK.pad.top) * k,
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={COOK.eyebrowMinScale}
          style={[
            styles.eyebrow,
            color,
            {
              fontSize: TYPE.eyebrow * k,
              letterSpacing: TYPE.eyebrow * TYPE.eyebrowTracking * k,
              maxWidth: COOK.eyebrowWidth * k,
            },
          ]}
        >
          {eyebrow.toUpperCase()}
          {delay ? <Text style={styles.delay}>{` ${delay}`}</Text> : null}
        </Text>
        <Text
          android_hyphenationFrequency="none"
          textBreakStrategy="simple"
          numberOfLines={COOK.title.lines}
          adjustsFontSizeToFit
          minimumFontScale={COOK.title.minScale}
          style={[
            styles.title,
            color,
            {
              fontSize: COOK.title.size * k,
              lineHeight: COOK.title.size * COOK.title.lineHeight * k,
              maxWidth: COOK.title.width * k,
            },
          ]}
        >
          {title}
        </Text>
      </View>

      <Animated.View
        key={`top-${stepKey}`}
        entering={enter}
        style={[styles.row, { gap: COOK.visual.gap * k }]}
      >
        <View
          style={{
            width: COOK.visual.width * k,
            height: COOK.visual.height * k,
          }}
        >
          {visual}
        </View>
        <View style={[styles.side, { gap: COOK.ingredient.gap * k }]}>
          {heat ? (
            <Text
              // Un seul mot tient sur une ligne : sur deux, Android le coupe au milieu plutôt que de le réduire
              // (« frémisseme / nt », checklist de la Phase 4).
              numberOfLines={heat.includes(" ") ? 2 : 1}
              adjustsFontSizeToFit
              minimumFontScale={COOK.heatMinScale}
              android_hyphenationFrequency="none"
              style={[styles.heat, color, { fontSize: COOK.heat * k }]}
            >
              {heat}
            </Text>
          ) : null}
          {ingredients.map((line) => (
            <Text
              key={line}
              style={[
                styles.ingredient,
                color,
                {
                  fontSize: COOK.ingredient.size * k,
                  lineHeight:
                    COOK.ingredient.size * COOK.ingredient.lineHeight * k,
                },
              ]}
            >
              {line}
            </Text>
          ))}
        </View>
      </Animated.View>

      <View style={[styles.step, { gap: (COOK.gap - 3) * k }]}>
        {startsIn ? (
          <Text
            style={[
              styles.now,
              color,
              {
                fontSize: COOK.now.size * k,
                letterSpacing: COOK.now.size * COOK.now.tracking * k,
              },
            ]}
          >
            {startsIn.toUpperCase()}
          </Text>
        ) : null}
        <Animated.Text
          key={`text-${stepKey}`}
          entering={enter}
          style={[
            styles.text,
            color,
            {
              fontSize: COOK.text.size * k,
              lineHeight: COOK.text.size * COOK.text.lineHeight * k,
            },
          ]}
        >
          {text}
        </Animated.Text>
      </View>
      <View style={styles.bottom}>{score}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill, alignItems: "flex-start" },
  eyebrow: { fontFamily: FONTS.uiSemiBold },
  delay: { fontFamily: FONTS.uiBold, letterSpacing: 0.5 },
  title: { fontFamily: FONTS.displayBold },
  row: { flexDirection: "row", alignItems: "center", width: "100%" },
  side: { flex: 1, minWidth: 0 },
  heat: { fontFamily: FONTS.displaySemiBold },
  ingredient: { fontFamily: FONTS.ui },
  step: { width: "100%" },
  bottom: { marginTop: "auto", width: "100%" },
  now: { fontFamily: FONTS.uiSemiBold },
  text: { fontFamily: FONTS.voice },
});
