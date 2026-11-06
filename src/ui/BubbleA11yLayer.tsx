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

/** Un tas pour TalkBack : son en-tête (« Boucherie, 3 ») puis ses bulles. */
export type A11yGroup = { key: string; header: string; bubbles: A11yBubble[] };

type Props = {
  /** Dans l'ordre des rayons du magasin (D-030). */
  groups: A11yGroup[];
  scale: number;
  originY: number;
  onAction: (index: number, action: A11yAction) => void;
  /** Éléments invisibles en plus (changer de page, écrire, annuler) : ils n'existent que pour TalkBack. */
  extras: { key: string; label: string; onPress: () => void }[];
};

/** Hauteur de l'en-tête d'un tas, au-dessus de ses bulles (dp). */
const HEADER_HEIGHT = GESTURES.minTouchDp;

/**
 * Équivalents TalkBack des gestes sur la matière (CLAUDE.md §2). Rendue seulement quand un lecteur d'écran est
 * actif : zéro coût pour l'usage au doigt. Chaque bulle a une zone d'au moins 48 dp et des actions nommées.
 *
 * Chaque tas est un groupe qui couvre ses bulles, son en-tête en premier : TalkBack lit un tas en entier avant de
 * passer au suivant, au lieu de parcourir l'écran de haut en bas (retour de Thomas).
 */
export function BubbleA11yLayer({
  groups,
  scale,
  originY,
  onAction,
  extras,
}: Props) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {groups.map((group) => {
        const boxes = group.bubbles.map((b) => {
          const size = Math.max(GESTURES.minTouchDp, b.r * 2 * scale);
          return {
            b,
            size,
            left: b.x * scale - size / 2,
            top: originY + b.y * scale - size / 2,
          };
        });
        const left = Math.min(...boxes.map((box) => box.left));
        const top = Math.min(...boxes.map((box) => box.top)) - HEADER_HEIGHT;
        const right = Math.max(...boxes.map((box) => box.left + box.size));
        const bottom = Math.max(...boxes.map((box) => box.top + box.size));
        return (
          <View
            key={group.key}
            pointerEvents="box-none"
            style={{
              position: "absolute",
              left,
              top,
              width: right - left,
              height: bottom - top,
            }}
          >
            <View
              accessible
              accessibilityRole="header"
              accessibilityLabel={group.header}
              style={{ height: HEADER_HEIGHT }}
            />
            {boxes.map(({ b, size, left: x, top: y }) => {
              const onAccessibilityAction = (
                event: AccessibilityActionEvent,
              ) => {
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
                    left: x - left,
                    top: y - top,
                    width: size,
                    height: size,
                  }}
                />
              );
            })}
          </View>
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
