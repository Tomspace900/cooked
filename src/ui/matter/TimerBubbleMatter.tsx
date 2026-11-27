import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  Rect,
  Skia,
  vec,
} from "@shopify/react-native-skia";
import { useEffect, useMemo, useRef } from "react";
import {
  Easing,
  interpolateColor,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { MOTION, TIMER_BUBBLES } from "@/design/tokens";
import { hexAlpha } from "./color";

type Props = {
  /** Diamètre de la bulle, en dp. */
  size: number;
  /** La part de temps restant (1 au lancement, 0 à la fin, 0 avant d'être lancé). */
  level: number;
  /** Le liquide du plat, du haut vers le bas. */
  liquid: readonly string[];
  aura: string;
  /** Le verre, couleur du thème. */
  jar: string;
  calm: boolean;
  /** Le maintien qui arrête le minuteur (0..1), dessiné en anneau d'encre autour du verre ; seulement à l'étape. */
  hold?: SharedValue<number>;
  /** L'encre du thème : le bord d'une bulle vide, l'anneau du maintien. */
  ink: string;
};

/**
 * La matière d'un minuteur en cours (Thomas, 2026-11-26 : « les pastilles des minuteurs en cours devraient être
 * des bulles comme le reste ») : une bulle de verre, le liquide du plat qui descend avec le temps restant, un halo
 * de l'aura derrière. Le liquide descend en ligne droite d'une seconde à l'autre ; lancé ou arrêté, il se verse
 * (Thomas, 2026-11-27 : « la bulle est vide, et quand on appuie, hop, elle se remplit et elle baisse »).
 */
export function TimerBubbleMatter({
  size,
  level,
  liquid,
  aura,
  jar,
  calm,
  hold,
  ink,
}: Props) {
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
  const ring = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    path.addCircle(c, c, r + b.hold.gap);
    return path.build();
  }, [c, r]);

  const target = Math.min(1, Math.max(0, level));
  const shown = useSharedValue(target);
  const last = useRef(target);
  useEffect(() => {
    const jump = Math.abs(target - last.current) > b.pourJump;
    last.current = target;
    shown.value = calm
      ? target
      : withTiming(target, {
          duration: jump ? MOTION.dur.cookPour : MOTION.dur.cookLiquid,
          easing: jump ? Easing.bezier(...MOTION.settle) : Easing.linear,
        });
  }, [target, calm, shown]);

  const surface = useDerivedValue(() => c + r - 2 * r * shown.value);
  const height = useDerivedValue(() => c + r - surface.value);
  const from = useDerivedValue(() => vec(c, surface.value));
  const end = useDerivedValue(() => hold?.value ?? 0);
  // Vide, la bulle n'est que du verre : ni halo ni bord à la couleur du plat (Thomas, 2026-11-27). Ils viennent
  // avec le liquide.
  const filled = useDerivedValue(() => Math.min(1, shown.value * b.fillGlow));
  const rim = useDerivedValue(() =>
    interpolateColor(
      filled.value,
      [0, 1],
      [hexAlpha(ink, b.emptyRimAlpha), hexAlpha(aura, b.rimAlpha)],
    ),
  );

  return (
    <Canvas style={{ width: full, height: full }} pointerEvents="none">
      <Circle
        cx={c}
        cy={c}
        r={r * 1.15}
        color={hexAlpha(aura, b.glowAlpha)}
        opacity={filled}
      >
        <BlurMask blur={pad / 3} style="normal" />
      </Circle>
      <Circle cx={c} cy={c} r={r} color={jar} />
      <Group clip={clip}>
        <Rect x={c - r} y={surface} width={size} height={height}>
          <LinearGradient
            start={from}
            end={vec(c, c + r)}
            colors={liquid.length > 1 ? [...liquid] : [aura, aura]}
          />
        </Rect>
      </Group>
      <Circle
        cx={c}
        cy={c}
        r={r}
        color={rim}
        style="stroke"
        strokeWidth={b.rim}
      />
      {hold ? (
        <Group transform={[{ rotate: -Math.PI / 2 }]} origin={vec(c, c)}>
          <Path
            path={ring}
            color={ink}
            style="stroke"
            strokeWidth={b.hold.width}
            strokeCap="round"
            start={0}
            end={end}
          />
        </Group>
      ) : null}
    </Canvas>
  );
}
