import { Skia, type SkPath } from "@shopify/react-native-skia";

/**
 * Les visuels des postes (handoff/maquettes/CopiloteSoir `?vue=cuisine`), au trait, dans un cadre de 200 × 160 :
 * les huit de la maquette, traduits de son SVG, et le batteur (D-096), dessiné dans le même esprit. Chaque trait
 * dit sa forme, son remplissage, son épaisseur et son animation ; `StepVisual` les dessine.
 */

export type Motion =
  /** La vapeur monte et s'efface. */
  | "steam"
  /** Une bulle monte du fond. */
  | "bubble"
  /** Une étincelle de la poêle. */
  | "spark"
  /** Un morceau saute dans la poêle. */
  | "jig"
  /** Une lumière qui pulse (le voyant, la résistance du four). */
  | "glow";

export type GroupMotion = "lid" | "chop" | "stir";

export type Stroke = {
  path: SkPath;
  /** Opacité du remplissage à l'encre, rien sans remplissage. */
  fill?: number;
  /** Épaisseur du trait, rien sans trait. */
  stroke?: number;
  /** Opacité de base de l'élément (1 par défaut). */
  opacity?: number;
  /** La résistance du four : l'orange de la chaleur. */
  heat?: boolean;
  motion?: { kind: Motion; periodMs: number; delayMs: number };
};

export type Layer =
  | Stroke
  | {
      group: GroupMotion;
      periodMs: number;
      origin: { x: number; y: number };
      strokes: Stroke[];
    };

const svg = (d: string): SkPath => Skia.Path.MakeFromSVGString(d)!;
const circle = (x: number, y: number, r: number) => {
  const b = Skia.PathBuilder.Make();
  b.addCircle(x, y, r);
  return b.build();
};
const rect = (x: number, y: number, w: number, h: number, r: number) => {
  const b = Skia.PathBuilder.Make();
  b.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r));
  return b.build();
};
const oval = (cx: number, cy: number, rx: number, ry: number) => {
  const b = Skia.PathBuilder.Make();
  b.addOval(Skia.XYWHRect(cx - rx, cy - ry, rx * 2, ry * 2));
  return b.build();
};
const steam = (
  d: string,
  periodMs: number,
  delayMs: number,
  stroke = 3,
): Stroke => ({
  path: svg(d),
  stroke,
  opacity: 0,
  motion: { kind: "steam", periodMs, delayMs },
});

export const VISUAL_BOX = { width: 200, height: 160 } as const;

