import type { ReactNode } from "react";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { COOK, FONTS, MOTION, TYPE } from "@/design/tokens";
import { TimerRing } from "./matter/TimerRing";

export type CookPageTimer =
  | { kind: "none" }
  | { kind: "ready" | "over" | "ringing"; text: string }
  | { kind: "running"; text: string };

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
  now: string;
  text: string;
  timer: CookPageTimer;
  next: { label: string; text: string } | null;
  /** Le visuel du poste (étape 4), à gauche des ingrédients. */
  visual?: ReactNode;
  /** La partition (étape 4), sous l'étape suivante. */
  score?: ReactNode;
  /** Change à chaque étape : la page monte en place. */
  stepKey: string;
  holding: boolean;
  /** Change à chaque refus : le minuteur frémit (D-123). */
  shiver: number;
};

/**
 * La page d'une étape (captures 05 et 06), sans consigne de geste (D-123) : en haut l'étape et « prêt vers », le
 * plat, le visuel, le feu et les ingrédients ; en bas « maintenant », l'étape, son minuteur, puis l'étape suivante.
 * Les gestes sont ceux de la surface qui la porte.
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
  now,
  text,
  timer,
  next,
  visual,
  score,
  stepKey,
  holding,
  shiver,
}: Props) {
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!shiver || calm) return;
    const d = COOK.shiver.distance;
    shake.value = withSequence(
      withRepeat(
        withSequence(
          withTiming(d, { duration: COOK.shiver.ms }),
          withTiming(-d, { duration: COOK.shiver.ms }),
        ),
        COOK.shiver.times,
      ),
      withTiming(0, { duration: COOK.shiver.ms }),
    );
  }, [shiver, calm, shake]);
  const shaken = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value * k }],
  }));
  const enter = calm
    ? undefined
    : FadeIn.duration(COOK.rise.ms).easing(Easing.bezier(...MOTION.settle));
  const color = { color: ink };
  const running = timer.kind === "running";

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
      <Text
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
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={COOK.heatMinScale}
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

      <View style={[styles.bottom, { gap: (COOK.gap - 3) * k }]}>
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
          {now.toUpperCase()}
        </Text>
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
        {timer.kind !== "none" ? (
          <Animated.View
            style={[styles.timer, { gap: COOK.timer.gap * k }, shaken]}
          >
            {timer.kind === "ready" || running ? (
              <TimerRing
                state={running ? "running" : "ready"}
                ink={ink}
                holding={holding}
                calm={calm}
                size={COOK.ring.size * k}
              />
            ) : null}
            <Text
              style={[
                running ? styles.countdown : styles.length,
                color,
                {
                  fontSize:
                    (running ? COOK.timer.running : COOK.timer.idle) * k,
                },
              ]}
            >
              {timer.text}
            </Text>
          </Animated.View>
        ) : null}
        {next ? (
          <Text
            style={[
              styles.next,
              color,
              {
                fontSize: COOK.next.size * k,
                lineHeight: COOK.next.size * COOK.next.lineHeight * k,
              },
            ]}
          >
            <Text style={styles.nextLabel}>{next.label}</Text>
            {`  ${next.text}`}
          </Text>
        ) : null}
        {score}
      </View>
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
  bottom: { marginTop: "auto", width: "100%" },
  now: { fontFamily: FONTS.uiSemiBold },
  text: { fontFamily: FONTS.voice },
  timer: { flexDirection: "row", alignItems: "center" },
  countdown: { fontFamily: FONTS.voice, fontVariant: ["tabular-nums"] },
  length: { fontFamily: FONTS.ui, fontVariant: ["tabular-nums"] },
  next: { fontFamily: FONTS.ui },
  nextLabel: { fontFamily: FONTS.uiBold },
});
