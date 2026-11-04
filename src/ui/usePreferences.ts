import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

/** Préférences d'accessibilité Android : « supprimer les animations » et lecteur d'écran (TalkBack). */
export function useAccessibilityPreferences(): {
  calm: boolean;
  screenReader: boolean;
} {
  const calm = useReducedMotion();
  const [screenReader, setScreenReader] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader);
    const sub = AccessibilityInfo.addEventListener(
      "screenReaderChanged",
      setScreenReader,
    );
    return () => sub.remove();
  }, []);
  return { calm, screenReader };
}
