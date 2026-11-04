import { Accelerometer } from "expo-sensors";
import { createContext, type ReactNode, useContext, useEffect } from "react";
import { AppState } from "react-native";
import {
  type SharedValue,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { DEVICE_MOTION } from "@/design/tokens";
import { createStillness, feedStillness, joltOf } from "./stillness";

export type Jolt = { x: number; y: number };
type DeviceMotion = { awake: SharedValue<boolean>; jolt: SharedValue<Jolt> };

const MotionContext = createContext<DeviceMotion | null>(null);
const STILL: Jolt = { x: 0, y: 0 };

/**
 * Signal unique pour toute l'app (D-023, D-024) : `awake` est vrai quand le téléphone bouge, `jolt` est la
 * secousse ressentie par la matière (repère de l'écran, en g). L'accéléromètre n'est lu qu'app au premier plan
 * et hors mouvement réduit : 10 mesures par seconde au repos, 60 quand le téléphone bouge.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const awake = useSharedValue(false);
  const jolt = useSharedValue<Jolt>(STILL);
  const calm = useReducedMotion();

  useEffect(() => {
    if (calm) {
      awake.value = false;
      jolt.value = STILL;
      return;
    }
    const state = createStillness();
    let subscription: { remove: () => void } | null = null;
    let fast = false;
    const start = () => {
      if (subscription) return;
      Accelerometer.setUpdateInterval(DEVICE_MOTION.intervalMs);
      subscription = Accelerometer.addListener((sample) => {
        const moving = feedStillness(state, sample, Date.now());
        if (moving !== fast) {
          fast = moving;
          Accelerometer.setUpdateInterval(
            moving ? DEVICE_MOTION.fastIntervalMs : DEVICE_MOTION.intervalMs,
          );
        }
        if (moving !== awake.value) awake.value = moving;
        jolt.value = moving ? joltOf(state.linear) : STILL;
      });
    };
    const stop = () => {
      subscription?.remove();
      subscription = null;
      fast = false;
      awake.value = false;
      jolt.value = STILL;
    };
    start();
    const appState = AppState.addEventListener("change", (s) =>
      s === "active" ? start() : stop(),
    );
    return () => {
      appState.remove();
      stop();
    };
  }, [calm, awake, jolt]);

  return (
    <MotionContext.Provider value={{ awake, jolt }}>
      {children}
    </MotionContext.Provider>
  );
}

/** Mouvement du téléphone, lisible sur le thread UI. */
export function useDeviceMotion(): DeviceMotion {
  const motion = useContext(MotionContext);
  if (!motion)
    throw new Error("useDeviceMotion must be used inside MotionProvider");
  return motion;
}
