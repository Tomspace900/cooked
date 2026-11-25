import {
  Canvas,
  ClipOp,
  PaintStyle,
  Picture,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import { StyleSheet } from "react-native";
import { type SharedValue, useDerivedValue } from "react-native-reanimated";
import { DISH, FRAME, MATTER, NAV_SEED, type ThemeName } from "@/design/tokens";
import { AGENT } from "./agentPose";
import { hexAlpha } from "./color";

export type EndDrop = {
  x: number;
  y: number;
  r: number;
  color: string;
  /** À la réponse : fini (il plonge dans l'agent), plus bas (il rapetisse), ou rien. */
  fate: "finished" | "lowered" | "stay";
  /** Son rang parmi les finis : ils plongent l'un après l'autre. */
  order: number;
};

type Props = {
  theme: ThemeName;
  /** Les couleurs du liquide, du haut vers le bas (le dégradé du plat). */
  liquid: readonly string[];
  aura: string;
  drops: readonly EndDrop[];
  /** La couleur des restes qui filent vers chez toi, `null` sans restes. */
  leftover: string | null;
  /** Le noyau tiré (px du cadre) : les gouttes le suivent. */
  offsetX: SharedValue<number>;
  offsetY: SharedValue<number>;
  /** Le niveau du liquide (0..1), animé par l'écran. */
  level: SharedValue<number>;
  /** L'heure (horloge de la matière) où la réponse est arrivée, -1 avant. */
  outroAt: SharedValue<number>;
  /** Le temps de la matière, partagé avec l'écran pour dater la réponse. */
  clock: SharedValue<number>;
  calm: boolean;
  width: number;
  height: number;
  originY: number;
};

const TAU = Math.PI * 2;
const WAVE_STEPS = 32;

/** Une avancée de 0 à 1 sur `ms`, après `delay`, adoucie. */
function progress(t: number, delay: number, ms: number): number {
  "worklet";
  const p = Math.min(1, Math.max(0, (t - delay) / ms));
  return p * p * (3 - 2 * p);
}

/**
 * La matière de l'écran de fin (D-133) : le noyau en verre, rempli du liquide du plat jusqu'à la part des restes,
 * sa surface qui ondule ; les ingrédients en arc dessous, qui suivent le noyau tiré ; à la réponse de l'agent, les
 * finis plongent dans l'agent l'un après l'autre, ceux qui baissent rapetissent, et la bulle des restes sort du
 * noyau et file vers le point de chez toi.
 */
export function EndMatter({
  theme,
  liquid,
  aura,
  drops,
  leftover,
  offsetX,
  offsetY,
  level,
  outroAt,
  clock,
  calm,
  width,
  height,
  originY,
}: Props) {
  const e = DISH.end;
  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = (height - originY) / scale;
  const jar = e.jar[theme];

  const picture = useDerivedValue(() => {
    const t = clock.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    canvas.scale(scale, scale);
    canvas.translate(0, top);
    const outro = outroAt.value < 0 ? -1 : t - outroAt.value;
    const cx = DISH.core.x + offsetX.value;
    const cy = DISH.core.y + offsetY.value;
    const r = DISH.core.r;

    // Le verre, puis le liquide coupé à son niveau.
    const glass = Skia.Paint();
    glass.setAntiAlias(true);
    glass.setColor(Skia.Color(jar));
    canvas.drawCircle(cx, cy, r, glass);
    const surface = cy + r - 2 * r * level.value;
    if (level.value > 0.005) {
      canvas.save();
      const clip = Skia.PathBuilder.Make();
      clip.addCircle(cx, cy, r);
      canvas.clipPath(clip.build(), ClipOp.Intersect, true);
      const phase = calm ? 0 : (t / e.wave.periodMs) * TAU;
      const wave = Skia.PathBuilder.Make();
      wave.moveTo(cx - r, cy + r);
      Array.from({ length: WAVE_STEPS + 1 }, (_, i) => i).forEach((i) => {
        const x = cx - r + (2 * r * i) / WAVE_STEPS;
        wave.lineTo(
          x,
          surface + e.wave.amplitude * Math.sin(phase + (i / WAVE_STEPS) * TAU),
        );
      });
      wave.lineTo(cx + r, cy + r);
      wave.close();
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      paint.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: cx, y: surface },
          { x: cx, y: cy + r },
          liquid.map((c) => Skia.Color(c)),
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawPath(wave.build(), paint);
      canvas.restore();
    }
    const rim = Skia.Paint();
    rim.setAntiAlias(true);
    rim.setStyle(PaintStyle.Stroke);
    rim.setStrokeWidth(e.rimWidth);
    rim.setColor(Skia.Color(hexAlpha(aura, e.rimAlpha)));
    canvas.drawCircle(cx, cy, r, rim);

    // Les ingrédients : ils suivent le noyau ; à la réponse, les finis plongent dans l'agent.
    const agentY = frameHeight + AGENT.belowBottom - AGENT.ry * 0.6;
    drops.forEach((drop) => {
      let x = drop.x + offsetX.value;
      let y = drop.y + offsetY.value;
      let k = 1;
      if (outro >= 0 && drop.fate === "finished") {
        const p = progress(outro, drop.order * e.plungeGap, e.plungeMs);
        x = x + (AGENT.x - x) * p;
        y = y + (agentY - y) * p;
        k = 1 - p;
      }
      if (outro >= 0 && drop.fate === "lowered")
        k = 1 - (1 - e.shrink) * progress(outro, 0, e.plungeMs);
      if (k <= 0.01) return;
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: x - drop.r * 0.28, y: y - drop.r * 0.4 },
          drop.r * k * 1.4,
          [Skia.Color(MATTER.white), Skia.Color(drop.color)],
          [0, 0.46],
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(x, y, drop.r * k, paint);
    });

    // Les restes sortent du noyau et filent vers le point de chez toi.
    if (leftover && outro >= 0) {
      const p = progress(outro, e.flyDelay, e.flyMs);
      if (p < 1) {
        const x = cx + (NAV_SEED.x - cx) * p;
        const y = cy + (NAV_SEED.y - cy) * p;
        const bubble = Skia.Paint();
        bubble.setAntiAlias(true);
        bubble.setColor(Skia.Color(leftover));
        canvas.drawCircle(x, y, e.leftoverR * (1 - 0.6 * p), bubble);
      }
    }
    return recorder.finishRecordingAsPicture();
  }, [jar, liquid, aura, drops, leftover, calm, width, height, originY]);

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}
