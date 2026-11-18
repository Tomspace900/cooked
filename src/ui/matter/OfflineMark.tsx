import { Canvas, Path, Skia } from "@shopify/react-native-skia";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { AGENT_DROPS, MOTION } from "@/design/tokens";

/** Le wifi barré de la maquette 01 (repère 24 × 24). */
const WIFI_OFF = Skia.Path.MakeFromSVGString(
  "M2.5 9.2a14 14 0 0 1 19 0M5.8 12.7a9.2 9.2 0 0 1 12.4 0M9.1 16.1a4.4 4.4 0 0 1 5.8 0M4 3.5 20 20.5",
)!;
const DOT = Skia.Path.MakeFromSVGString("M12 18.7a0.9 0.9 0 1 0 0.001 0Z")!;
const VIEW = 24;
const STROKE = 1.6;

/**
 * La marque hors ligne (D-092) : un wifi barré dans le rouge d'erreur, juste après le surtitre, tant qu'il n'y a
 * pas de réseau. Avec la goutte de retour, c'est la seule icône du téléphone.
 */
export function OfflineMark({
  color,
  scale,
  label,
}: {
  color: string;
  scale: number;
  label: string;
}) {
  const size = AGENT_DROPS.offlineMark * scale;
  const k = size / VIEW;
  return (
    <Animated.View
      entering={FadeIn.duration(MOTION.dur.offlineFade)}
      exiting={FadeOut.duration(MOTION.dur.offlineFade)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: size, height: size }}
    >
      <Canvas style={{ width: size, height: size }}>
        <Path
          path={WIFI_OFF}
          color={color}
          style="stroke"
          strokeWidth={STROKE}
          strokeCap="round"
          transform={[{ scale: k }]}
        />
        <Path path={DOT} color={color} transform={[{ scale: k }]} />
      </Canvas>
    </Animated.View>
  );
}
