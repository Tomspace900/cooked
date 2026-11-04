import { AndroidHaptics, performAndroidHapticsAsync } from "expo-haptics";
import type { HAPTICS } from "@/design/tokens";

export type HapticName = keyof typeof HAPTICS;

/**
 * Motifs de handoff/tokens (durées indicatives) traduits en retours natifs Android : le Pixel a un moteur
 * haptique riche, les constantes système sont plus nettes et moins gourmandes qu'une vibration à la main.
 */
const ANDROID: Record<HapticName, AndroidHaptics> = {
  tick: AndroidHaptics.Clock_Tick,
  tap: AndroidHaptics.Context_Click,
  take: AndroidHaptics.Virtual_Key,
  confirm: AndroidHaptics.Confirm,
  mutate: AndroidHaptics.Long_Press,
  stop: AndroidHaptics.Reject,
  timerDone: AndroidHaptics.Confirm,
};

export function haptic(name: HapticName): void {
  performAndroidHapticsAsync(ANDROID[name]).catch(() => undefined);
}
