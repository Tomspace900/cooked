import {
  Canvas,
  Circle,
  Group,
  Oval,
  RadialGradient,
  vec,
} from "@shopify/react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { useDerivedValue } from "react-native-reanimated";
import { MATTER } from "@/design/tokens";

/** Reflet en haut à gauche d'une goutte, en fraction de son rayon (maquette 01). */
const SHINE = { x: -0.32, y: -0.54, rx: 0.27, ry: 0.16, alpha: 0.6 };

/**
 * Une goutte de l'agent dessinée comme sa matière (maquette 01) : blanc en haut à gauche, puis ses deux couleurs ;
 * `grow` la fait rétrécir vers son centre (goutte de retour, D-082). Le canevas fait `size` de côté.
 */
export function DropMatter({
  size,
  radius,
  colors,
  grow,
}: {
  size: number;
  radius: number;
  colors: readonly [string, string];
  grow: SharedValue<number>;
}) {
  const c = size / 2;
  const transform = useDerivedValue(() => [
    { translateX: c },
    { translateY: c },
    { scale: grow.value },
    { translateX: -c },
    { translateY: -c },
  ]);
  return (
    <Canvas style={{ width: size, height: size }}>
      <Group transform={transform}>
        <Circle cx={c} cy={c} r={radius}>
          <RadialGradient
            c={vec(c - radius * 0.24, c - radius * 0.4)}
            r={radius * 1.6}
            colors={[MATTER.white, colors[0], colors[1]]}
            positions={[0, 0.45, 1]}
          />
        </Circle>
        <Oval
          x={c + radius * (SHINE.x - SHINE.rx)}
          y={c + radius * (SHINE.y - SHINE.ry)}
          width={radius * SHINE.rx * 2}
          height={radius * SHINE.ry * 2}
          color={MATTER.white}
          opacity={SHINE.alpha}
        />
      </Group>
    </Canvas>
  );
}
