import {
  type AccessibilityActionEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import type { Product } from "@/data/products";
import { DISH, GESTURES } from "@/design/tokens";
import type { DishEvent } from "@/engine/physics/dishStage";
import { navSeedA11y } from "@/features/nav/navSeedA11y";
import type { Locale } from "@/i18n/translate";
import { NavSeedTarget } from "@/ui/NavSeedTarget";
import {
  type A11yElement,
  agentA11y,
  coreA11y,
  dropA11y,
  moodA11y,
  satelliteA11y,
} from "./dishA11y";
import { dropPlaces, moodPlace } from "./dishScene";
import { isAssemblyKey, leftoverDishOf } from "./logic/assembly";
import type { DishFit, HangingDrop, Mood } from "./logic/deck";

type Props = {
  locale: Locale;
  deck: readonly DishFit[];
  drops: readonly HangingDrop[];
  moods: readonly { mood: Mood; fit: DishFit }[];
  reason: string;
  catalog: readonly Product[];
  frameHeight: number;
  scale: number;
  originY: number;
  onEvent: (event: DishEvent) => void;
  /** Une séance est gardée pour ce plat : toucher le noyau reprend la cuisine (D-122). */
  cooking: boolean;
  /** Maintenir le noyau fera inventer l'agent (D-142). */
  invents: boolean;
  onPush: (key: string) => void;
  onAbsorb: (key: string) => void;
  onSeed: () => void;
};

type Target = {
  key: string;
  x: number;
  y: number;
  r: number;
  element: A11yElement;
  run: (action: string) => void;
};

/** L'agent, pour TalkBack : en bas, au centre. */
const AGENT_TARGET = { x: DISH.core.x, below: 50, r: 40 } as const;

/**
 * Couche TalkBack du plat (D-059), seulement quand le lecteur d'écran est actif : une zone par élément de matière,
 * à sa place, d'au moins 48 dp, avec ses actions nommées (tirées des fonctions pures de `dishA11y`).
 */
export function DishA11yLayer(props: Props) {
  const { locale, deck, drops, moods, reason, scale, originY } = props;
  const core = deck[0];
  const places = dropPlaces(drops.length);
  const targets: Target[] = [
    ...(core
      ? [
          {
            key: core.recipe.key,
            ...DISH.core,
            element: coreA11y(
              locale,
              core,
              reason,
              props.cooking,
              !!leftoverDishOf(core.recipe.key, props.catalog),
              props.invents,
            ),
            run: (action: string) => {
              if (action === "variant")
                props.onEvent({ kind: "coreHold", key: core.recipe.key });
              else if (action === "next") props.onPush(core.recipe.key);
              else if (action === "eat")
                props.onEvent({ kind: "corePull", key: core.recipe.key });
              else props.onEvent({ kind: "coreTap", key: core.recipe.key });
            },
          },
        ]
      : []),
    ...deck.slice(1).map((fit, i) => ({
      key: fit.recipe.key,
      ...DISH.satellites[i]!,
      element: satelliteA11y(locale, fit),
      run: () => props.onEvent({ kind: "promote", key: fit.recipe.key }),
    })),
    ...drops.map((drop, i) => ({
      key: `drop:${drop.catalogKey}`,
      ...places[i]!,
      r: DISH.dropR,
      element: dropA11y(
        locale,
        drop,
        props.catalog,
        !!core && isAssemblyKey(core.recipe.key),
      ),
      run: (action: string) =>
        props.onEvent({
          kind: action === "throw" ? "dropThrown" : "drop",
          key: `drop:${drop.catalogKey}`,
        }),
    })),
    ...moods.map(({ mood, fit }) => ({
      key: `mood:${mood}`,
      ...moodPlace(mood, props.frameHeight),
      r: DISH.moodR,
      element: moodA11y(locale, mood, fit),
      run: () => props.onAbsorb(`mood:${mood}`),
    })),
  ];
  const minR = GESTURES.minTouchDp / 2 / scale;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {targets.map((target) => {
        const r = Math.max(target.r, minR);
        return (
          <Pressable
            key={target.key}
            accessibilityRole="button"
            accessibilityLabel={target.element.label}
            accessibilityActions={target.element.actions}
            onAccessibilityAction={(e: AccessibilityActionEvent) =>
              target.run(e.nativeEvent.actionName)
            }
            onPress={() => target.run("activate")}
            style={{
              position: "absolute",
              left: (target.x - r) * scale,
              top: originY + (target.y - r) * scale,
              width: r * 2 * scale,
              height: r * 2 * scale,
            }}
          />
        );
      })}
      <NavSeedTarget
        element={navSeedA11y(locale, "home")}
        scale={scale}
        originY={originY}
        onOpen={props.onSeed}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={agentA11y(locale).label}
        onPress={() => props.onEvent({ kind: "agent" })}
        style={{
          position: "absolute",
          left: (AGENT_TARGET.x - AGENT_TARGET.r) * scale,
          bottom: (AGENT_TARGET.below - AGENT_TARGET.r) * scale,
          width: AGENT_TARGET.r * 2 * scale,
          height: AGENT_TARGET.r * 2 * scale,
        }}
      />
    </View>
  );
}
