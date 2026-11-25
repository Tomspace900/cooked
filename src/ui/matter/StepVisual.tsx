import {
  Canvas,
  PaintStyle,
  Picture,
  type SkCanvas,
  Skia,
  StrokeCap,
  StrokeJoin,
} from "@shopify/react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import { COOK_HEAT } from "@/design/tokens";
import { useMatterClock } from "../useMatterClock";
import {
  type Layer,
  type Motion,
  STEP_VISUALS,
  type Stroke,
  VISUAL_BOX,
} from "./stepVisuals";

type Props = {
  /** Le visuel de l'étape (`pot`, `rice`, `pan`…). */
  visual: string;
  ink: string;
  /** Le minuteur de l'étape tourne : le visuel s'anime ; sinon il se fige (bilan de la Phase 4). */
  playing: boolean;
  calm: boolean;
  width: number;
  height: number;
};

const TAU = Math.PI * 2;

/** La part de la boucle où en est une animation, `null` avant son premier départ. */
function phaseOf(t: number, periodMs: number, delayMs: number): number | null {
  "worklet";
  if (t < delayMs) return null;
  return ((t - delayMs) % periodMs) / periodMs;
}

/** Ce que fait une animation à un instant : décalage, échelle, opacité (keyframes de la maquette). */
function moved(
  motion: Motion,
  p: number,
  base: number,
): { dx: number; dy: number; scale: number; opacity: number } {
  "worklet";
  if (motion === "steam")
    return {
      dx: 0,
      dy: 8 - 34 * p,
      scale: 1,
      opacity: p < 0.4 ? (p / 0.4) * 0.75 : 0.75 * (1 - (p - 0.4) / 0.6),
    };
  if (motion === "bubble")
    return {
      dx: 0,
      dy: -46 * p,
      scale: 0.6 + 0.4 * p,
      opacity: p < 0.2 ? (p / 0.2) * 0.9 : 0.9 * (1 - (p - 0.2) / 0.8),
    };
  if (motion === "spark") {
    const s = Math.sin(Math.PI * p);
    return { dx: 0, dy: 0, scale: 0.4 + 0.6 * s, opacity: s };
  }
  if (motion === "jig") {
    const s = Math.sin(Math.PI * p);
    return { dx: s, dy: -4 * s, scale: 1, opacity: base };
  }
  // glow : de 0,35 à 1 et retour.
  return {
    dx: 0,
    dy: 0,
    scale: 1,
    opacity: 0.35 + 0.65 * Math.sin(Math.PI * p),
  };
}

function drawStroke(
  canvas: SkCanvas,
  stroke: Stroke,
  ink: string,
  t: number,
  playing: boolean,
) {
  "worklet";
  const motion = stroke.motion;
  const p =
    motion && playing ? phaseOf(t, motion.periodMs, motion.delayMs) : null;
  const base = stroke.opacity ?? 1;
  const look =
    motion && p !== null
      ? moved(motion.kind, p, base)
      : { dx: 0, dy: 0, scale: 1, opacity: base };
  if (look.opacity <= 0.01) return;
  canvas.save();
  if (look.dx || look.dy) canvas.translate(look.dx, look.dy);
  if (look.scale !== 1) {
    const b = stroke.path.computeTightBounds();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    canvas.translate(cx, cy);
    canvas.scale(look.scale, look.scale);
    canvas.translate(-cx, -cy);
  }
  const color = stroke.heat ? COOK_HEAT : ink;
  if (stroke.fill !== undefined) {
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    fill.setColor(Skia.Color(color));
    fill.setAlphaf(stroke.fill * look.opacity);
    canvas.drawPath(stroke.path, fill);
  }
  if (stroke.stroke !== undefined) {
    const line = Skia.Paint();
    line.setAntiAlias(true);
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(stroke.stroke);
    line.setStrokeCap(StrokeCap.Round);
    line.setStrokeJoin(StrokeJoin.Round);
    line.setColor(Skia.Color(color));
    line.setAlphaf(look.opacity);
    canvas.drawPath(stroke.path, line);
  }
  canvas.restore();
}

/** Le mouvement d'un groupe (couvercle, couteau, cuillère) : un angle en degrés et un décalage vertical. */
function groupPose(
  group: "lid" | "chop" | "stir",
  p: number,
): { rotate: number; dy: number } {
  "worklet";
  if (group === "lid") {
    const s = Math.sin(TAU * p);
    return { rotate: -2 * s, dy: -3.5 * Math.abs(s) };
  }
  if (group === "chop")
    return { rotate: -14 * ((1 - Math.cos(TAU * p)) / 2), dy: 0 };
  return { rotate: -14 * Math.cos(TAU * p), dy: 0 };
}

function drawLayer(
  canvas: SkCanvas,
  layer: Layer,
  ink: string,
  t: number,
  playing: boolean,
) {
  "worklet";
  if (!("group" in layer)) {
    drawStroke(canvas, layer, ink, t, playing);
    return;
  }
  canvas.save();
  if (playing) {
    const pose = groupPose(layer.group, (t % layer.periodMs) / layer.periodMs);
    canvas.translate(0, pose.dy);
    canvas.rotate(pose.rotate, layer.origin.x, layer.origin.y);
  }
  layer.strokes.forEach((stroke) => {
    drawStroke(canvas, stroke, ink, t, playing);
  });
  canvas.restore();
}

/**
 * Le visuel du poste de l'étape (D-121), au trait, à l'encre du plat. Son horloge ne tourne que pendant que le
 * minuteur de l'étape tourne, écran affiché et app au premier plan, et jamais en mouvement réduit (D-040).
 */
export function StepVisual({
  visual,
  ink,
  playing,
  calm,
  width,
  height,
}: Props) {
  const clock = useMatterClock(calm || !playing);
  const layers = STEP_VISUALS[visual] ?? STEP_VISUALS.plate!;
  const scale = Math.min(width / VISUAL_BOX.width, height / VISUAL_BOX.height);
  const moving = playing && !calm;

  const picture = useDerivedValue(() => {
    const t = clock.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    canvas.translate(
      (width - VISUAL_BOX.width * scale) / 2,
      (height - VISUAL_BOX.height * scale) / 2,
    );
    canvas.scale(scale, scale);
    layers.forEach((layer) => {
      drawLayer(canvas, layer, ink, t, moving);
    });
    return recorder.finishRecordingAsPicture();
  }, [layers, ink, moving, width, height, scale]);

  return (
    <Canvas style={{ width, height }}>
      <Picture picture={picture} />
    </Canvas>
  );
}
