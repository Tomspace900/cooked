import {
  Canvas,
  Circle,
  Group,
  Path,
  RoundedRect,
  Skia,
} from "@shopify/react-native-skia";
import { useEffect } from "react";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { COOK, GESTURES, MOTION } from "@/design/tokens";
import { hexAlpha } from "./color";

/** Le tour de l'anneau, dans le cadre de 46 px : il se remplit au maintien. */
const CIRCLE = (() => {
  const path = Skia.PathBuilder.Make();
  path.addCircle(COOK.ring.size / 2, COOK.ring.size / 2, COOK.ring.r);
  return path.build();
})();

type Props = {
  /** Prêt à lancer : un anneau vide qui respire. En cours : l'anneau, le carré d'arrêt, et le maintien qui le remplit. */
  state: "ready" | "running";
  ink: string;
  /** Le doigt est posé pendant que le minuteur tourne (D-123). */
  holding: boolean;
  calm: boolean;
  size: number;
};

/**
 * L'anneau du minuteur de la cuisine (D-123) : un minuteur prêt à lancer se lit tel par sa matière, sans consigne ;
 * maintenir l'arrête, l'anneau se remplit en 800 ms (les 120 premières sans rien, comme le maintien du noyau).
 */
export function TimerRing({ state, ink, holding, calm, size }: Props) {
  const ring = COOK.ring;
  const k = size / ring.size;
  const center = ring.size / 2;
  const breathe = useSharedValue(0);
  const fill = useSharedValue(0);

  useEffect(() => {
    breathe.value =
      state === "ready" && !calm
        ? withRepeat(
            withTiming(1, {
              duration: MOTION.loops.breathe / 2,
              easing: Easing.inOut(Easing.sin),
            }),
            -1,
            true,
          )
        : 0;
  }, [state, calm, breathe]);
  useEffect(() => {
    fill.value = holding
      ? withDelay(
          GESTURES.holdRingDelay,
          withTiming(1, {
            duration: MOTION.dur.cookRing,
            easing: Easing.linear,
          }),
        )
      : 0;
  }, [holding, fill]);

  // La respiration part du centre de l'anneau : depuis le coin, elle le rognait à droite.
  const breatheTransform = useDerivedValue(() => [
    { scale: 1 + ring.breathe * breathe.value },
  ]);
  const end = useDerivedValue(() => fill.value);
  const track = hexAlpha(ink, ring.trackAlpha);

  return (
    <Canvas style={{ width: size, height: size }}>
      <Group transform={[{ scale: k }]} origin={{ x: 0, y: 0 }}>
        <Group transform={breatheTransform} origin={{ x: center, y: center }}>
          <Circle
            cx={center}
            cy={center}
            r={ring.r}
            color={state === "ready" ? ink : track}
            style="stroke"
            strokeWidth={ring.track}
          />
          {state === "running" ? (
            <>
              <Group
                transform={[{ rotate: -Math.PI / 2 }]}
                origin={{ x: center, y: center }}
              >
                <Path
                  path={CIRCLE}
                  color={ink}
                  style="stroke"
                  strokeWidth={ring.fill}
                  strokeCap="round"
                  start={0}
                  end={end}
                />
              </Group>
              <RoundedRect
                x={center - 7}
                y={center - 7}
                width={14}
                height={14}
                r={3}
                color={hexAlpha(ink, holding ? 1 : 0.35)}
              />
            </>
          ) : null}
        </Group>
      </Group>
    </Canvas>
  );
}
