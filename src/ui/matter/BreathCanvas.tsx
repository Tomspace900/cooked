import {
  Canvas,
  Group,
  LinearGradient,
  RadialGradient,
  Rect,
  rect,
  rrect,
  vec,
} from "@shopify/react-native-skia";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import {
  useDerivedValue,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import type { Light } from "@/design/light";
import { FRAME, PHYSICS, THEMES, type ThemeName } from "@/design/tokens";
import { rgba } from "./color";
import { BREATH } from "./drawField";

type Props = {
  theme: ThemeName;
  light: Light;
  width: number;
  height: number;
  /** Le souffle écoute (saisie ouverte) : il se gonfle, avec un rebond. */
  open: boolean;
  calm: boolean;
};

/** Ressort du gonflement : peu amorti, pour le « blomp » du souffle (D-026). */
const SWELL_SPRING = { damping: 9, stiffness: 140 } as const;

/**
 * Fond de l'heure et souffle seul, pour les écrans sans champ de bulles (connexion). Même géométrie et même
 * réaction que le souffle du champ (`drawField`). Rien ne bouge tant que `open` ne change pas.
 */
export function BreathCanvas({
  theme,
  light,
  width,
  height,
  open,
  calm,
}: Props) {
  const th = THEMES[theme];
  const scale = width / FRAME.width;
  const frameHeight = height / scale;
  const swell = useSharedValue(0);

  useEffect(() => {
    const target = open ? PHYSICS.breath.hover : 0;
    swell.value = calm ? target : withSpring(target, SWELL_SPRING);
  }, [open, calm, swell]);

  const by = frameHeight + BREATH.belowBottom;
  const oval = useDerivedValue(() => {
    const rx = BREATH.rx * (1 + BREATH.reactX * swell.value);
    const ry = BREATH.ry * (1 + BREATH.reactY * swell.value);
    return rrect(rect(BREATH.x - rx, by - ry, rx * 2, ry * 2), rx, ry);
  });
  const focus = useDerivedValue(() => {
    const ry = BREATH.ry * (1 + BREATH.reactY * swell.value);
    return vec(BREATH.x, by - ry + ry * 2 * BREATH.focusY);
  });
  const reach = useDerivedValue(
    () => BREATH.rx * (1 + BREATH.reactX * swell.value) * BREATH.reach,
  );

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, height)}
          colors={[rgba(light.top, 1), rgba(light.bottom, 1)]}
        />
      </Rect>
      <Group transform={[{ scale }]} clip={oval}>
        <Rect x={0} y={0} width={FRAME.width} height={frameHeight + BREATH.ry}>
          <RadialGradient
            c={focus}
            r={reach}
            colors={[...th.breath.colors]}
            positions={[...th.breath.positions]}
            origin={focus}
            transform={[{ scaleY: BREATH.ry / BREATH.rx }]}
          />
        </Rect>
      </Group>
    </Canvas>
  );
}
