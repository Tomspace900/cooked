import {
  Canvas,
  Circle,
  RadialGradient,
  vec,
} from "@shopify/react-native-skia";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { DISH, FRAME, MOTION, type Rgb } from "@/design/tokens";
import { rgba } from "./color";

type Props = {
  /** Centre du portail, en px du cadre (là où était le point). */
  x: number;
  y: number;
  /** La couleur de la destination (D-057), qui se fond dans la lumière du bas de l'écran. */
  color: string;
  below: Rgb;
  width: number;
  height: number;
  originY: number;
  calm: boolean;
};

/**
 * Portail vers un autre écran (handoff/docs/03) : un disque de la couleur de la destination grandit depuis le
 * point en 560 ms et couvre tout, par-dessus le bandeau ; la navigation part pendant qu'il grandit.
 */
export function PortalCanvas({
  x,
  y,
  color,
  below,
  width,
  height,
  originY,
  calm,
}: Props) {
  const scale = width / FRAME.width;
  const grow = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) return;
    grow.value = withTiming(1, {
      duration: MOTION.dur.portal,
      easing: Easing.bezier(...MOTION.portal),
    });
  }, [calm, grow]);
  const center = vec(x * scale, originY + y * scale);
  const radius = useDerivedValue(
    () =>
      DISH.portal.r *
      scale *
      (DISH.portal.from + (DISH.portal.to - DISH.portal.from) * grow.value),
  );
  return (
    <Canvas
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width, height }]}
    >
      <Circle c={center} r={radius}>
        <RadialGradient
          c={center}
          r={radius}
          colors={[color, rgba(below, 1)]}
          positions={[0, DISH.portal.fade]}
        />
      </Circle>
    </Canvas>
  );
}
