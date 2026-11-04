import {
  type AccessibilityActionEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { GESTURES } from "@/design/tokens";
import type { A11yAction, BubbleSnapshot } from "@/engine/useField";

export type A11yBubble = BubbleSnapshot & {
  label: string;
  actions: { name: A11yAction; label: string }[];
};

type Props = {
  bubbles: A11yBubble[];
  scale: number;
  originY: number;
  onAction: (index: number, action: A11yAction) => void;
  /** Éléments invisibles en plus (changer de page, revenir, annuler) : ils n'existent que pour TalkBack. */
  extras: { key: string; label: string; onPress: () => void }[];
};

/**
 * Équivalents TalkBack des gestes sur la matière (CLAUDE.md §2). Rendue seulement quand un lecteur d'écran est
 * actif : zéro coût pour l'usage au doigt. Chaque bulle a une zone d'au moins 48 dp et des actions nommées.
 */
export function BubbleA11yLayer({
  bubbles,
  scale,
  originY,
  onAction,
  extras,
}: Props) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {bubbles.map((b) => {
        const size = Math.max(GESTURES.minTouchDp, b.r * 2 * scale);
        const onAccessibilityAction = (event: AccessibilityActionEvent) => {
          const action = b.actions.find(
            (a) => a.name === event.nativeEvent.actionName,
          );
          if (action) onAction(b.index, action.name);
        };
        return (
          <Pressable
            key={`${b.key}-${b.index}`}
            accessible
            accessibilityRole="button"
            accessibilityLabel={b.label}
            accessibilityActions={b.actions.map((a) => ({
              name: a.name,
              label: a.label,
            }))}
            onAccessibilityAction={onAccessibilityAction}
            onPress={() => onAction(b.index, "tap")}
            style={{
              position: "absolute",
              left: b.x * scale - size / 2,
              top: originY + b.y * scale - size / 2,
              width: size,
              height: size,
            }}
          />
        );
      })}
      {extras.map((extra) => (
        <Pressable
          key={extra.key}
          accessible
          accessibilityRole="button"
          accessibilityLabel={extra.label}
          onPress={extra.onPress}
          style={styles.extra}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  extra: { width: GESTURES.minTouchDp, height: GESTURES.minTouchDp },
});
