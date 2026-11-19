import {
  BlurStyle,
  PaintStyle,
  type SkCanvas,
  Skia,
  type SkPaint,
  TileMode,
} from "@shopify/react-native-skia";
import { AGENT_DROPS, FRAME, MATTER, VOICE } from "@/design/tokens";
import { AGENT, type AgentPose } from "./agentPose";
import { shade } from "./color";
import { drawBodiesGoo, type GlassScene, type GooBody } from "./glass";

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
    color: string;
  } | null;
};

const UNDO = AGENT_DROPS.undo;
const FRAME_WIDTH = FRAME.width;
const CONFIRM = AGENT_DROPS.confirm;
/** Le signe ↺ dessiné en trait (sans police) : un arc et sa pointe, en fraction du rayon. */
const GLYPH = { r: 0.42, width: 0.13, sweep: 290, start: -60, head: 0.22 };
const BOB = { speed: 0.002, height: 2 };

const shineBlur = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1, true);

const WAVE_STEPS = 72;
/** En dessous, l'onde ne se voit pas : l'ovale simple suffit. */
const VOL_MIN = 0.02;

/**
 * Le contour de l'agent qui ondule avec la voix (maquette 03, `contour`) : le haut de l'ovale porte deux ondes qui
 * glissent, d'autant plus fortes qu'on parle fort ; le bas descend sous l'écran.
 */
export function agentOutline(pose: AgentPose) {
  "worklet";
  const b = Skia.PathBuilder.Make();
  Array.from({ length: WAVE_STEPS + 1 }).forEach((_, i) => {
    const t = Math.PI + (Math.PI * i) / WAVE_STEPS;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const up = Math.max(0, -s);
    const d =
      pose.vol *
      VOICE.wave *
      up ** 1.3 *
      (0.55 * Math.sin(t * 9 + pose.clock * 0.0075) +
        0.45 * Math.sin(t * 17 - pose.clock * 0.013));
    const nx = c * pose.ry;
    const ny = s * pose.rx;
    const nl = Math.hypot(nx, ny) || 1;
    const x = AGENT.x + pose.rx * c + (nx / nl) * d;
    const y = pose.by + pose.ry * s + (ny / nl) * d;
    if (i === 0) b.moveTo(x, y);
    else b.lineTo(x, y);
  });
  b.lineTo(AGENT.x + pose.rx, pose.by + pose.ry);
  b.lineTo(AGENT.x - pose.rx, pose.by + pose.ry);
  b.close();
  return b.build();
}

/** L'agent : son ovale, ou son contour qui ondule quand on lui parle. */
export function drawAgentBody(
  canvas: SkCanvas,
  pose: AgentPose,
  paint: SkPaint,
) {
  "worklet";
  if (pose.vol > VOL_MIN) canvas.drawPath(agentOutline(pose), paint);
  else
    canvas.drawOval(
      Skia.XYWHRect(
        AGENT.x - pose.rx,
        pose.by - pose.ry,
        pose.rx * 2,
        pose.ry * 2,
      ),
      paint,
    );
}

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
 * Les gouttes dans le gluant : la goutte de retour, et la goutte de confirmation qui flotte au-dessus de l'agent,
 * sans fil (Thomas, 2026-11-18) ; ramenée vers lui, le gluant les fond.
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
  const r = CONFIRM.r * d.s;
  paint.setShader(dropShader(d.x, d.y, r, d.color, shade(d.color, 0.25, 1)));
  canvas.drawCircle(d.x, d.y, r, paint);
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

/**
 * L'agent et ses gouttes vus par le gluant : des ovales dans le repère du cadre (centre, demi-axes), de la couleur
 * de leurs ponts. Le plat les ajoute à ses propres gouttes, pour un seul gluant.
 */
export function agentGooBodies(
  pose: AgentPose,
  drops: AgentDropsFrame,
  colors: readonly string[],
  clock: number,
): GooBody[] {
  "worklet";
  const bodies: GooBody[] = [
    { x: AGENT.x, y: pose.by, rx: pose.rx, ry: pose.ry, color: colors[1]! },
  ];
  if (drops.undo > 0) {
    const c = undoCenter(pose, clock);
    const r = UNDO.r * drops.undo;
    bodies.push({ x: c.x, y: c.y, rx: r, ry: r, color: colors[1]! });
  }
  const d = drops.confirm;
  if (d && d.s > 0) {
    const r = CONFIRM.r * d.s;
    bodies.push({ x: d.x, y: d.y, rx: r, ry: r, color: d.color });
  }
  return bodies;
}

/**
 * L'agent et ses gouttes dans le gluant de toute la matière (maquette 01, D-091) : dessinés nets, puis les ponts
 * par-dessus (`drawBodiesGoo`). La goutte de retour y fait un pont avec l'épaule de l'agent. Puis les reflets et le
 * signe ↺, au-dessus du gluant.
 */
export function drawAgentMatter(
  canvas: SkCanvas,
  pose: AgentPose,
  drops: AgentDropsFrame,
  colors: readonly string[],
  positions: readonly number[],
  ink: string,
  clock: number,
  glass: GlassScene,
) {
  "worklet";
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(agentShader(pose, colors, positions));
  drawAgentBody(canvas, pose, paint);
  drawDropShapes(canvas, pose, drops, colors, clock, paint);
  drawBodiesGoo(canvas, agentGooBodies(pose, drops, colors, clock), glass);
  drawDropTops(canvas, pose, drops, ink, clock);
}

/**
 * Le voile (D-093) : pendant la saisie, la réflexion, une question ou une confirmation, le fond se brunit ; seuls
 * l'agent, ses gouttes et la phrase restent clairs (l'agent est redessiné par-dessus).
 */
export function drawVeil(
  canvas: SkCanvas,
  color: string,
  amount: number,
  top: number,
  height: number,
) {
  "worklet";
  if (amount <= 0) return;
  const paint = Skia.Paint();
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(paint.getAlphaf() * Math.min(1, amount));
  canvas.drawRect(Skia.XYWHRect(0, -top, FRAME_WIDTH, height + top * 2), paint);
}

/** Des gouttes à dessiner ? Sinon l'agent reste dans son dessin simple, sans calque gluant (moins de chauffe). */
export function hasDrops(drops: AgentDropsFrame): boolean {
  "worklet";
  return drops.undo > 0 || (drops.confirm !== null && drops.confirm.s > 0);
}
