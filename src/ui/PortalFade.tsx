import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { NAV_SEED } from "@/design/tokens";

/**
 * Les textes posés au-dessus de la toile (bandeau, noms du plat) s'effacent quand le portail s'ouvre : le disque est
 * dessiné dans la toile, sous eux. `portal` : l'ouverture du portail (0..1), tenue par le moteur de l'écran.
 */
export function PortalFade({
  portal,
  children,
}: {
  portal: SharedValue<number>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - portal.value / NAV_SEED.textFade),
  }));
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, style]}
    >
      {children}
    </Animated.View>
  );
}
