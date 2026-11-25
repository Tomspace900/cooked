import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { COOK, FONTS, GESTURES, TIMER_PILLS } from "@/design/tokens";
import { hexAlpha } from "./matter/color";

export type TimerPill = {
  id: string;
  text: string;
  ringing: boolean;
  accessibilityLabel: string;
};

type Props = {
  pills: readonly TimerPill[];
  ink: string;
  scale: number;
  originY: number;
  /** En cuisine : en colonne en haut à droite ; sur le plat : en arc sur le haut du noyau (D-122, D-132). */
  place: "cook" | { cx: number; cy: number };
  onPress: (id: string) => void;
};

/**
 * Les pastilles des minuteurs : elles décomptent. Sur le plat, autour du noyau, quand on est sorti de la cuisine
 * (D-122) ; en cuisine, les minuteurs des autres étapes. Toucher une pastille ramène sur son étape.
 */
export function TimerPills({
  pills,
  ink,
  scale: k,
  originY,
  place,
  onPress,
}: Props) {
  if (!pills.length) return null;
  const look = place === "cook" ? COOK.pills : TIMER_PILLS;
  const height = Math.max(look.height * k, GESTURES.minTouchDp);
  const pill = (p: TimerPill, style: object) => (
    <GestureDetector
      key={p.id}
      gesture={Gesture.Tap()
        .runOnJS(true)
        .onEnd(() => onPress(p.id))}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={p.accessibilityLabel}
        onAccessibilityTap={() => onPress(p.id)}
        style={[
          styles.pill,
          style,
          {
            minHeight: height,
            paddingHorizontal: look.padX * k,
            backgroundColor: hexAlpha(
              ink,
              p.ringing && place === "cook"
                ? COOK.pills.ringingAlpha
                : look.alpha,
            ),
          },
        ]}
      >
        <Text style={[styles.text, { color: ink, fontSize: look.size * k }]}>
          {p.text}
        </Text>
      </View>
    </GestureDetector>
  );

  if (place === "cook")
    return (
      <View
        pointerEvents="box-none"
        style={[
          styles.column,
          {
            right: COOK.pills.right * k,
            top: originY + COOK.pills.top * k,
            gap: COOK.pills.gap * k,
          },
        ]}
      >
        {pills.map((p) => pill(p, {}))}
      </View>
    );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {pills.map((p, i) => {
        // La première au sommet, les suivantes de part et d'autre.
        const side = i % 2 === 1 ? 1 : -1;
        const angle =
          ((TIMER_PILLS.angle + side * Math.ceil(i / 2) * TIMER_PILLS.step) *
            Math.PI) /
          180;
        const x = place.cx + Math.cos(angle) * TIMER_PILLS.distance;
        const y = place.cy + Math.sin(angle) * TIMER_PILLS.distance;
        return (
          <View
            key={p.id}
            pointerEvents="box-none"
            style={[
              styles.anchor,
              {
                left: (x - TIMER_PILLS.anchorWidth / 2) * k,
                width: TIMER_PILLS.anchorWidth * k,
                top: originY + y * k - height / 2,
              },
            ]}
          >
            {pill(p, styles.centered)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { position: "absolute", alignItems: "flex-end" },
  anchor: { position: "absolute", alignItems: "center" },
  pill: {
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  centered: { minWidth: 0 },
  text: { fontFamily: FONTS.uiSemiBold, fontVariant: ["tabular-nums"] },
});
