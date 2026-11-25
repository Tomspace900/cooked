import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DISH, FONTS, GESTURES } from "@/design/tokens";
import { MealsBall } from "./matter/MealsBall";

type Props = {
  count: number;
  /** « repas », « parts ». */
  word: string;
  ink: string;
  aura: string;
  stops: readonly { color: string; at: number }[];
  /** Séance gardée : la bulle reste visible, figée ; la tirer la fait frémir (D-132). */
  frozen: boolean;
  calm: boolean;
  scale: number;
  originY: number;
  /** Change d'un repas, en direct pendant le geste. */
  onChange: (count: number) => void;
  /** Un pas refusé (borne, bulle figée) : frémissement et double vibration. */
  onRefuse: () => void;
  /** Un toucher bref : elle frémit seulement. */
  onTap: () => void;
  accessibilityLabel: string;
  accessibilityValue: string;
  /** Les bornes : de 1 à 6 repas (D-132), de 0 au nombre de repas pour les restes (D-133). */
  min?: number;
  max?: number;
};

const SPRING = { damping: 12, stiffness: 220 } as const;

/**
 * La bulle des repas sous le noyau (D-124, D-132, D-149) : tirer ↑ ajoute un repas, ↓ en retire un, un seul pas
 * par geste, quelle que soit la hauteur, de 1 à 6. Le seul geste est tirer ; un toucher bref la fait frémir. TalkBack : un élément réglable.
 */
export function MealsBubble({
  count,
  word,
  ink,
  aura,
  stops,
  frozen,
  calm,
  scale: k,
  originY,
  onChange,
  onRefuse,
  onTap,
  accessibilityLabel,
  accessibilityValue,
  min = DISH.meals.min,
  max = DISH.meals.max,
}: Props) {
  const m = DISH.meals;
  const offset = useSharedValue(0);
  const shake = useSharedValue(0);
  const start = useSharedValue(count);
  const shown = useSharedValue(count);
  const stepped = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    shown.value = count;
    if (!calm)
      pop.value = withSequence(
        withTiming(DISH.meals.pop, { duration: DISH.meals.shiver.ms }),
        withSpring(1, SPRING),
      );
  }, [count, calm, shown, pop]);

  const shiver = () => {
    "worklet";
    if (calm) return;
    shake.value = withSequence(
      withRepeat(
        withSequence(
          withTiming(m.shiver.distance, { duration: m.shiver.ms }),
          withTiming(-m.shiver.distance, { duration: m.shiver.ms }),
        ),
        m.shiver.times,
      ),
      withTiming(0, { duration: m.shiver.ms }),
    );
  };

  const pull = Gesture.Pan()
    .minDistance(0)
    .onBegin(() => {
      "worklet";
      start.value = shown.value;
      stepped.value = 0;
    })
    .onUpdate((e) => {
      "worklet";
      const dy = e.translationY / k;
      // Elle suit le doigt, freinée : jamais plus de 22 px.
      offset.value =
        Math.sign(dy) * m.travel * (1 - Math.exp(-Math.abs(dy) / m.soften));
      // Un geste = un pas (D-149), quelle que soit la hauteur : il compte dès qu'il dépasse `stepPx`.
      if (Math.abs(dy) < m.stepPx || stepped.value !== 0) return;
      const want = start.value + (dy < 0 ? 1 : -1);
      stepped.value = 1;
      if (frozen || want < min || want > max) {
        shiver();
        scheduleOnRN(onRefuse);
        return;
      }
      shown.value = want;
      scheduleOnRN(onChange, want);
    })
    .onFinalize((e) => {
      "worklet";
      offset.value = calm ? 0 : withSpring(0, SPRING);
      const moved = Math.hypot(e.translationX, e.translationY) / k;
      if (moved < GESTURES.tapMaxMove) {
        shiver();
        scheduleOnRN(onTap);
      }
    });

  const style = useAnimatedStyle(() => {
    const stretch =
      1 + Math.min(m.stretchMax, Math.abs(offset.value) / m.stretchPer);
    return {
      transform: [
        { translateX: shake.value * k },
        { translateY: offset.value * k },
        { scaleX: 1 / stretch },
        { scaleY: stretch * pop.value },
      ],
    };
  });

  const size = m.r * 2 * k;
  return (
    <GestureDetector gesture={pull}>
      <Animated.View
        accessible
        accessibilityRole={frozen ? "text" : "adjustable"}
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={
          frozen
            ? { text: accessibilityValue }
            : { min, max, now: count, text: accessibilityValue }
        }
        accessibilityActions={
          frozen ? [] : [{ name: "increment" }, { name: "decrement" }]
        }
        onAccessibilityAction={(e) => {
          const next =
            count + (e.nativeEvent.actionName === "increment" ? 1 : -1);
          if (next < min || next > max) onRefuse();
          else onChange(next);
        }}
        style={[
          styles.bubble,
          {
            left: (m.x - m.r) * k,
            top: originY + (m.y - m.r) * k,
            width: size,
            height: size,
          },
          style,
        ]}
      >
        <View style={styles.ball} pointerEvents="none">
          <MealsBall stops={stops} aura={aura} scale={k} />
        </View>
        <Text style={[styles.count, { color: ink, fontSize: m.number * k }]}>
          {count}
        </Text>
        <Text style={[styles.word, { color: ink, fontSize: m.word * k }]}>
          {word}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ball: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  count: {
    fontFamily: FONTS.uiBold,
    fontVariant: ["tabular-nums"],
    lineHeight: undefined,
  },
  word: { fontFamily: FONTS.uiSemiBold, marginTop: 1 },
});
