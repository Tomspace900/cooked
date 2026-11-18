import { Canvas, Path, Skia } from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { type SharedValue, useDerivedValue } from "react-native-reanimated";

/**
 * Le fil de gluant qui relie la goutte de confirmation à l'agent (maquettes 02, D-081) : il s'affine en montant,
 * suit la goutte, et casse quand elle part (`broken` de 0 à 1).
 */
export function ConfirmThread({
  from,
  to,
  width,
  color,
  broken,
}: {
  /** Le haut de l'agent, en px de l'écran. */
  from: { x: number; y: number };
  /** Le centre de la goutte, en px de l'écran. */
  to: { x: SharedValue<number>; y: SharedValue<number> };
  width: number;
  color: string;
  broken: SharedValue<number>;
}) {
  const path = useDerivedValue(() => {
    const tx = to.x.value;
    const ty = to.y.value;
    const gap = broken.value;
    if (gap >= 1) return Skia.PathBuilder.Make().build();
    // Une goutte qui file : le fil se rétracte vers l'agent à mesure qu'il casse.
    const ex = tx + (from.x - tx) * gap;
    const ey = ty + (from.y - ty) * gap;
    const mx = (from.x + ex) / 2;
    const my = (from.y + ey) / 2;
    const w = width * (1 - gap);
    return Skia.PathBuilder.Make()
      .moveTo(from.x - w, from.y)
      .quadTo(mx - w * 0.35, my, ex - w * 0.25, ey)
      .lineTo(ex + w * 0.25, ey)
      .quadTo(mx + w * 0.35, my, from.x + w, from.y)
      .close()
      .build();
  });
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path path={path} color={color} opacity={0.85} />
    </Canvas>
  );
}
