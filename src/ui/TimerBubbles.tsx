import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import {
  COOK,
  DISH,
  FONTS,
  FRAME,
  GESTURES,
  MOTION,
  TIMER_BUBBLES,
} from "@/design/tokens";
import { TimerBubbleMatter } from "./matter/TimerBubbleMatter";

export type TimerBubble = {
  id: string;
  /** Le nom du minuteur (« riz »). */
  tag: string;
  /** Le temps restant (« 12:34 »), sa durée avant d'être lancé, ou « prêt ». */
  left: string;
  /** La part de temps restant (0..1). */
  level: number;
  accessibilityLabel: string;
  /**
   * Le minuteur de l'étape à l'écran (Thomas, 2026-11-27) : en tête de colonne, plus gros. La toucher le lance, la
   * maintenir l'arrête ; la surface de la cuisine reconnaît ces gestes sur elle (`bubbleAt`), la bulle les montre.
   */
  here?: {
    /** Prêt à lancer : la bulle vide respire. */
    ready: boolean;
    holding: boolean;
    /** Change à chaque refus : la bulle frémit. */
    shiver: number;
  };
};

type Props = {
  bubbles: readonly TimerBubble[];
  /** Le liquide et l'aura du plat ; le verre et l'encre du thème. */
  liquid: readonly string[];
  aura: string;
  jar: string;
  ink: string;
  /** L'ombre des textes du thème : le nom et le décompte se lisent aussi sur un liquide clair. */
  shadow: { color: string; radius: number };
  scale: number;
  originY: number;
  calm: boolean;
  /** En cuisine : en colonne en haut à droite ; sur le plat : sur le sommet du noyau, puis de part et d'autre. */
  place: "cook" | "dish";
  onPress: (id: string) => void;
};

type Placed = { bubble: TimerBubble; size: number; left: number; top: number };

/** La place de chaque bulle : en cuisine, une colonne calée à droite ; sur le plat, en éventail sur le noyau. */
function placeAll(
  bubbles: readonly TimerBubble[],
  place: "cook" | "dish",
  k: number,
  originY: number,
): Placed[] {
  const b = TIMER_BUBBLES;
  let y = originY + COOK.pills.top * k;
  return bubbles.map((bubble, i) => {
    const size =
      (bubble.here ? b.stepR : place === "cook" ? b.cookR : b.dishR) * 2 * k;
    const frame = size * (1 + b.halo * 2);
    if (place === "cook") {
      const top = y - (frame - size) / 2;
      y += size + COOK.pills.gap * k;
      return {
        bubble,
        size,
        left: (FRAME.width - COOK.pills.right) * k - size - (frame - size) / 2,
        top,
      };
    }
    const side = i % 2 === 1 ? 1 : -1;
    const angle =
      ((b.angle + side * Math.ceil(i / 2) * b.step) * Math.PI) / 180;
    const x = DISH.core.x + Math.cos(angle) * b.distance;
    const cy = DISH.core.y + Math.sin(angle) * b.distance;
    return {
      bubble,
      size,
      left: x * k - frame / 2,
      top: originY + cy * k - frame / 2,
    };
  });
}

/** La bulle sous le doigt (coordonnées de l'écran), dans une zone d'au moins 48 dp ; `null` à côté. */
export function bubbleAt(
  bubbles: readonly TimerBubble[],
  place: "cook" | "dish",
  k: number,
  originY: number,
  x: number,
  y: number,
): TimerBubble | null {
  const halo = TIMER_BUBBLES.halo;
  const hit = placeAll(bubbles, place, k, originY).find(
    ({ size, left, top }) => {
      const frame = size * (1 + halo * 2);
      return (
        Math.hypot(x - (left + frame / 2), y - (top + frame / 2)) <=
        Math.max(size / 2, (GESTURES.minTouchDp / 2) * k)
      );
    },
  );
  return hit?.bubble ?? null;
}

/** Le bas de la colonne des bulles en cuisine, dans le cadre 390 : la page commence son visuel en dessous. */
export function columnBottom(bubbles: readonly TimerBubble[]): number {
  const b = TIMER_BUBBLES;
  if (!bubbles.length) return 0;
  return bubbles.reduce<number>(
    (y, bubble) => y + (bubble.here ? b.stepR : b.cookR) * 2 + COOK.pills.gap,
    COOK.pills.top,
  );
}

/**
 * Les minuteurs en cours, en bulles (D-122, Thomas 2026-11-26) : sur le plat quand on est sorti de la cuisine, en
 * cuisine pour le minuteur de l'étape et ceux des autres étapes. Leur liquide descend avec le temps restant ; toucher
 * celle d'une autre étape ramène sur son étape. Au moins 48 dp.
 */
