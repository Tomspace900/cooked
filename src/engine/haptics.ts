import {
  AndroidHaptics,
  ImpactFeedbackStyle,
  impactAsync,
  performAndroidHapticsAsync,
} from "expo-haptics";
import { HAPTIC_STEP_MS, type HAPTICS } from "@/design/tokens";

export type HapticName = keyof typeof HAPTICS;

/**
 * Motifs de handoff/tokens (durées indicatives) traduits en retours natifs Android : le Pixel a un moteur
 * haptique riche, les constantes système sont plus nettes et moins gourmandes qu'une vibration à la main.
 */
const ANDROID: Record<HapticName, AndroidHaptics> = {
  tick: AndroidHaptics.Clock_Tick,
  tap: AndroidHaptics.Context_Click,
  lift: AndroidHaptics.Drag_Start,
  near: AndroidHaptics.Gesture_Start,
  throw: AndroidHaptics.Gesture_End,
  absorb: AndroidHaptics.Long_Press,
  take: AndroidHaptics.Virtual_Key,
  confirm: AndroidHaptics.Confirm,
  mutate: AndroidHaptics.Long_Press,
  stop: AndroidHaptics.Reject,
  timerDone: AndroidHaptics.Confirm,
  send: AndroidHaptics.Keyboard_Tap,
  answer: AndroidHaptics.Toggle_On,
  undo: AndroidHaptics.Context_Click,
  listen: AndroidHaptics.Virtual_Key,
  handsFree: AndroidHaptics.Toggle_On,
  outside: AndroidHaptics.Segment_Frequent_Tick,
  inside: AndroidHaptics.Segment_Tick,
  cancel: AndroidHaptics.Toggle_Off,
};

/**
 * L'agent et la dictée vibrent plus fort (Thomas, 2026-11-18 : trop discrets, surtout le passage en mains libres) :
 * des impacts du vibreur, plutôt que les retours système que le réglage « retour au toucher » atténue. Chaque
 * motif suit la table de D-095 (tic franc, double tic, trois tics qui s'éteignent…).
 */
const AGENT_PATTERNS: Partial<Record<HapticName, ImpactFeedbackStyle[]>> = {
  listen: [ImpactFeedbackStyle.Heavy],
  handsFree: [ImpactFeedbackStyle.Heavy, ImpactFeedbackStyle.Heavy],
  outside: [ImpactFeedbackStyle.Medium],
  inside: [ImpactFeedbackStyle.Light],
  cancel: [
    ImpactFeedbackStyle.Heavy,
    ImpactFeedbackStyle.Medium,
    ImpactFeedbackStyle.Light,
  ],
  send: [ImpactFeedbackStyle.Rigid],
  answer: [ImpactFeedbackStyle.Medium, ImpactFeedbackStyle.Medium],
  undo: [ImpactFeedbackStyle.Heavy],
};

export function haptic(name: HapticName): void {
  const pattern = AGENT_PATTERNS[name];
  if (!pattern) {
    performAndroidHapticsAsync(ANDROID[name]).catch(() => undefined);
    return;
  }
  pattern.forEach((style, i) => {
    setTimeout(() => {
      impactAsync(style).catch(() => undefined);
    }, i * HAPTIC_STEP_MS);
  });
}
