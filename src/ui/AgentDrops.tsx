import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import {
  FONTS,
  GESTURES,
  MATTER,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import { lighter, mixRgb, parseHex, shade } from "./matter/color";

export type Drop = {
  key: string;
  label: string;
  /** Couleur du produit : la goutte a celle de sa bulle (retour de Thomas). */
  color: string;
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
/** Au-dessus de cette luminance (0..1), le texte est sombre ; en dessous (café, cacao), il est clair. */
const LIGHT_PRODUCT = 0.6;
const LUMA = [0.299, 0.587, 0.114] as const;
const CHANNEL_MAX = 255;

/**
 * Le liquide plein d'une bulle (même dégradé que `liquidFull` dans matterKit) : blanc en haut à gauche, la couleur
 * du produit, puis son ombre, éclaircies comme le liquide des bulles (D-100).
 */
function liquidOf(color: string): string {
  const k = MATTER.liquidLighten;
  return `radial-gradient(circle at 38% 30%, ${MATTER.white} 0%, ${lighter(color, k)} 45%, ${lighter(shade(color, 0.25, 1), k)} 100%)`;
}

/** Encre lisible sur le liquide éclairci d'une couleur de produit. */
function inkOn(color: string, dark: string): string {
  const [r, g, b] = mixRgb(
    parseHex(color),
    [CHANNEL_MAX, CHANNEL_MAX, CHANNEL_MAX],
    MATTER.liquidLighten,
  );
  const luma = (LUMA[0] * r + LUMA[1] * g + LUMA[2] * b) / CHANNEL_MAX;
  return luma > LIGHT_PRODUCT ? dark : MATTER.white;
}

/** Gouttes de suggestion au-dessus de l'agent (handoff/docs/04) : elles tombent en place, une à une. */
export function AgentDrops({ theme, scale, drops, onPick }: Props) {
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
                : { backgroundImage: liquidOf(drop.color) }),
            }}
          >
            <Text
              style={{
                fontFamily: FONTS.uiSemiBold,
                fontSize: DROP.size * k,
                color: drop.listed ? th.ink : inkOn(drop.color, th.drop.ink),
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
