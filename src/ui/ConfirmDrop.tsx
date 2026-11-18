import { Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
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
import { ConfirmThread } from "./matter/ConfirmThread";
import { DropMatter } from "./matter/DropMatter";
import { agentEdgeY } from "./UndoDrop";

type Props = {
  theme: ThemeName;
  scale: number;
  frameHeight: number;
  originY: number;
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
const AWAY = 900;

/**
 * La goutte de confirmation (D-081 revu, D-094) : elle sort de l'agent, reliée à lui par un fil de gluant.
 * Toucher ou jeter = supprimer (le fil casse) ; maintenir = dire ce qu'elle fera ; ramener sur l'agent = garder.
 * Toucher en dehors ou toucher l'agent se lit au-dessus (`AgentLayer`).
 */
export function ConfirmDrop({
  theme,
  scale,
  frameHeight,
  originY,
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
  const top = agentEdgeY(195, frameHeight);
  const home = { x: 195 * k, y: originY + (top - DROP.above) * k };
  const from = { x: 195 * k, y: originY + (top + 4) * k };
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const broken = useSharedValue(0);
  const cx = useDerivedValue(() => home.x + dx.value);
  const cy = useDerivedValue(() => home.y + dy.value);
  const box = (DROP.r + 8) * 2 * k;
  const inert = () => Date.now() - bornAt < MOTION.dur.confirmInert;

  const fly = (vx: number, vy: number) => {
    "worklet";
    const speed = Math.hypot(vx, vy) || 1;
    broken.value = withTiming(1, { duration: MOTION.dur.text });
    dx.value = withTiming(dx.value + (vx / speed) * AWAY, {
      duration: MOTION.dur.text,
    });
    dy.value = withTiming(dy.value + (vy / speed) * AWAY, {
      duration: MOTION.dur.text,
    });
  };

  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd(() => {
      if (inert()) return;
      broken.value = withTiming(1, { duration: MOTION.dur.text });
      onYes();
    });
  const hold = Gesture.LongPress()
    .runOnJS(true)
    .minDuration(GESTURES.holdBubble)
    .onStart(() => {
      if (!inert()) onDetails();
    });
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
    })
    .onEnd((e) => {
      const vx = e.velocityX / 1000;
      const vy = e.velocityY / 1000;
      const speed = Math.hypot(vx, vy);
      const dist = Math.hypot(e.translationX, e.translationY);
      // Ramenée sur l'agent : on garde ; jetée ou tirée loin ailleurs : on supprime.
      if (e.translationY > DROP.backDistance * k && vy >= 0) {
        dx.value = withTiming(0, { duration: MOTION.dur.text });
        dy.value = withTiming((DROP.above - DROP.r) * k, {
          duration: MOTION.dur.text,
        });
        scheduleOnRN(onKeep);
        return;
      }
      if (speed > DROP.throwSpeed || dist > DROP.throwDistance * k) {
        fly(e.velocityX || e.translationX, e.velocityY || e.translationY);
        scheduleOnRN(onYes);
        return;
      }
      dx.value = withSpring(0, BACK);
      dy.value = withSpring(0, BACK);
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.value }, { translateY: dy.value }],
  }));
  const grow = useSharedValue(1);

  return (
    <View style={{ position: "absolute", inset: 0 }} pointerEvents="box-none">
      <ConfirmThread
        from={from}
        to={{ x: cx, y: cy }}
        width={DROP.threadWidth * k}
        color={th.agent.colors[2]!}
        broken={broken}
      />
      <GestureDetector gesture={Gesture.Exclusive(pan, hold, tap)}>
        <Animated.View
          entering={ZoomIn.springify()}
          accessible
          accessibilityRole="button"
          accessibilityLabel={accessibility.label}
          accessibilityActions={accessibility.actions}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === "delete") onYes();
            if (e.nativeEvent.actionName === "keep") onKeep();
            if (e.nativeEvent.actionName === "details") onDetails();
            if (e.nativeEvent.actionName === "activate") onYes();
          }}
          style={[
            {
              position: "absolute",
              left: home.x - box / 2,
              top: home.y - box / 2,
              width: Math.max(box, GESTURES.minTouchDp),
              height: Math.max(box, GESTURES.minTouchDp),
              alignItems: "center",
              justifyContent: "center",
            },
            style,
          ]}
        >
          <DropMatter
            size={box}
            radius={DROP.r * k}
            colors={[color, th.agent.colors[2]!]}
            grow={grow}
          />
          <Text
            numberOfLines={2}
            style={{
              position: "absolute",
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
    </View>
  );
}
