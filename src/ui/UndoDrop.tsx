import { useEffect } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  cancelAnimation,
  Easing,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AGENT_DROPS, GESTURES, MOTION } from "@/design/tokens";
import { AGENT } from "./matter/agentPose";
import type { AgentMatter } from "./matter/useAgentMatter";

type Props = {
  scale: number;
  /** Hauteur de l'écran, en px du cadre 390 sous la barre d'état : l'agent est en bas. */
  frameHeight: number;
  originY: number;
  /** Le temps qu'il reste, et s'il est figé (saisie, écoute, réflexion, D-095). */
  left: number;
  frozen: boolean;
  calm: boolean;
  matter: AgentMatter;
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
 * La goutte de retour (D-082, maquette 01) : dessinée dans le gluant de l'agent, sur son épaule droite, par la
 * toile de l'écran ; ce composant en tient la taille (`matter.undo`) et la zone tactile de 48 dp. La toucher
 * annule la dernière action de l'agent ; en 10 s elle rétrécit vers son centre, puis s'en va. Ses 10 s se figent
 * pendant la saisie, l'écoute et la réflexion.
 */
export function UndoDrop({
  scale,
  frameHeight,
  originY,
  left,
  frozen,
  calm,
  matter,
  label,
  onPress,
}: Props) {
  const grow = matter.undo;

  useEffect(() => {
    if (frozen) {
      cancelAnimation(grow);
      return;
    }
    const end = UNDO.endScale;
    const shrink = withTiming(end, { duration: left, easing: Easing.linear });
    const now = 1 - (1 - end) * (1 - left / MOTION.dur.undo);
    grow.value =
      grow.value < BORN_FROM && !calm
        ? withSequence(withSpring(now, BORN), shrink)
        : shrink;
  }, [frozen, left, calm, grow]);

  // Partie : elle rentre dans l'agent.
  useEffect(
    () => () => {
      grow.value = withTiming(0, { duration: MOTION.dur.text });
    },
    [grow],
  );

  const hit = Math.max(GESTURES.minTouchDp, (UNDO.r + UNDO.gap) * 2 * scale);
  const cx = UNDO.x * scale;
  const cy =
    originY + (agentEdgeY(UNDO.x, frameHeight) - UNDO.r - UNDO.gap) * scale;

  // Un geste de la même famille que la toile : la touche s'arrête ici, ni le champ ni le fond de l'agent ne la
  // reçoivent aussi.
  const tap = Gesture.Tap().runOnJS(true).onEnd(onPress);

  return (
    <GestureDetector gesture={tap}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityActions={[{ name: "activate", label }]}
        onAccessibilityAction={onPress}
        style={{
          position: "absolute",
          left: cx - hit / 2,
          top: cy - hit / 2,
          width: hit,
          height: hit,
          borderRadius: hit / 2,
        }}
      />
    </GestureDetector>
  );
}
