import {
  BlendMode,
  Canvas,
  PaintStyle,
  Picture,
  type SkCanvas,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import type { Light } from "@/design/light";
import {
  DISH,
  FRAME,
  MATTER,
  MOTION,
  THEMES,
  type ThemeName,
} from "@/design/tokens";
import type { StageBlob } from "@/engine/physics/dishStage";
import type { DishStageController } from "@/engine/useDishStage";
import { hexAlpha, rgba } from "./color";
import { blobPose } from "./dishPose";
import { BREATH } from "./drawField";

/** Filtre goo des maquettes (CopiloteSoir) : flou puis seuil alpha `22, -10`. */
const GOO_BLUR = 8;
const GOO_ALPHA = [
  1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 22, -10,
];
const TAU = Math.PI * 2;

type Props = {
  controller: DishStageController;
  /** Couleur du point du frigo et de son halo (la destination, D-057). */
  seed: { color: string; glow: string };
  theme: ThemeName;
  light: Light;
  /** Les deux couleurs d'aura du plat au centre, ou la lumière de l'heure sans plat. */
  aura: readonly [string, string];
  calm: boolean;
  width: number;
  height: number;
  originY: number;
};

function loop(clock: number, period: number): number {
  "worklet";
  return (Math.sin((clock / period) * TAU) + 1) / 2;
}

/** Remplit une goutte de ses dégradés radiaux, le premier au-dessus (comme en CSS). */
function fillBlob(
  canvas: SkCanvas,
  blob: StageBlob,
  x: number,
  y: number,
  r: number,
  paint: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  const layers = blob.gradients.slice().reverse();
  layers.forEach((layer) => {
    // Rayon « farthest-corner » du CSS, sur la boîte 2r × 2r de la goutte.
    const reach = Math.hypot(
      Math.max(layer.x, 1 - layer.x) * 2 * r,
      Math.max(layer.y, 1 - layer.y) * 2 * r,
    );
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: x - r + 2 * r * layer.x, y: y - r + 2 * r * layer.y },
        Math.max(1, reach),
        layer.stops.map((stop) => Skia.Color(stop.color)),
        layer.stops.map((stop) => stop.at),
        TileMode.Clamp,
      ),
    );
    canvas.drawCircle(x, y, r, paint);
  });
}

function drawBlobs(
  canvas: SkCanvas,
  blobs: readonly StageBlob[],
  clock: number,
  calm: boolean,
  paint: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  blobs.forEach((blob) => {
    const pose = blobPose(blob, clock, calm);
    if (pose.r < 0.5) return;
    paint.setAlphaf(blob.alpha);
    canvas.save();
    canvas.translate(pose.x, pose.y);
    canvas.scale(1 + pose.stretch, 1 - pose.stretch);
    if (pose.slosh > 0) {
      canvas.rotate(pose.heading, 0, 0);
      canvas.scale(1 + pose.slosh, 1 - pose.slosh * 0.7);
      canvas.rotate(-pose.heading, 0, 0);
    }
    canvas.translate(-pose.x, -pose.y);
    fillBlob(canvas, blob, pose.x, pose.y, pose.r, paint);
    canvas.restore();
  });
}

/**
 * Toile du plat : la lumière de l'heure, l'aura du plat, puis noyau, satellites, gouttes du frigo, humeurs et
 * souffle dans un même calque goo (flouté-seuillé), redessinés nets par-dessus (`atop`) pour des couleurs
 * franches ; enfin l'anneau du maintien. Un seul enregistrement (Picture) par image.
 */
