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
import { AGENT } from "./drawField";

type Props = {
  theme: ThemeName;
  light: Light;
  width: number;
  height: number;
  /** L'agent écoute (saisie ouverte) : il se gonfle, avec un rebond. */
  open: boolean;
  calm: boolean;
};

/** Ressort du gonflement : peu amorti, pour le « blomp » de l'agent (D-026). */
const SWELL_SPRING = { damping: 9, stiffness: 140 } as const;

/**
 * Fond de l'heure et agent seul, pour les écrans sans champ de bulles (connexion). Même géométrie et même
 * réaction que l'agent du champ (`drawField`). Rien ne bouge tant que `open` ne change pas.
 */
export function AgentCanvas({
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
    const target = open ? PHYSICS.agent.hover : 0;
    swell.value = calm ? target : withSpring(target, SWELL_SPRING);
  }, [open, calm, swell]);

  const by = frameHeight + AGENT.belowBottom;
  const oval = useDerivedValue(() => {
    const rx = AGENT.rx * (1 + AGENT.reactX * swell.value);
    const ry = AGENT.ry * (1 + AGENT.reactY * swell.value);
    return rrect(rect(AGENT.x - rx, by - ry, rx * 2, ry * 2), rx, ry);
  });
  const focus = useDerivedValue(() => {
    const ry = AGENT.ry * (1 + AGENT.reactY * swell.value);
    return vec(AGENT.x, by - ry + ry * 2 * AGENT.focusY);
  });
  const reach = useDerivedValue(
    () => AGENT.rx * (1 + AGENT.reactX * swell.value) * AGENT.reach,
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
        <Rect x={0} y={0} width={FRAME.width} height={frameHeight + AGENT.ry}>
          <RadialGradient
            c={focus}
            r={reach}
            colors={[...th.agent.colors]}
            positions={[...th.agent.positions]}
            origin={focus}
            transform={[{ scaleY: AGENT.ry / AGENT.rx }]}
          />
        </Rect>
      </Group>
    </Canvas>
  );
}
