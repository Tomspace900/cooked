import { useEffect } from "react";
import { Text } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  AGENT_DROPS,
  FONTS,
  GESTURES,
  MOTION,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import { AGENT } from "./matter/agentPose";
import type { AgentMatter } from "./matter/useAgentMatter";
import { agentEdgeY } from "./UndoDrop";

type Props = {
  theme: ThemeName;
  scale: number;
  frameHeight: number;
  originY: number;
  matter: AgentMatter;
  calm: boolean;
  /** Ce que la goutte supprimera : son nom et sa couleur (celle du produit, ou l'aura du plat). */
  label: string;
  color: string;
  /** Naissance de la goutte : inerte `MOTION.dur.confirmInert` (D-094). */
  bornAt: number;
  accessibility: {
    label: string;
    actions: { name: string; label: string }[];
  };
  onYes: () => void;
  onKeep: () => void;
  onDetails: () => void;
};

const DROP = AGENT_DROPS.confirm;
const BACK = { damping: 14, stiffness: 180 } as const;
const BORN_EASE = Easing.out(Easing.back(1.6));
/** Éclatement d'un toucher : la goutte grossit un peu en partant. */
const BURST = 1.3;
/** Une goutte jetée file avec sa vitesse, freinée comme une bulle lancée. */
const FLY_DECELERATION = 0.985;
/** Elle flotte doucement à sa place, comme les gouttes du plat. */
const FLOAT = { height: 3, half: { duration: MOTION.loops.seed / 2 } } as const;

/**
 * La goutte de confirmation (D-081 revu, D-094) : une bulle qui flotte au-dessus de l'agent, sans fil (Thomas,
 * 2026-11-18), dessinée dans son gluant par la toile de l'écran ; ce composant en tient la position
 * (`matter.confirm`), la zone tactile et le nom. Toucher ou jeter = supprimer ; maintenir = dire ce qu'elle fera ;
 * la ramener sur l'agent = garder. Toucher en dehors ou toucher l'agent se lit dans `AgentLayer`.
 */
export function ConfirmDrop({
  theme,
  scale,
  frameHeight,
  originY,
  matter,
  calm,
  label,
  color,
  bornAt,
  accessibility,
  onYes,
  onKeep,
  onDetails,
}: Props) {
  const th = THEMES[theme];
  const k = scale;
  const { x, y, s } = matter.confirm;
  /** Une fois lâchée par un geste (jetée, éclatée, ramenée), elle ne rentre plus seule dans l'agent. */
  const gone = useSharedValue(0);
  const top = agentEdgeY(AGENT.x, frameHeight);
  const homeY = top - DROP.above;

  // Elle sort de l'agent et monte flotter à sa place, comme une bulle (sans fil, Thomas, 2026-11-18).
  useEffect(() => {
    matter.confirm.color.value = color;
    gone.value = 0;
    x.value = AGENT.x;
    y.value = top + 12;
    s.value = 0.25;
    const born = { duration: MOTION.dur.agent / 2, easing: BORN_EASE };
    y.value = calm
      ? homeY
      : withSequence(
          withTiming(homeY, born),
          withRepeat(
            withSequence(
              withTiming(homeY - FLOAT.height, FLOAT.half),
              withTiming(homeY + FLOAT.height, FLOAT.half),
            ),
            -1,
            true,
          ),
        );
    s.value = calm ? 1 : withTiming(1, born);
    return () => {
      // Gardée sans geste (toucher dehors, l'agent, fermer) : elle rentre dans l'agent.
      if (gone.value === 0) {
        x.value = withTiming(AGENT.x, { duration: MOTION.dur.text });
        y.value = withTiming(top + 30, { duration: MOTION.dur.text });
      }
      s.value = withTiming(0, { duration: MOTION.dur.text });
    };
  }, [matter, color, top, homeY, x, y, s, gone, calm]);

  const inert = () => Date.now() - bornAt < MOTION.dur.confirmInert;

  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd(() => {
      if (inert()) return;
      gone.value = 1;
      s.value = withSequence(
        withTiming(BURST, { duration: MOTION.dur.text / 2 }),
        withTiming(0, { duration: MOTION.dur.text / 2 }),
      );
      onYes();
    });
  const hold = Gesture.LongPress()
    .runOnJS(true)
    .minDuration(GESTURES.holdBubble)
    .onStart(() => {
      if (!inert()) onDetails();
    });
  const pan = Gesture.Pan()
    .onStart(() => {
      cancelAnimation(y);
    })
    .onUpdate((e) => {
      x.value = AGENT.x + e.translationX / k;
      y.value = homeY + e.translationY / k;
    })
    .onEnd((e) => {
      const vx = e.velocityX / 1000 / k;
      const vy = e.velocityY / 1000 / k;
      const speed = Math.hypot(vx, vy);
      const dist = Math.hypot(e.translationX, e.translationY) / k;
      // Ramenée sur l'agent : on garde ; jetée ou tirée loin ailleurs : le fil casse, on supprime.
      if (e.translationY / k > DROP.backDistance && vy >= 0) {
        scheduleOnRN(onKeep);
        return;
      }
      if (speed > DROP.throwSpeed || dist > DROP.throwDistance) {
        gone.value = 1;
        x.value = withDecay({
          velocity: e.velocityX / k,
          deceleration: FLY_DECELERATION,
        });
        y.value = withDecay({
          velocity: e.velocityY / k,
          deceleration: FLY_DECELERATION,
        });
        s.value = withTiming(0, { duration: MOTION.dur.agent });
        scheduleOnRN(onYes);
        return;
      }
      x.value = withSpring(AGENT.x, BACK);
      y.value = withSpring(homeY, BACK);
    });

  const box = Math.max(GESTURES.minTouchDp, (DROP.r + 8) * 2 * k);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, s.value),
    transform: [
      { translateX: x.value * k - box / 2 },
      { translateY: originY + y.value * k - box / 2 },
    ],
  }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, hold, tap)}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibility.label}
        accessibilityActions={accessibility.actions}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName;
          if (name === "delete" || name === "activate") onYes();
          if (name === "keep") onKeep();
          if (name === "details") onDetails();
        }}
        style={[
          {
            position: "absolute",
            left: 0,
            top: 0,
            width: box,
            height: box,
            alignItems: "center",
            justifyContent: "center",
          },
          style,
        ]}
      >
        <Text
          numberOfLines={2}
          style={{
            width: box * 0.9,
            textAlign: "center",
            fontFamily: FONTS.uiSemiBold,
            fontSize: DROP.label * k,
            color: th.drop.ink,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}
