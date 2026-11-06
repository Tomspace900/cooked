import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { FONTS, GESTURES, THEMES, type ThemeName } from "@/design/tokens";

export type Drop = {
  key: string;
  label: string;
  /** Déjà sur la liste : « ✓ », goutte translucide. */
  listed: boolean;
  accessibilityLabel: string;
};

type Props = {
  theme: ThemeName;
  scale: number;
  drops: Drop[];
  onPick: (key: string) => void;
};

const DROP = {
  size: 14,
  paddingX: 16,
  gap: 8,
  marginBottom: 14,
  stagger: 60,
} as const;
const DROP_SPRING = { damping: 11, stiffness: 180 } as const;

/** Gouttes de suggestion au-dessus du souffle (handoff/docs/04) : elles tombent en place, une à une. */
export function BreathDrops({ theme, scale, drops, onPick }: Props) {
  const th = THEMES[theme];
  const k = scale;
  return (
    <View
      style={[
        styles.row,
        { gap: DROP.gap * k, marginBottom: DROP.marginBottom * k },
      ]}
    >
      {drops.map((drop, i) => (
        <Animated.View
          key={drop.key}
          entering={ZoomIn.delay(i * DROP.stagger)
            .springify()
            .damping(DROP_SPRING.damping)
            .stiffness(DROP_SPRING.stiffness)}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={drop.accessibilityLabel}
            onPress={() => onPick(drop.key)}
            style={{
              minHeight: GESTURES.minTouchDp,
              paddingHorizontal: DROP.paddingX * k,
              borderRadius: GESTURES.minTouchDp,
              justifyContent: "center",
              ...(drop.listed
                ? { backgroundColor: th.drop.listed }
                : { backgroundImage: th.drop.background }),
            }}
          >
            <Text
              style={{
                fontFamily: FONTS.uiSemiBold,
                fontSize: DROP.size * k,
                color: drop.listed ? th.ink : th.drop.ink,
              }}
            >
              {drop.listed ? `${drop.label} ✓` : drop.label}
            </Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
});
