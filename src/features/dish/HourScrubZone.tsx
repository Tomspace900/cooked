import { useRef } from "react";
import type { AccessibilityActionEvent } from "react-native";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { DISH, GESTURES } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import type { Locale } from "@/i18n/translate";
import { hourA11y } from "./dishA11y";
import { clockText, nudgeHour } from "./logic/hourScrub";
import type { HourScrub } from "./useHourScrub";

type Props = {
  scrub: HourScrub;
  /** L'heure affichée (simulée ou réelle). */
  hour: number;
  locale: Locale;
  scale: number;
  originY: number;
};

/**
 * La zone de l'heure, en haut à gauche (D-058) : glisser = changer d'heure ; toucher = revenir à maintenant. Le
 * geste part de l'heure, pas du vide : il ne contredit pas « gauche-droite = pages ». Pour TalkBack, un élément
 * réglable. Le geste tourne côté JS : il ne touche pas à la matière.
 */
export function HourScrubZone({ scrub, hour, locale, scale, originY }: Props) {
  const { hit } = DISH.scrub;
  const dragged = useRef(0);
  const gesture = usePanGesture({
    minDistance: 0,
    runOnJS: true,
    onBegin: () => {
      dragged.current = 0;
      scrub.touch();
      scrub.begin(hour);
    },
    onUpdate: (e) => {
      dragged.current = e.translationX;
      if (Math.abs(e.translationX) < GESTURES.dragStart) return;
      scrub.move(e.translationX / scale);
    },
    onFinalize: () => {
      scrub.touch();
      if (Math.abs(dragged.current) < GESTURES.tapMaxMove) {
        haptic("tap");
        scrub.glideBack();
      } else haptic("tick");
    },
  });
  const element = hourA11y(locale, clockText(hour), scrub.hour !== null);
  const onAction = (e: AccessibilityActionEvent) => {
    const action = e.nativeEvent.actionName;
    if (action === "now") scrub.glideBack();
    else scrub.set(nudgeHour(hour, action === "increment" ? 1 : -1));
  };

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={element.label}
        accessibilityValue={{ text: clockText(hour) }}
        accessibilityActions={element.actions}
        onAccessibilityAction={onAction}
        style={{
          position: "absolute",
          left: hit.x * scale,
          top: originY + hit.y * scale,
          width: hit.width * scale,
          height: Math.max(GESTURES.minTouchDp, hit.height * scale),
        }}
      />
    </GestureDetector>
  );
}