export const STEP_VISUALS: Record<string, Layer[]> = {
  pot: [
    steam("M78 46 q-8 -12 0 -24 q8 -12 0 -24", 2400, 0),
    steam("M100 46 q-8 -12 0 -24 q8 -12 0 -24", 2400, 800),
    steam("M122 46 q-8 -12 0 -24 q8 -12 0 -24", 2400, 1600),
    {
      path: svg(
        "M32 62 h136 v56 a24 24 0 0 1 -24 24 h-88 a24 24 0 0 1 -24 -24 z",
      ),
      fill: 0.1,
      stroke: 3.5,
    },
    { path: svg("M32 74 h-16 M168 74 h16"), stroke: 5 },
    {
      path: svg("M40 82 q15 -7 30 0 t30 0 t30 0 t30 0"),
      stroke: 2.5,
      opacity: 0.6,
    },
    ...[
      [70, 130, 5, 0],
      [96, 132, 6, 400],
      [120, 130, 4, 800],
      [142, 132, 5, 1150],
    ].map(
      ([x, y, r, delay]): Stroke => ({
        path: circle(x!, y!, r!),
        stroke: 2.5,
        opacity: 0,
        motion: { kind: "bubble", periodMs: 1500, delayMs: delay! },
      }),
    ),
  ],
  rice: [
    steam("M44 44 q-6 -10 0 -20 q6 -10 0 -20", 2600, 0),
    steam("M156 44 q-6 -10 0 -20 q6 -10 0 -20", 2600, 1300),
    {
      group: "lid",
      periodMs: 900,
      origin: { x: 100, y: 60 },
      strokes: [
        { path: svg("M28 64 q72 -40 144 0 z"), fill: 0.16, stroke: 3.5 },
        { path: circle(100, 40, 7), fill: 0.3, stroke: 3 },
      ],
    },
    {
      path: svg(
        "M34 68 h132 v50 a24 24 0 0 1 -24 24 h-84 a24 24 0 0 1 -24 -24 z",
      ),
      fill: 0.1,
      stroke: 3.5,
    },
    { path: svg("M34 80 h-16 M166 80 h16"), stroke: 5 },
    {
      path: svg(
        "M58 104 l6 -3 M80 112 l6 2 M104 100 l5 -4 M124 112 l6 1 M144 102 l4 4 M70 124 l6 -1 M114 126 l5 -3",
      ),
      stroke: 3,
      opacity: 0.7,
    },
  ],
  pan: [
    {
      path: svg("M40 70 l-8 -10 M64 58 l-3 -12 M112 56 l3 -12 M136 66 l8 -10"),
      stroke: 3,
      opacity: 0,
      motion: { kind: "spark", periodMs: 700, delayMs: 0 },
    },
    {
      path: svg("M52 64 l-6 -9 M90 54 l0 -12 M124 60 l6 -9"),
      stroke: 3,
      opacity: 0,
      motion: { kind: "spark", periodMs: 700, delayMs: 350 },
    },
    { path: oval(88, 104, 72, 30), fill: 0.1, stroke: 3.5 },
    { path: oval(88, 100, 58, 20), fill: 0.08, stroke: 2, opacity: 0.6 },
    { path: svg("M158 98 l38 -12"), stroke: 8 },
    ...[
      [56, 88, 20, 0],
      [84, 96, 22, 150],
      [110, 86, 18, 300],
    ].map(
      ([x, y, w, delay]): Stroke => ({
        path: rect(x!, y!, w!, 12, 5),
        fill: 0.35,
        motion: { kind: "jig", periodMs: 500, delayMs: delay! },
      }),
    ),
  ],
  cooker: [
    steam("M128 36 q-6 -10 0 -20 q6 -10 0 -20", 2400, 0),
    steam("M140 40 q-5 -8 0 -16 q5 -8 0 -16", 2400, 1200, 2.5),
    { path: svg("M34 64 q66 -58 132 0 z"), fill: 0.16, stroke: 3.5 },
    { path: svg("M84 30 q16 -9 32 0"), stroke: 5 },
    { path: rect(124, 40, 16, 8, 4), fill: 0.4 },
    {
      path: svg(
        "M30 66 h140 v54 a28 28 0 0 1 -28 28 h-84 a28 28 0 0 1 -28 -28 z",
      ),
      fill: 0.1,
      stroke: 3.5,
    },
    { path: svg("M30 78 h140"), stroke: 2.5, opacity: 0.6 },
    { path: rect(72, 96, 56, 28, 12), fill: 0.14, stroke: 2.5 },
    {
      path: circle(88, 110, 5),
      fill: 1,
      opacity: 0,
      motion: { kind: "glow", periodMs: 1400, delayMs: 0 },
    },
    { path: circle(112, 110, 5), stroke: 2.5, opacity: 0.55 },
  ],
  oven: [
    { path: rect(20, 16, 160, 132, 18), fill: 0.1, stroke: 3.5 },
    { path: svg("M20 46 h160"), stroke: 3 },
    { path: circle(44, 31, 6), stroke: 3 },
    { path: circle(66, 31, 6), stroke: 3 },
    { path: rect(38, 60, 124, 70, 12), fill: 0.14, stroke: 2.5 },
    { path: circle(70, 98, 9), fill: 0.35 },
    { path: circle(94, 101, 9), fill: 0.35 },
    { path: circle(118, 97, 9), fill: 0.35 },
    { path: circle(140, 101, 8), fill: 0.35 },
    {
      path: svg("M48 120 l13 -7 l13 7 l13 -7 l13 7 l13 -7 l13 7 l13 -7 l13 7"),
      stroke: 3.5,
      opacity: 0.35,
      heat: true,
      motion: { kind: "glow", periodMs: 1400, delayMs: 0 },
    },
  ],
  board: [
    { path: rect(14, 100, 172, 42, 16), fill: 0.12, stroke: 3.5 },
    { path: circle(168, 121, 6), stroke: 2.5 },
    { path: rect(36, 110, 14, 12, 3), fill: 0.4 },
    { path: rect(56, 114, 14, 12, 3), fill: 0.4 },
    { path: rect(44, 124, 14, 10, 3), fill: 0.4 },
    {
      group: "chop",
      periodMs: 650,
      origin: { x: 160, y: 82 },
      strokes: [
        {
          path: svg("M66 100 L148 74 L154 88 L76 108 Z"),
          fill: 0.2,
          stroke: 3,
        },
        { path: svg("M150 80 l34 -10"), stroke: 10 },
      ],
    },
  ],
  bowl: [
    {
      group: "stir",
      periodMs: 1100,
      origin: { x: 100, y: 96 },
      strokes: [
        { path: svg("M100 96 l26 -78"), stroke: 5 },
        { path: oval(98, 96, 9, 6), fill: 0.5 },
      ],
    },
    { path: svg("M24 82 h152 a76 62 0 0 1 -152 0 z"), fill: 0.12, stroke: 3.5 },
    { path: svg("M44 92 q56 18 112 0"), stroke: 2.5, opacity: 0.6 },
  ],
  plate: [
    steam("M80 62 q-7 -11 0 -22 q7 -11 0 -22", 2600, 0),
    steam("M104 58 q-7 -11 0 -22 q7 -11 0 -22", 2600, 900),
    steam("M126 62 q-7 -11 0 -22 q7 -11 0 -22", 2600, 1800),
    { path: oval(100, 116, 86, 28), fill: 0.1, stroke: 3.5 },
    { path: oval(100, 114, 60, 17), stroke: 2, opacity: 0.5 },
    { path: svg("M62 112 q38 -50 76 0 z"), fill: 0.3, stroke: 3 },
  ],
  // Le batteur (D-096) : un saladier, le corps du batteur au-dessus, ses deux fouets qui tournent.
  mixer: [
    {
      group: "stir",
      periodMs: 500,
      origin: { x: 110, y: 52 },
      strokes: [
        { path: rect(70, 18, 80, 34, 14), fill: 0.16, stroke: 3.5 },
        { path: svg("M150 30 h22 q8 0 8 8 v6"), stroke: 5 },
        { path: svg("M96 52 v24 M124 52 v24"), stroke: 3 },
        { path: oval(96, 84, 7, 10), stroke: 2.5 },
        { path: oval(124, 84, 7, 10), stroke: 2.5 },
      ],
    },
    { path: svg("M24 88 h152 a76 56 0 0 1 -152 0 z"), fill: 0.12, stroke: 3.5 },
    { path: svg("M44 98 q56 16 112 0"), stroke: 2.5, opacity: 0.6 },
  ],
};
