import type { ReactNode } from "react";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DISH, FONTS, GESTURES, TYPE } from "@/design/tokens";
import { type EndDrop, EndMatter } from "./matter/EndMatter";
import { useMatterClock } from "./useMatterClock";

type Props = {
  theme: "night" | "milk";
  scale: number;
  originY: number;
  width: number;
  height: number;
  calm: boolean;
  title: string;
  /** L'encre du plat (sur le liquide) et celle du thème (sur le verre). */
  dishInk: string;
  themeInk: string;
  liquid: readonly string[];
  aura: string;
  drops: readonly (EndDrop & { key: string; label: string })[];
  leftover: string | null;
  /** Les restes ÷ les repas. */
  level: number;
  /** La réponse de l'agent est arrivée : les ingrédients se rangent. */
  outro: boolean;
  /** Pendant l'appel, le noyau ne se tire plus. */
  waiting: boolean;
  /** La bulle des restes, dessous. */
  bubble: ReactNode;
  onConfirm: () => void;
  onBack: () => void;
  onLift: () => void;
  accessibilityLabel: string;
  accessibilityActions: { name: string; label: string }[];
  onAccessibilityAction: (name: string) => void;
};

const SPRING = { damping: 14, stiffness: 160 } as const;

/**
 * L'écran de fin de la cuisine (D-133, maquette 02) : la mise en page du plat, sans satellites ni humeurs. Le
 * noyau en verre se vide de ce qu'on a mangé ; tirer le noyau vers l'agent confirme (le geste qui ouvre la cuisine
 * depuis le plat, même seuil), toucher le noyau revient en cuisine. Les gouttes suivent le noyau.
 */
export function EndStage({
  theme,
  scale: k,
  originY,
  width,
  height,
  calm,
  title,
  dishInk,
  themeInk,
  liquid,
  aura,
  drops,
  leftover,
  level,
  outro,
  waiting,
  bubble,
  onConfirm,
  onBack,
  onLift,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
}: Props) {
  const e = DISH.end;
  const clock = useMatterClock(calm);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const fill = useSharedValue(1);
  const outroAt = useSharedValue(-1);
  const shown = useSharedValue(1);

  // Il arrive plein, puis descend à son niveau ; ensuite chaque réglage le remplit ou le vide.
  useEffect(() => {
    fill.value = calm
      ? level
      : withDelay(
          DISH.end.levelInMs,
          withTiming(level, {
            duration: DISH.end.levelMs,
            easing: Easing.bezier(0.2, 1, 0.3, 1),
          }),
        );
  }, [level, calm, fill]);
  useEffect(() => {
    if (outro) {
      outroAt.value = clock.value;
      shown.value = withTiming(0, { duration: DISH.end.plungeMs });
    }
  }, [outro, outroAt, clock, shown]);

  const pull = Gesture.Pan()
    .minDistance(0)
    .enabled(!waiting && !outro)
    .onUpdate((ev) => {
      "worklet";
      offsetX.value = (ev.translationX / k) * DISH.coreDragY * 0.5;
      offsetY.value = Math.max(0, (ev.translationY / k) * DISH.coreDragY);
    })
    .onFinalize((ev) => {
      "worklet";
      const moved = Math.hypot(ev.translationX, ev.translationY) / k;
      const pulled = offsetY.value >= e.confirmY;
      offsetX.value = calm ? 0 : withSpring(0, SPRING);
      offsetY.value = calm ? 0 : withSpring(0, SPRING);
      if (pulled) scheduleOnRN(onConfirm);
      else if (moved < GESTURES.tapMaxMove) scheduleOnRN(onBack);
    })
    .onStart(() => {
      "worklet";
      scheduleOnRN(onLift);
    });

  const follow = useAnimatedStyle(() => ({
    transform: [
      { translateX: offsetX.value * k },
      { translateY: offsetY.value * k },
    ],
    opacity: shown.value,
  }));
  const r = DISH.core.r;
  const coreInk = level >= e.inkLevel ? dishInk : themeInk;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <EndMatter
        theme={theme}
        liquid={liquid}
        aura={aura}
        drops={drops}
        leftover={leftover}
        offsetX={offsetX}
        offsetY={offsetY}
        level={fill}
        outroAt={outroAt}
        clock={clock}
        calm={calm}
        width={width}
        height={height}
        originY={originY}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, follow]}
        pointerEvents="none"
      >
        {drops.map((drop) => (
          <Text
            key={drop.key}
            numberOfLines={1}
            style={[
              styles.drop,
              {
                left: (drop.x - DISH.dropLabelWidth / 2) * k,
                top: originY + (drop.y + drop.r + 3) * k,
                width: DISH.dropLabelWidth * k,
                color: themeInk,
                fontSize: TYPE.dropName * k,
              },
            ]}
          >
            {drop.label}
          </Text>
        ))}
      </Animated.View>
      <GestureDetector gesture={pull}>
        <Animated.View
          accessible
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityActions={accessibilityActions}
          onAccessibilityAction={(ev) =>
            onAccessibilityAction(ev.nativeEvent.actionName)
          }
          style={[
            styles.core,
            {
              left: (DISH.core.x - r) * k,
              top: originY + (DISH.core.y - r) * k,
              width: r * 2 * k,
              height: r * 2 * k,
              borderRadius: r * k,
            },
            follow,
          ]}
        >
          {/* Comme le titre du noyau sur le plat : coupé entre les mots ou après un trait d'union (`breakable`), jamais au
              milieu d'un mot. */}
          <Text
            android_hyphenationFrequency="none"
            textBreakStrategy="simple"
            style={[
              styles.title,
              {
                color: coreInk,
                fontSize: TYPE.dishTitle * k,
                width: DISH.titleWidth * k,
              },
            ]}
          >
            {title}
          </Text>
        </Animated.View>
      </GestureDetector>
      {bubble}
    </View>
  );
}

const styles = StyleSheet.create({
  core: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: FONTS.displayBold, textAlign: "center" },
  drop: {
    position: "absolute",
    fontFamily: FONTS.uiSemiBold,
    textAlign: "center",
  },
});
