import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { COOK, DISH, FONTS, FRAME, TIMER_BUBBLES } from "@/design/tokens";
import { TimerBubbleMatter } from "./matter/TimerBubbleMatter";

export type TimerBubble = {
  id: string;
  /** Le nom du minuteur (« riz »). */
  tag: string;
  /** Le temps restant (« 12:34 »), ou « prêt ». */
  left: string;
  /** La part de temps restant (0..1). */
  level: number;
  accessibilityLabel: string;
};

type Props = {
  bubbles: readonly TimerBubble[];
  /** Le liquide et l'aura du plat ; le verre et l'encre du thème. */
  liquid: readonly string[];
  aura: string;
  jar: string;
  ink: string;
  scale: number;
  originY: number;
  /** En cuisine : en colonne en haut à droite ; sur le plat : sur le sommet du noyau, puis de part et d'autre. */
  place: "cook" | "dish";
  onPress: (id: string) => void;
};

/**
 * Les minuteurs en cours, en bulles (D-122, Thomas 2026-11-26) : sur le plat quand on est sorti de la cuisine, en
 * cuisine pour les minuteurs des autres étapes. Leur liquide descend avec le temps restant ; les toucher ramène sur
 * leur étape. Au moins 48 dp.
 */
export function TimerBubbles({
  bubbles,
  liquid,
  aura,
  jar,
  ink,
  scale: k,
  originY,
  place,
  onPress,
}: Props) {
  if (!bubbles.length) return null;
  const b = TIMER_BUBBLES;
  const size = (place === "cook" ? b.cookR : b.dishR) * 2 * k;
  const frame = size * (1 + b.halo * 2);
  const at = (i: number) => {
    if (place === "cook")
      return {
        left: (FRAME.width - COOK.pills.right) * k - size - (frame - size) / 2,
        top: originY + COOK.pills.top * k + i * (size + COOK.pills.gap * k),
      };
    const side = i % 2 === 1 ? 1 : -1;
    const angle =
      ((b.angle + side * Math.ceil(i / 2) * b.step) * Math.PI) / 180;
    const x = DISH.core.x + Math.cos(angle) * b.distance;
    const y = DISH.core.y + Math.sin(angle) * b.distance;
    return {
      left: x * k - frame / 2,
      top: originY + y * k - frame / 2,
    };
  };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {bubbles.map((bubble, i) => (
        <GestureDetector
          key={bubble.id}
          gesture={Gesture.Tap()
            .runOnJS(true)
            .onEnd(() => onPress(bubble.id))}
        >
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={bubble.accessibilityLabel}
            onAccessibilityTap={() => onPress(bubble.id)}
            style={[styles.bubble, { width: frame, height: frame }, at(i)]}
          >
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <TimerBubbleMatter
                size={size}
                level={bubble.level}
                liquid={liquid}
                aura={aura}
                jar={jar}
              />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.tag,
                { color: ink, fontSize: b.tag * k, maxWidth: size * 0.9 },
              ]}
            >
              {bubble.tag}
            </Text>
            <Text style={[styles.left, { color: ink, fontSize: b.left * k }]}>
              {bubble.left}
            </Text>
          </View>
        </GestureDetector>
      ))}
    </View>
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
