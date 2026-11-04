import { useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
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
  const loop = useFrameCallback((info) => {
    "worklet";
    clock.value += info.timeSincePreviousFrame ?? 0;
  }, !calm);
  const setActive = loop.setActive;

  useEffect(() => {
    setActive(!calm);
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active" && !calm),
    );
    return () => sub.remove();
  }, [calm, setActive]);

  useFocusEffect(
    useCallback(() => {
      setActive(!calm);
      return () => setActive(false);
    }, [calm, setActive]),
  );

  return clock;
}
