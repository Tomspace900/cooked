import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  type SharedValue,
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useDeviceMotion } from "@/engine/motion/MotionProvider";

/**
 * Horloge des boucles décoratives (morph, respiration du goo). Elle n'avance que si l'écran est affiché,
 * l'app au premier plan, hors mouvement réduit, et quand le téléphone bouge (D-023) : posé, tout se fige.
 */
export function useMatterClock(
  calm: boolean,
  /** Travail à faire à chaque image où l'horloge avance (worklet), avec le pas de temps en ms. */
  onFrame?: (dt: number) => void,
): SharedValue<number> {
  const clock = useSharedValue(0);
  const motion = useDeviceMotion();
  const focused = useRef(false);
  const foreground = useRef(true);
  const loop = useFrameCallback((info) => {
    "worklet";
    const dt = info.timeSincePreviousFrame ?? 0;
    clock.value += dt;
    if (onFrame) onFrame(dt);
  }, false);
  const setActive = loop.setActive;

  const refresh = useCallback(() => {
    setActive(
      focused.current && foreground.current && !calm && motion.awake.value,
    );
  }, [calm, motion, setActive]);

  useAnimatedReaction(
    () => motion.awake.value,
    (moving, wasMoving) => {
      if (moving !== wasMoving) scheduleOnRN(refresh);
    },
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      foreground.current = state === "active";
      refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      refresh();
      return () => {
        focused.current = false;
        setActive(false);
      };
    }, [refresh, setActive]),
  );

  return clock;
}
