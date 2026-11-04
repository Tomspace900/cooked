import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  type SharedValue,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";

/**
 * Horloge des boucles décoratives (morph, respiration). Elle s'arrête quand l'écran n'est pas affiché,
 * quand l'app passe en arrière-plan et en mouvement réduit : aucune image n'est alors calculée (sobriété).
 */
export function useMatterClock(calm: boolean): SharedValue<number> {
  const clock = useSharedValue(0);
  const focused = useRef(false);
  const loop = useFrameCallback((info) => {
    "worklet";
    clock.value += info.timeSincePreviousFrame ?? 0;
  }, false);
  const setActive = loop.setActive;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active" && focused.current && !calm),
    );
    return () => sub.remove();
  }, [calm, setActive]);

  // Un écran monté sous un autre (sans focus) ne calcule aucune image.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setActive(!calm);
      return () => {
        focused.current = false;
        setActive(false);
      };
    }, [calm, setActive]),
  );

  return clock;
}