export function TimerBubbles({
  bubbles,
  liquid,
  aura,
  jar,
  ink,
  shadow,
  scale: k,
  originY,
  calm,
  place,
  onPress,
}: Props) {
  if (!bubbles.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {placeAll(bubbles, place, k, originY).map((placed) => (
        <Bubble
          key={placed.bubble.id}
          placed={placed}
          liquid={liquid}
          aura={aura}
          jar={jar}
          ink={ink}
          shadow={shadow}
          scale={k}
          calm={calm}
          onPress={onPress}
        />
      ))}
    </View>
  );
}

function Bubble({
  placed: { bubble, size, left, top },
  liquid,
  aura,
  jar,
  ink,
  shadow,
  scale: k,
  calm,
  onPress,
}: {
  placed: Placed;
  liquid: readonly string[];
  aura: string;
  jar: string;
  ink: string;
  shadow: { color: string; radius: number };
  scale: number;
  calm: boolean;
  onPress: (id: string) => void;
}) {
  const b = TIMER_BUBBLES;
  const here = bubble.here;
  const frame = size * (1 + b.halo * 2);
  const textShadow = {
    textShadowColor: shadow.color,
    textShadowRadius: shadow.radius * b.shadow,
  };
  const hold = useSharedValue(0);
  const breathe = useSharedValue(0);
  const shake = useSharedValue(0);
  const holding = here?.holding ?? false;
  const ready = here?.ready ?? false;
  const shiver = here?.shiver ?? 0;
  // Le compte des refus est celui de la séance : une bulle qui arrive avec une étape le trouve déjà au-dessus de 0,
  // elle ne frémit qu'à un refus vu pendant qu'elle est là (Thomas, 2026-11-28 : « il arrive en vibrant »).
  const seenShiver = useRef(shiver);

  // Maintenir arrête le minuteur : l'anneau se ferme après le même temps mort que celui du noyau (D-123).
  useEffect(() => {
    hold.value = holding
      ? withDelay(
          GESTURES.holdRingDelay,
          withTiming(1, {
            duration: MOTION.dur.cookRing,
            easing: Easing.linear,
          }),
        )
      : 0;
  }, [holding, hold]);
  useEffect(() => {
    breathe.value =
      ready && !calm
        ? withRepeat(
            withTiming(1, {
              duration: MOTION.loops.breathe / 2,
              easing: Easing.inOut(Easing.sin),
            }),
            -1,
            true,
          )
        : withTiming(0, { duration: MOTION.dur.text });
  }, [ready, calm, breathe]);
  useEffect(() => {
    if (shiver === seenShiver.current) return;
    seenShiver.current = shiver;
    if (calm) return;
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
  const moving = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * k },
      { scale: 1 + b.breathe * breathe.value },
    ],
  }));

  const body = (
    <Animated.View
      accessible
      accessibilityRole={here ? "text" : "button"}
      accessibilityLabel={bubble.accessibilityLabel}
      onAccessibilityTap={here ? undefined : () => onPress(bubble.id)}
      pointerEvents={here ? "none" : "auto"}
      style={[
        styles.bubble,
        { width: frame, height: frame, left, top },
        moving,
      ]}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <TimerBubbleMatter
          size={size}
          level={bubble.level}
          liquid={liquid}
          aura={aura}
          jar={jar}
          calm={calm}
          hold={here ? hold : undefined}
          ink={ink}
        />
      </View>
      {bubble.tag ? (
        <Text
          numberOfLines={1}
          style={[
            styles.tag,
            { color: ink, fontSize: b.tag * k, maxWidth: size * 0.9 },
            textShadow,
          ]}
        >
          {bubble.tag}
        </Text>
      ) : null}
      <Text
        style={[
          styles.left,
          { color: ink, fontSize: (here ? b.stepLeft : b.left) * k },
          textShadow,
        ]}
      >
        {bubble.left}
      </Text>
    </Animated.View>
  );
  // La bulle de l'étape n'a pas de détecteur à elle : la surface de la cuisine prend le toucher et le maintien sur elle.
  if (here) return body;
  return (
    <GestureDetector
      gesture={Gesture.Tap()
        .runOnJS(true)
        .onEnd(() => onPress(bubble.id))}
    >
      {body}
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  tag: { fontFamily: FONTS.uiSemiBold },
  left: { fontFamily: FONTS.uiBold, fontVariant: ["tabular-nums"] },
});
