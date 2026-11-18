import { useEffect } from "react";
import { Pressable, Text } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";
import {
  AGENT_DROPS,
  FONTS,
  GESTURES,
  MOTION,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import { DropMatter } from "./matter/DropMatter";
import { AGENT } from "./matter/drawField";

type Props = {
  theme: ThemeName;
  scale: number;
  /** Hauteur de l'écran, en px du cadre 390 sous la barre d'état : l'agent est en bas. */
  frameHeight: number;
  originY: number;
  /** Le temps qu'il reste, et s'il est figé (saisie, écoute, réflexion, D-095). */
  left: number;
  frozen: boolean;
  calm: boolean;
  label: string;
  onPress: () => void;
};

const UNDO = AGENT_DROPS.undo;
const BORN = { damping: 12, stiffness: 160 } as const;
/** En dessous, la goutte vient de naître : elle gonfle avant de rétrécir. */
const BORN_FROM = 0.05;

/** Le haut du bord de l'agent au repos à l'abscisse `x` (px du cadre). */
export function agentEdgeY(x: number, frameHeight: number): number {
  const u = (x - AGENT.x) / AGENT.rx;
  return (
    frameHeight +
    AGENT.belowBottom -
    AGENT.ry * Math.sqrt(Math.max(0, 1 - u * u))
  );
}

/**
 * La goutte de retour (D-082, maquette 01) : bleue de la lumière de l'agent, sur son épaule droite, sur tous les
 * écrans. La toucher annule la dernière action de l'agent ; en 10 s elle rétrécit vers son centre, puis s'en va.
 * Ses 10 s se figent pendant la saisie, l'écoute et la réflexion.
 */
export function UndoDrop({
  theme,
  scale,
  frameHeight,
  originY,
  left,
  frozen,
  calm,
  label,
  onPress,
}: Props) {
  const th = THEMES[theme];
  const grow = useSharedValue(calm ? 1 : 0);
  const end = UNDO.endScale;

  useEffect(() => {
    if (frozen) {
      cancelAnimation(grow);
      return;
    }
    // Le rétrécissement va du plein à `endScale` sur les 10 s ; à la naissance, la goutte gonfle d'abord.
    const shrink = withTiming(end, { duration: left, easing: Easing.linear });
    const now = 1 - (1 - end) * (1 - left / MOTION.dur.undo);
    grow.value =
      grow.value < BORN_FROM && !calm
        ? withSequence(withSpring(now, BORN), shrink)
        : shrink;
  }, [frozen, left, calm, grow]);

  const hit = Math.max(GESTURES.minTouchDp, UNDO.r * 2 * scale);
  const box = (UNDO.r + 6) * 2 * scale;
  const cx = UNDO.x * scale;
  const cy =
    originY + (agentEdgeY(UNDO.x, frameHeight) - UNDO.r - UNDO.gap) * scale;

  return (
    <Animated.View
      exiting={ZoomOut.duration(MOTION.dur.text)}
      style={{
        position: "absolute",
        left: cx - box / 2,
        top: cy - box / 2,
        width: box,
        height: box,
      }}
    >
      <DropMatter
        size={box}
        radius={UNDO.r * scale}
        colors={[th.agent.colors[1]!, th.agent.colors[2]!]}
        grow={grow}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        hitSlop={(hit - box) / 2}
        style={{
          position: "absolute",
          inset: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View style={{ transform: [{ scale: grow }] }}>
          <Text
            style={{
              fontFamily: FONTS.uiBold,
              fontSize: UNDO.glyph * scale,
              color: th.agentInk,
            }}
          >
            ↺
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
