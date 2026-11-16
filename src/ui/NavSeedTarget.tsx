import { Pressable } from "react-native";
import { GESTURES, NAV_SEED } from "@/design/tokens";
import type { NavSeedA11y } from "@/features/nav/navSeedA11y";

/**
 * Le point de navigation pour TalkBack, à sa place en haut à droite, d'au moins 48 dp : le même sur le plat et chez
 * toi. Rendu seulement quand un lecteur d'écran est actif (au doigt, la matière reçoit le geste).
 */
export function NavSeedTarget({
  element,
  scale,
  originY,
  onOpen,
}: {
  element: NavSeedA11y;
  scale: number;
  originY: number;
  onOpen: () => void;
}) {
  const r = Math.max(NAV_SEED.hit, GESTURES.minTouchDp / 2 / scale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={element.label}
      accessibilityActions={element.actions}
      onAccessibilityAction={onOpen}
      onPress={onOpen}
      style={{
        position: "absolute",
        left: (NAV_SEED.x - r) * scale,
        top: originY + (NAV_SEED.y - r) * scale,
        width: r * 2 * scale,
        height: r * 2 * scale,
      }}
    />
  );
}
