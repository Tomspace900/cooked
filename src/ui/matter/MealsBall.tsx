import {
  BlurMask,
  Canvas,
  Circle,
  RadialGradient,
  vec,
} from "@shopify/react-native-skia";
import { DISH } from "@/design/tokens";
import { hexAlpha } from "./color";

type Props = {
  /** Les arrêts du dégradé du noyau du plat : la bulle est de sa matière (D-132). */
  stops: readonly { color: string; at: number }[];
  aura: string;
  scale: number;
};

/** La matière de la bulle des repas : le dégradé du plat, un halo de son aura derrière. */
export function MealsBall({ stops, aura, scale: k }: Props) {
  const m = DISH.meals;
  const glow = m.r * m.glow * k;
  // Le halo flou déborde de trois fois son flou : un canevas plus petit le coupe net, en rectangle.
  const size = glow * 2 + m.blur * 6 * k;
  const c = size / 2;
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Circle cx={c} cy={c} r={glow} color={hexAlpha(aura, m.glowAlpha)}>
        <BlurMask blur={m.blur * k} style="normal" />
      </Circle>
      <Circle cx={c} cy={c} r={m.r * k}>
        <RadialGradient
          c={vec(c - m.r * 0.16 * k, c - m.r * 0.28 * k)}
          r={m.r * 1.15 * k}
          colors={stops.map((s) => s.color)}
          positions={stops.map((s) => s.at)}
        />
      </Circle>
    </Canvas>
  );
}
