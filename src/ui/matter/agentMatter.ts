import {
  BlendMode,
  BlurStyle,
  PaintStyle,
  type SkCanvas,
  Skia,
  type SkPaint,
  TileMode,
} from "@shopify/react-native-skia";
import { AGENT_DROPS, MATTER } from "@/design/tokens";
import { AGENT, type AgentPose } from "./agentPose";
import { mixRgb, parseHex, rgba, shade } from "./color";

/**
 * Les gouttes de l'agent telles que la toile les lit à chaque image (repère du cadre 390) : la goutte de retour
 * (`undo` : sa taille, 0 = absente) et la goutte de confirmation avec son fil (D-081, D-082).
 */
export type AgentDropsFrame = {
  undo: number;
  confirm: {
    x: number;
    y: number;
    /** Taille (0 = absente) ; elle naît petite, éclate un peu en partant. */
    s: number;
    /** Le fil casse de 0 à 1 ; chaque moitié se résorbe vers son bout. */
    broken: number;
    color: string;
  } | null;
};

/** Filtre gluant des maquettes de la Phase 3 (`gooAgent`) : flou 8, seuil alpha `22, -9`. */
const GOO = {
  blur: 8,
  alpha: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 22, -9],
};
/** Le fil : des perles que le gluant fond en un cou liquide (maquette 02). */
const BEADS = { step: 8, max: 24, mid: 9.5, end: 10.5, min: 5.2, thin: 26 };
const UNDO = AGENT_DROPS.undo;
const CONFIRM = AGENT_DROPS.confirm;
/** Le signe ↺ dessiné en trait (sans police) : un arc et sa pointe, en fraction du rayon. */
const GLYPH = { r: 0.42, width: 0.13, sweep: 290, start: -60, head: 0.22 };
const BOB = { speed: 0.002, height: 2 };

const gooFilter = Skia.ImageFilter.MakeColorFilter(
  Skia.ColorFilter.MakeMatrix(GOO.alpha),
  Skia.ImageFilter.MakeBlur(GOO.blur, GOO.blur, TileMode.Decal, null),
);
const shineBlur = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1, true);

/** Le haut du bord de l'agent à l'abscisse `x`, pour sa pose du moment. */
export function edgeY(pose: AgentPose, x: number): number {
  "worklet";
  const u = (x - AGENT.x) / pose.rx;
  return pose.by - pose.ry * Math.sqrt(Math.max(0, 1 - u * u));
}

/** Le centre de la goutte de retour, sur l'épaule droite de l'agent, qui flotte un peu. */
export function undoCenter(
  pose: AgentPose,
  clock: number,
): { x: number; y: number } {
  "worklet";
  return {
    x: UNDO.x,
    y:
      edgeY(pose, UNDO.x) -
      UNDO.r -
      UNDO.gap +
      BOB.height * Math.sin(clock * BOB.speed),
  };
}

function agentShader(
  pose: AgentPose,
  colors: readonly string[],
  positions: readonly number[],
) {
  "worklet";
  return Skia.Shader.MakeRadialGradient(
    { x: pose.fx, y: pose.fy },
    pose.rx * AGENT.reach,
    colors.map((c) => Skia.Color(c)),
    [...positions],
    TileMode.Clamp,
    Skia.Matrix()
      .translate(pose.fx, pose.fy)
      .scale(1, pose.ry / pose.rx)
      .translate(-pose.fx, -pose.fy),
  );
}

/** Une goutte pleine : blanc en haut à gauche, sa couleur, puis son ombre (maquette 01). */
function dropShader(x: number, y: number, r: number, a: string, b: string) {
  "worklet";
  return Skia.Shader.MakeRadialGradient(
    { x: x - r * 0.24, y: y - r * 0.4 },
    Math.max(1, r * 1.6),
    [Skia.Color(MATTER.white), Skia.Color(a), Skia.Color(b)],
    [0, 0.45, 1],
    TileMode.Clamp,
  );
}

/**
 * Les gouttes dans le gluant : la goutte de retour, le fil en perles, la goutte de confirmation. Le plat les
 * dessine dans son propre calque gluant, avec ses gouttes à lui.
 */
export function drawDropShapes(
  canvas: SkCanvas,
  pose: AgentPose,
  drops: AgentDropsFrame,
  colors: readonly string[],
  clock: number,
  paint: SkPaint,
) {
  "worklet";
  if (drops.undo > 0) {
    const c = undoCenter(pose, clock);
    const r = UNDO.r * drops.undo;
    paint.setShader(dropShader(c.x, c.y, r, colors[1]!, colors[2]!));
    canvas.drawCircle(c.x, c.y, r, paint);
  }
  const d = drops.confirm;
  if (!d || d.s <= 0) return;
  // Le fil : de l'agent au bas de la goutte, une courbe de perles plus fines au milieu.
  const ax = AGENT.x + Math.max(-60, Math.min(60, (d.x - AGENT.x) * 0.25));
  const ay = edgeY(pose, ax) + 8;
  const ex = d.x;
  const ey = d.y + CONFIRM.r * d.s * 0.72;
  const dist = Math.hypot(ex - ax, ey - ay);
  const f1 = 1 - d.broken;
  const n =
    ey < ay && f1 > 0
      ? Math.max(2, Math.min(BEADS.max, Math.round(dist / BEADS.step)))
      : 0;
  const cx = (ax + ex) / 2;
  const cy = (ay + ey) / 2;
  const from = parseHex(colors[1]!);
  const to = parseHex(d.color);
  const rMid = Math.max(
    BEADS.min,
    Math.min(BEADS.mid, BEADS.mid - dist / BEADS.thin),
  );
  paint.setShader(null);
  Array.from({ length: n }).forEach((_, i) => {
    let t = n === 1 ? 0.5 : i / (n - 1);
    if (f1 < 1) t = t < 0.5 ? t * f1 : 1 - (1 - t) * f1;
    const u = 1 - t;
    const x = u * u * ax + 2 * u * t * cx + t * t * ex;
    const y = u * u * ay + 2 * u * t * cy + t * t * ey;
    const r = rMid + (BEADS.end - rMid) * (2 * t - 1) ** 2;
    paint.setColor(Skia.Color(rgba(mixRgb(from, to, t), 1)));
    canvas.drawCircle(x, y, r, paint);
  });
  const r = CONFIRM.r * d.s;
  paint.setShader(dropShader(d.x, d.y, r, d.color, shade(d.color, 0.25, 1)));
  canvas.drawCircle(d.x, d.y, r, paint);
}