export function DishCanvas({
  controller,
  seed,
  theme,
  light,
  aura,
  calm,
  width,
  height,
  originY,
}: Props) {
  const { stage, frame, clock } = controller;
  const th = THEMES[theme];
  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale;
  const auraAlpha = DISH.auraAlpha[theme];

  const picture = useDerivedValue(() => {
    frame.value;
    const t = clock.value;
    const s = stage.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    canvas.scale(scale, scale);
    const paint = Skia.Paint();
    paint.setShader(
      Skia.Shader.MakeLinearGradient(
        { x: 0, y: 0 },
        { x: 0, y: frameHeight },
        [Skia.Color(rgba(light.top, 1)), Skia.Color(rgba(light.bottom, 1))],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawRect(Skia.XYWHRect(0, 0, FRAME.width, frameHeight), paint);
    canvas.translate(0, top);

    // Aura du plat : deux grandes taches douces qui dérivent lentement.
    const drift = calm ? 0 : loop(t, MOTION.loops.drift);
    DISH.aura.forEach((spot, i) => {
      const color = aura[i]!;
      const x = spot.x + (i === 0 ? 1 : -1) * 30 * drift;
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x, y: spot.y },
          spot.r,
          [
            Skia.Color(hexAlpha(color, auraAlpha)),
            Skia.Color(hexAlpha(color, 0)),
          ],
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(x, spot.y, spot.r, paint);
    });

    // Halo derrière chaque goutte ; les gouttes orange pulsent (à finir vite).
    const ember = calm ? 1 : 0.6 + 0.4 * loop(t, MOTION.loops.ember);
    s.blobs.forEach((blob) => {
      const pose = blobPose(blob, t, calm);
      if (pose.r < 1) return;
      const strength =
        DISH.glowAlpha * blob.alpha * (blob.glow === MATTER.ember ? ember : 1);
      const reach = pose.r * DISH.glow;
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: pose.x, y: pose.y },
          reach,
          [
            Skia.Color(hexAlpha(blob.glow, strength)),
            Skia.Color(hexAlpha(blob.glow, 0)),
          ],
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(pose.x, pose.y, reach, paint);
    });

    // Souffle, dans le même calque goo : les humeurs s'y collent quand elles en approchent.
    const swell = calm ? 0 : loop(t, MOTION.loops.breathe);
    const rx = BREATH.rx * (1 + BREATH.swellX * swell);
    const ry = BREATH.ry * (1 + BREATH.swellY * swell);
    const by = s.height + BREATH.belowBottom;
    const focusY = by - ry + ry * 2 * BREATH.focusY;
    const breath = Skia.Paint();
    breath.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: BREATH.x, y: focusY },
        rx * BREATH.reach,
        th.breath.colors.map((c) => Skia.Color(c)),
        [...th.breath.positions],
        TileMode.Clamp,
        Skia.Matrix()
          .translate(BREATH.x, focusY)
          .scale(1, ry / rx)
          .translate(-BREATH.x, -focusY),
      ),
    );
    const oval = Skia.XYWHRect(BREATH.x - rx, by - ry, rx * 2, ry * 2);

    const goo = Skia.Paint();
    goo.setImageFilter(
      Skia.ImageFilter.MakeColorFilter(
        Skia.ColorFilter.MakeMatrix(GOO_ALPHA),
        Skia.ImageFilter.MakeBlur(GOO_BLUR, GOO_BLUR, TileMode.Decal, null),
      ),
    );
    canvas.saveLayer();
    canvas.saveLayer(goo);
    canvas.drawOval(oval, breath);
    drawBlobs(canvas, s.blobs, t, calm, paint);
    canvas.restore();
    const atop = Skia.Paint();
    atop.setBlendMode(BlendMode.SrcATop);
    breath.setBlendMode(BlendMode.SrcATop);
    canvas.drawOval(oval, breath);
    drawBlobs(canvas, s.blobs, t, calm, atop);
    canvas.restore();

    // Anneau du maintien autour du noyau.
    const core = s.blobs.find((b) => b.role === "core" && !b.leaving);
    if (core && s.hold > 0) {
      const ring = core.cr + DISH.ring.gap;
      const stroke = Skia.Paint();
      stroke.setStyle(PaintStyle.Stroke);
      stroke.setStrokeWidth(DISH.ring.width);
      stroke.setColor(Skia.Color(th.holdInk));
      const path = Skia.PathBuilder.Make()
        .addArc(
          Skia.XYWHRect(core.cx - ring, core.cy - ring, ring * 2, ring * 2),
          -90,
          Math.min(1, s.hold) * 360,
        )
        .build();
      canvas.drawPath(path, stroke);
    }
    // Le point du frigo : il respire, puis suit le doigt et grossit (capture 09).
    const sd = s.seed;
    const dist = Math.hypot(sd.dx, sd.dy);
    const grow = 1 + Math.min(DISH.seed.growMax, dist / DISH.seed.growPer);
    const breathe = calm ? 0 : DISH.seed.pulse * loop(t, MOTION.loops.seed);
    const sx = DISH.seed.x + sd.dx;
    const sy = DISH.seed.y + sd.dy;
    const sr = DISH.seed.r * grow * (1 + breathe);
    const halo = sr + DISH.seed.glow;
    paint.setAlphaf(1);
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: sx, y: sy },
        halo,
        [Skia.Color(seed.glow), Skia.Color(hexAlpha(seed.color, 0))],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawCircle(sx, sy, halo, paint);
    paint.setShader(null);
    paint.setColor(Skia.Color(seed.color));
    canvas.drawCircle(sx, sy, sr, paint);
    return recorder.finishRecordingAsPicture();
  }, [seed, theme, light, aura, calm, width, height, originY]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
