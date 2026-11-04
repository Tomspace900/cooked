import {
  BlendMode,
  Canvas,
  Picture,
  type SkCanvas,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { useDerivedValue, useSharedValue } from "react-native-reanimated";
import type { Light } from "@/design/light";
import { FRAME, GOO_SPRING, MOTION, PHYSICS } from "@/design/tokens";
import { useDeviceMotion } from "@/engine/motion/MotionProvider";
import { useMatterClock } from "../useMatterClock";
import { rgba } from "./color";

/** Une goutte gooey : un plat, une humeur, un ingrédient accroché (handoff/docs/03 §3). */
export type GooDrop = {
  x: number;
  y: number;
  r: number;
  /** Dégradé radial de la goutte (couleurs du plat ou du produit). */
  colors: readonly string[];
  positions: readonly number[];
  /** Amplitude du flottement vertical (px du cadre) et déphasage. */
  bob: number;
  phase: number;
};

/** Écart d'une goutte à sa place et sa vitesse (px du cadre, px/image à 60 Hz). */
type Spring = { ox: number; oy: number; vx: number; vy: number };

/** Filtre goo des maquettes (CopiloteSoir) : flou 8 puis seuil alpha `22, -10`. */
const GOO_BLUR = 8;
const GOO_ALPHA = [
  1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 22, -10,
];
const MORPH = 0.04;
const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

function drawDrops(
  canvas: SkCanvas,
  drops: readonly GooDrop[],
  springs: readonly Spring[],
  clock: number,
  calm: boolean,
  paint?: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  drops.forEach((d, i) => {
    const spring = springs[i];
    const period = MOTION.loops.morphMin + (i % 4) * 1000;
    const wave = calm ? 0 : Math.sin((clock / period) * TAU + d.phase);
    const x = d.x + (spring?.ox ?? 0);
    const y = d.y + wave * d.bob + (spring?.oy ?? 0);
    const p = paint ?? Skia.Paint();
    p.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: x - d.r * 0.16, y: y - d.r * 0.28 },
        d.r * 1.15,
        d.colors.map((c) => Skia.Color(c)),
        [...d.positions],
        TileMode.Clamp,
      ),
    );
    canvas.save();
    canvas.translate(x, y);
    canvas.rotate(calm ? 0 : (clock / period) * 360 + d.phase * 57, 0, 0);
    canvas.scale(1 + MORPH * wave, 1 - MORPH * wave);
    canvas.rotate(calm ? 0 : -((clock / period) * 360 + d.phase * 57), 0, 0);
    // La goutte s'étire dans le sens où elle ballotte (D-024).
    const speed = spring ? Math.hypot(spring.vx, spring.vy) : 0;
    if (spring && speed > 0.05) {
      const stretch = Math.min(
        GOO_SPRING.stretchMax,
        speed * GOO_SPRING.stretchPerSpeed,
      );
      const heading = Math.atan2(spring.vy, spring.vx) * DEG;
      canvas.rotate(heading, 0, 0);
      canvas.scale(1 + stretch, 1 - stretch * 0.7);
      canvas.rotate(-heading, 0, 0);
    }
    canvas.translate(-x, -y);
    canvas.drawCircle(x, y, d.r, p);
    canvas.restore();
  });
}

type Props = {
  drops: readonly GooDrop[];
  light: Light;
  calm: boolean;
  width: number;
  height: number;
  originY: number;
};

/**
 * Gouttes qui fusionnent (goo) sur le fond de l'heure. Deux calques : le goo flouté-seuillé donne la forme,
 * puis les gouttes nettes sont redessinées en SrcATop pour garder des couleurs franches (`atop` des maquettes).
 * Chaque goutte est tenue à sa place par un ressort que la secousse du téléphone fait ballotter (D-024).
 */
export function GooCanvas({
  drops,
  light,
  calm,
  width,
  height,
  originY,
}: Props) {
  const { jolt } = useDeviceMotion();
  const springs = useSharedValue<Spring[]>(
    drops.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0 })),
  );

  const clock = useMatterClock(calm, (dt) => {
    "worklet";
    const s = Math.min(dt, PHYSICS.frameMs * 4) / PHYSICS.frameMs;
    const j = jolt.value;
    const damping = GOO_SPRING.damping ** s;
    const next = springs.value.map((sp, i) => {
      const d = drops[i];
      const reach = d ? Math.min(3, GOO_SPRING.refRadius / d.r) : 1;
      let vx =
        sp.vx +
        (j.x * GOO_SPRING.gain * reach - sp.ox * GOO_SPRING.stiffness) * s;
      let vy =
        sp.vy +
        (j.y * GOO_SPRING.gain * reach - sp.oy * GOO_SPRING.stiffness) * s;
      vx *= damping;
      vy *= damping;
      const clamp = (o: number) =>
        Math.max(-GOO_SPRING.maxOffset, Math.min(GOO_SPRING.maxOffset, o));
      return { ox: clamp(sp.ox + vx * s), oy: clamp(sp.oy + vy * s), vx, vy };
    });
    springs.value = next;
  });

  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale;

  const picture = useDerivedValue(() => {
    const t = clock.value;
    const sp = springs.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    canvas.scale(scale, scale);
    const bg = Skia.Paint();
    bg.setShader(
      Skia.Shader.MakeLinearGradient(
        { x: 0, y: 0 },
        { x: 0, y: frameHeight },
        [Skia.Color(rgba(light.top, 1)), Skia.Color(rgba(light.bottom, 1))],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawRect(Skia.XYWHRect(0, 0, FRAME.width, frameHeight), bg);
    canvas.translate(0, top);

    const goo = Skia.Paint();
    goo.setImageFilter(
      Skia.ImageFilter.MakeColorFilter(
        Skia.ColorFilter.MakeMatrix(GOO_ALPHA),
        Skia.ImageFilter.MakeBlur(GOO_BLUR, GOO_BLUR, TileMode.Decal, null),
      ),
    );
    canvas.saveLayer();
    canvas.saveLayer(goo);
    drawDrops(canvas, drops, sp, t, calm);
    canvas.restore();
    const atop = Skia.Paint();
    atop.setBlendMode(BlendMode.SrcATop);
    drawDrops(canvas, drops, sp, t, calm, atop);
    canvas.restore();
    return recorder.finishRecordingAsPicture();
  }, [drops, light, calm, width, height, originY]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