function drawShapes(
  canvas: SkCanvas,
  pose: AgentPose,
  drops: AgentDropsFrame,
  colors: readonly string[],
  positions: readonly number[],
  clock: number,
  paint: SkPaint,
) {
  "worklet";
  paint.setShader(agentShader(pose, colors, positions));
  canvas.drawOval(
    Skia.XYWHRect(
      AGENT.x - pose.rx,
      pose.by - pose.ry,
      pose.rx * 2,
      pose.ry * 2,
    ),
    paint,
  );
  drawDropShapes(canvas, pose, drops, colors, clock, paint);
}

/**
 * L'agent et ses gouttes dans un même gluant (maquettes 01 et 02, D-091) : flou puis seuil, redessinés nets par
 * dessus (`atop`). La goutte de retour y fait un pont avec l'épaule de l'agent ; le fil de la goutte de
 * confirmation est un cou liquide. Puis les reflets et le signe ↺, au-dessus du gluant.
 */
export function drawAgentMatter(
  canvas: SkCanvas,
  pose: AgentPose,
  drops: AgentDropsFrame,
  colors: readonly string[],
  positions: readonly number[],
  ink: string,
  clock: number,
) {
  "worklet";
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const goo = Skia.Paint();
  goo.setImageFilter(gooFilter);
  canvas.saveLayer();
  canvas.saveLayer(goo);
  drawShapes(canvas, pose, drops, colors, positions, clock, paint);
  canvas.restore();
  paint.setBlendMode(BlendMode.SrcATop);
  drawShapes(canvas, pose, drops, colors, positions, clock, paint);
  canvas.restore();
  drawDropTops(canvas, pose, drops, ink, clock);
}

/** Au-dessus du gluant : les reflets des gouttes et le signe ↺. */
export function drawDropTops(
  canvas: SkCanvas,
  pose: AgentPose,
  drops: AgentDropsFrame,
  ink: string,
  clock: number,
) {
  "worklet";
  const shine = Skia.Paint();
  shine.setColor(Skia.Color(MATTER.white));
  shine.setMaskFilter(shineBlur);
  shine.setAlphaf(0.6);
  if (drops.undo > 0) {
    const c = undoCenter(pose, clock);
    const r = UNDO.r * drops.undo;
    canvas.save();
    canvas.translate(c.x - r * 0.32, c.y - r * 0.55);
    canvas.rotate(-24, 0, 0);
    canvas.drawOval(
      Skia.XYWHRect(-r * 0.27, -r * 0.16, r * 0.54, r * 0.32),
      shine,
    );
    canvas.restore();
    // Le signe ↺ : un arc presque fermé et sa pointe.
    const g = r * GLYPH.r;
    const stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(PaintStyle.Stroke);
    stroke.setStrokeWidth(r * GLYPH.width);
    stroke.setColor(Skia.Color(ink));
    const arc = Skia.PathBuilder.Make()
      .addArc(
        Skia.XYWHRect(c.x - g, c.y - g, g * 2, g * 2),
        GLYPH.start,
        GLYPH.sweep,
      )
      .build();
    canvas.drawPath(arc, stroke);
    const a = (GLYPH.start * Math.PI) / 180;
    const hx = c.x + g * Math.cos(a);
    const hy = c.y + g * Math.sin(a);
    const h = r * GLYPH.head;
    const head = Skia.PathBuilder.Make()
      .moveTo(hx - h, hy - h * 0.2)
      .lineTo(hx + h * 0.35, hy - h * 0.9)
      .lineTo(hx + h * 0.55, hy + h * 0.45)
      .close()
      .build();
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    fill.setColor(Skia.Color(ink));
    canvas.drawPath(head, fill);
  }
  const d = drops.confirm;
  if (d && d.s > 0) {
    const r = CONFIRM.r * d.s;
    canvas.save();
    canvas.translate(d.x - r * 0.3, d.y - r * 0.44);
    canvas.rotate(-24, 0, 0);
    canvas.drawOval(
      Skia.XYWHRect(-r * 0.28, -r * 0.16, r * 0.56, r * 0.32),
      shine,
    );
    canvas.restore();
  }
}

/** Des gouttes à dessiner ? Sinon l'agent reste dans son dessin simple, sans calque gluant (moins de chauffe). */
export function hasDrops(drops: AgentDropsFrame): boolean {
  "worklet";
  return drops.undo > 0 || (drops.confirm !== null && drops.confirm.s > 0);
}
