import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  type SharedValue,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";

/**
 * Horloge des boucles décoratives (morph, respiration du goo). Elle avance dès que l'écran est affiché, l'app
 * au premier plan et hors mouvement réduit, téléphone posé ou non : Thomas préfère une matière toujours un peu
 * vivante au gel du téléphone posé (D-023 levée, docs/bilans/goo-champ.md).
 */
export function useMatterClock(
  calm: boolean,
  /** Travail à faire à chaque image où l'horloge avance (worklet), avec le pas de temps en ms. */
  onFrame?: (dt: number) => void,
): SharedValue<number> {
  const clock = useSharedValue(0);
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
    setActive(focused.current && foreground.current && !calm);
  }, [calm, setActive]);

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
