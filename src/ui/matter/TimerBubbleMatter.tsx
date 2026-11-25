import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Rect,
  Skia,
  vec,
} from "@shopify/react-native-skia";
import { useMemo } from "react";
import { TIMER_BUBBLES } from "@/design/tokens";
import { hexAlpha } from "./color";

type Props = {
  /** Diamètre de la bulle, en dp. */
  size: number;
  /** La part de temps restant (1 au lancement, 0 à la fin). */
  level: number;
  /** Le liquide du plat, du haut vers le bas. */
  liquid: readonly string[];
  aura: string;
  /** Le verre, couleur du thème. */
  jar: string;
};

/**
 * La matière d'un minuteur en cours (Thomas, 2026-11-26 : « les pastilles des minuteurs en cours devraient être
 * des bulles comme le reste ») : une bulle de verre, le liquide du plat qui descend avec le temps restant, un halo
 * de l'aura derrière. Redessinée une fois par seconde, au rythme du décompte.
 */
export function TimerBubbleMatter({ size, level, liquid, aura, jar }: Props) {
  const b = TIMER_BUBBLES;
  const pad = size * b.halo;
  const full = size + pad * 2;
  const c = full / 2;
  const r = size / 2;
  const clip = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    path.addCircle(c, c, r);
    return path.build();
  }, [c, r]);
  const surface = c + r - 2 * r * Math.min(1, Math.max(0, level));
  return (
    <Canvas style={{ width: full, height: full }} pointerEvents="none">
      <Circle cx={c} cy={c} r={r * 1.15} color={hexAlpha(aura, b.glowAlpha)}>
        <BlurMask blur={pad / 3} style="normal" />
      </Circle>
      <Circle cx={c} cy={c} r={r} color={jar} />
      <Group clip={clip}>
        <Rect x={c - r} y={surface} width={size} height={c + r - surface}>
          <LinearGradient
            start={vec(c, surface)}
            end={vec(c, c + r)}
            colors={liquid.length > 1 ? [...liquid] : [aura, aura]}
          />
        </Rect>
      </Group>
      <Circle
        cx={c}
        cy={c}
        r={r}
        color={hexAlpha(aura, b.rimAlpha)}
        style="stroke"
        strokeWidth={b.rim}
      />
    </Canvas>
  );
}
