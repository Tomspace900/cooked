import {
  BlurStyle,
  ClipOp,
  PaintStyle,
  type SkCanvas,
  type SkFont,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import type { Light } from "@/design/light";
import {
  FRAME,
  GESTURES,
  MATTER,
  MOTION,
  PHYSICS,
  type Rgb,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import {
  type Bubble,
  type Field,
  isUrgent,
  takenScale,
} from "@/engine/physics/field";
import { hexAlpha, mixRgb, rgba, shade } from "./color";

/** Textes déjà traduits, lus par le worklet de dessin. */
export type FieldTexts = {
  /** Étiquette courte par clé de produit (« Poulet »). */
  labels: Record<string, string>;
  /** Nom de tas : `fridge.<aisle>` et `store.<aisle>`. */
  pools: Record<string, string>;
  /** « {count} à prendre » et « tout est pris ». */
  toTake: string;
  allTaken: string;
  /** Échéance par nombre de jours restants (0 à 6), au-delà : « dans N j ». */
  when: string[];
  inDays: string;
};

export type FieldFonts = {
  labels: SkFont[];
  when: SkFont;
  poolName: SkFont;
  poolCount: SkFont;
  seed: SkFont;
};

/** Point de lumière en haut à droite : une destination (handoff/docs/03 §6). */
export type Seed = {
  x: number;
  y: number;
  color: string;
  glow: string;
  label: string;
};

export type FieldScene = {
  field: Field;
  texts: FieldTexts;
  fonts: FieldFonts;
  theme: ThemeName;
  light: Light;
  /** Horloge des boucles décoratives (ms), figée quand le champ est en pause. */
  clock: number;
  /** Bulle maintenue et progression de l'anneau (0..1), ou -1. */
  holdIndex: number;
  holdProgress: number;
  /** Mouvement réduit : pas de morph, slosh, dérive ni respiration. */
  calm: boolean;
  /** Hauteur visible sous l'origine, en px du cadre (l'écran du Pixel est plus haut que 844). */
  height: number;
  /** Hauteur au-dessus de l'origine du cadre (barre d'état), en px du cadre. */
  top: number;
  /** Hauteur du bandeau voilé (px du cadre) et flou d'arrière-plan activé ou non (à mesurer en Phase 0). */
  bandHeight: number;
  bandBlur: boolean;
  seeds: Seed[];
};

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
const MORPH_AMPLITUDE = 0.035;
const SLOSH_SHIFT = 0.04;
const SLOSH_TILT = 3;
const LIQUID_OVERFLOW = 1.08;
const LIQUID_BOTTOM = 0.06;
const LIQUID_DOME = 0.07;
const FULL_LIQUID = 0.97;
const EMBER_REACH = 1.9;
const SHEET_PULL_RATIO = 0.6;
const SHEET_SHRINK = 0.06;
const SHEET_RADIUS = 40;
const ORB = { x: 195, y: 56, radius: 75 } as const;
const AURA = {
  x: 250,
  y: 430,
  radius: 300,
  driftX: 60,
  driftY: 40,
  driftScale: 0.12,
} as const;
const AMBIENT = { x: 285, belowBottom: 166, rx: 330, ry: 230 } as const;
const BREATH = {
  x: 195,
  belowBottom: 61,
  rx: 220,
  ry: 140,
  focusY: 0.26,
  swellX: 0.06,
  swellY: 0.12,
} as const;
const LABEL_BOX_TOP = 40;

function loop(clock: number, period: number, phase: number): number {
  "worklet";
  return Math.sin((clock / period) * TAU + phase);
}

function color(value: string) {
  "worklet";
  return Skia.Color(value);
}

function drawTracked(
  canvas: SkCanvas,
  text: string,
  cx: number,
  y: number,
  font: SkFont,
  tracking: number,
  paint: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  const spacing = font.getSize() * tracking;
  const widths: number[] = [];
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const w = font.getTextWidth(text[i]!);
    widths.push(w);
    total += w + (i < text.length - 1 ? spacing : 0);
  }
  let x = cx - total / 2;
  for (let i = 0; i < text.length; i++) {
    canvas.drawText(text[i]!, x, y, paint, font);
    x += widths[i]! + spacing;
  }
}

function drawCentered(
  canvas: SkCanvas,
  text: string,
  cx: number,
  y: number,
  font: SkFont,
  paint: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  canvas.drawText(text, cx - font.getTextWidth(text) / 2, y, paint, font);
}

function whenLabel(texts: FieldTexts, days: number): string {
  "worklet";
  const known = texts.when[Math.max(0, days)];
  return known ?? texts.inDays.replace("{days}", String(days));
}

function labelFont(fonts: FieldFonts, text: string): SkFont {
  "worklet";
  if (text.length > 10) return fonts.labels[3]!;
  if (text.length > 9) return fonts.labels[2]!;
  if (text.length > 7) return fonts.labels[1]!;
  return fonts.labels[0]!;
}

function baseKey(key: string): string {
  "worklet";
  return key.replace(/-re\d+$/, "");
}

function drawBackground(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { light, theme, clock, calm, field } = scene;
  const th = THEMES[theme];
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: -scene.top },
      { x: 0, y: scene.height },
      [color(rgba(light.top, 1)), color(rgba(light.bottom, 1))],
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(
    Skia.XYWHRect(0, -scene.top, FRAME.width, scene.height + scene.top),
    paint,
  );

  const progress = Math.max(0, Math.min(1, -field.offset / FRAME.width));
  const auraOpacity = 0.55 - light.light * 0.2;
  const drift = calm ? 0 : (loop(clock, MOTION.loops.drift, 0) + 1) / 2;
  const auraColor = progress > 0.5 ? th.auraStore : th.aura;
  const aura = Skia.Paint();
  const ax = AURA.x + AURA.driftX * drift;
  const ay = AURA.y + AURA.driftY * drift;
  aura.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: ax, y: ay },
      AURA.radius * (1 + AURA.driftScale * drift),
      [color(hexAlpha(auraColor, auraOpacity)), color(hexAlpha(auraColor, 0))],
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(
    Skia.XYWHRect(0, -scene.top, FRAME.width, scene.height + scene.top),
    aura,
  );

  const ambient = Skia.Paint();
  const ambientY = scene.height + AMBIENT.belowBottom;
  const matrix = Skia.Matrix();
  matrix.translate(AMBIENT.x, ambientY);
  matrix.scale(1, AMBIENT.ry / AMBIENT.rx);
  matrix.translate(-AMBIENT.x, -ambientY);
  ambient.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: AMBIENT.x, y: ambientY },
      AMBIENT.rx,
      [color(rgba(light.ambient, 0.7)), color(rgba(light.ambient, 0))],
      null,
      TileMode.Clamp,
      matrix,
    ),
  );
  canvas.drawRect(
    Skia.XYWHRect(0, -scene.top, FRAME.width, scene.height + scene.top),
    ambient,
  );
}

function drawEmber(
  canvas: SkCanvas,
  b: Bubble,
  radius: number,
  scene: FieldScene,
) {
  "worklet";
  const pulse = scene.calm
    ? 0.5
    : (loop(scene.clock, MOTION.loops.ember, b.phase) + 1) / 2;
  const opacity = (0.45 + 0.55 * pulse) * (0.75 - scene.light.light * 0.45);
  const reach = radius * EMBER_REACH * (0.9 + 0.25 * pulse);
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: b.x, y: b.y },
      reach,
      [
        color(hexAlpha(MATTER.ember, opacity)),
        color(hexAlpha(MATTER.ember, opacity * 0.5)),
        color(hexAlpha(MATTER.ember, 0)),
      ],
      [0, 0.45, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawCircle(b.x, b.y, reach, paint);
}

function drawGlassBubble(
  canvas: SkCanvas,
  b: Bubble,
  index: number,
  radius: number,
  scene: FieldScene,
) {
  "worklet";
  const { theme, clock, calm } = scene;
  const th = THEMES[theme];
  const milk = theme === "milk";
  const urgent = isUrgent(b);
  const wobble = PHYSICS.jiggleAmount * b.jiggle * Math.sin(b.jiggleT);
  const morphPeriod = MOTION.loops.morphMin + (index % 4) * 1000;
  const morph = calm ? 0 : MORPH_AMPLITUDE * loop(clock, morphPeriod, b.phase);
  const morphAngle = calm ? 0 : (clock / morphPeriod) * 360 + b.phase * DEG;

  canvas.save();
  canvas.translate(b.x, b.y);
  canvas.scale(1 + wobble, 1 - wobble);
  // Étirement dans le sens de la vitesse (secousse, jet) : la bulle reste souple (D-024).
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 0.05) {
    const stretch = Math.min(
      PHYSICS.stretchMax,
      speed * PHYSICS.stretchPerSpeed,
    );
    const heading = Math.atan2(b.vy, b.vx) * DEG;
    canvas.rotate(heading, 0, 0);
    canvas.scale(1 + stretch, 1 - stretch * 0.7);
    canvas.rotate(-heading, 0, 0);
  }
  canvas.rotate(morphAngle, 0, 0);
  canvas.scale(1 + morph, 1 - morph);
  canvas.rotate(-morphAngle, 0, 0);

  const body = Skia.Paint();
  body.setColor(
    color(
      hexAlpha(b.color, milk ? MATTER.glassBody.milk : MATTER.glassBody.night),
    ),
  );
  canvas.drawCircle(0, 0, radius, body);

  if (b.fill > 0.002) {
    canvas.save();
    canvas.clipRRect(
      Skia.RRectXY(
        Skia.XYWHRect(-radius, -radius, radius * 2, radius * 2),
        radius,
        radius,
      ),
      ClipOp.Intersect,
      true,
    );
    const height = b.fill * LIQUID_OVERFLOW * radius * 2;
    const top = radius + LIQUID_BOTTOM * radius * 2 - height;
    const sloshPeriod = urgent ? MOTION.loops.sloshUrgent : MOTION.loops.slosh;
    const slosh = calm ? 0 : loop(clock, sloshPeriod, b.phase);
    // Le liquide traîne derrière le mouvement : sa surface penche à l'opposé de la vitesse horizontale.
    const lag = Math.max(
      -PHYSICS.sloshMax,
      Math.min(PHYSICS.sloshMax, -b.vx * PHYSICS.sloshPerSpeed),
    );
    canvas.translate(slosh * SLOSH_SHIFT * radius * 2, 0);
    canvas.rotate(slosh * SLOSH_TILT + lag, 0, top);
    const liquid = Skia.Paint();
    if (b.fill > FULL_LIQUID) {
      liquid.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: -0.2 * radius, y: -0.6 * radius },
          radius * 1.6,
          [color(MATTER.white), color(b.color), color(shade(b.color, 0.25, 1))],
          [0, 0.45, 1],
          TileMode.Clamp,
        ),
      );
    } else {
      liquid.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: 0, y: top },
          { x: 0, y: radius },
          [color(b.color), color(shade(b.color, 0.3, 1))],
          null,
          TileMode.Clamp,
        ),
      );
    }
    const dome = LIQUID_DOME * height;
    canvas.drawRect(
      Skia.XYWHRect(-radius * 1.4, top, radius * 2.8, radius * 2),
      liquid,
    );
    canvas.drawOval(
      Skia.XYWHRect(-radius * 1.4, top - dome, radius * 2.8, dome * 2),
      liquid,
    );
    canvas.restore();
  }

  const inner = Skia.Paint();
  inner.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: -0.18 * radius, y: -0.24 * radius },
      radius * 1.15,
      [
        color(hexAlpha(b.color, 0)),
        color(hexAlpha(b.color, 0)),
        color(hexAlpha(b.color, 0.25)),
      ],
      [0, 0.7, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawCircle(0, 0, radius, inner);

  const rim = Skia.Paint();
  rim.setStyle(PaintStyle.Stroke);
  rim.setStrokeWidth(MATTER.rimWidth);
  rim.setAntiAlias(true);
  rim.setColor(
    color(
      urgent
        ? th.urgent
        : milk
          ? shade(b.color, 0.42, 0.75)
          : hexAlpha(b.color, 0.8),
    ),
  );
  canvas.drawCircle(0, 0, radius - MATTER.rimWidth / 2, rim);

  const highlight = Skia.Paint();
  highlight.setColor(color(MATTER.highlight));
  highlight.setMaskFilter(
    Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1.5, true),
  );
  canvas.save();
  canvas.rotate(-24, -0.3 * radius, -0.56 * radius);
  canvas.drawOval(
    Skia.XYWHRect(-0.56 * radius, -0.72 * radius, 0.52 * radius, 0.32 * radius),
    highlight,
  );
  canvas.restore();

  canvas.restore();
}

function drawBubbleLabel(canvas: SkCanvas, b: Bubble, scene: FieldScene) {
  "worklet";
  const { texts, fonts, theme } = scene;
  const label = texts.labels[baseKey(b.key)] ?? "";
  const dark = b.fill > MATTER.darkInkFill || theme === "milk";
  const ink = Skia.Paint();
  ink.setColor(color(dark ? MATTER.darkInk : THEMES[theme].ink));
  ink.setAntiAlias(true);
  const urgent = isUrgent(b);
  const font = labelFont(fonts, label);
  const size = font.getSize();
  const lineY = urgent ? b.y - 1 : b.y + size * 0.35;
  drawCentered(canvas, label, b.x, lineY, font, ink);
  if (urgent) {
    const when = Skia.Paint();
    when.setColor(
      color(
        b.fill > MATTER.darkInkFill
          ? MATTER.urgentOnFull
          : THEMES[theme].urgent,
      ),
    );
    when.setAntiAlias(true);
    drawCentered(
      canvas,
      whenLabel(texts, b.daysLeft),
      b.x,
      lineY + TYPE.bubbleWhen + 1,
      fonts.when,
      when,
    );
  }
}

function drawPoolLabels(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { field, texts, fonts, theme } = scene;
  const th = THEMES[theme];
  const name = Skia.Paint();
  name.setColor(color(th.ink));
  name.setAntiAlias(true);
  const count = Skia.Paint();
  count.setColor(color(th.sub));
  count.setAntiAlias(true);
  field.pools.forEach((pool) => {
    if (!pool.count) return;
    const title = (
      texts.pools[`${pool.page === 0 ? "fridge" : "store"}.${pool.aisle}`] ?? ""
    ).toUpperCase();
    const top = pool.labelY - LABEL_BOX_TOP;
    drawTracked(
      canvas,
      title,
      pool.labelX,
      top + TYPE.poolName,
      fonts.poolName,
      TYPE.poolTracking,
      name,
    );
    const line =
      pool.page === 0
        ? String(pool.count)
        : pool.left
          ? texts.toTake.replace("{count}", String(pool.left))
          : texts.allTaken;
    drawCentered(
      canvas,
      line,
      pool.labelX,
      top + TYPE.poolName + TYPE.poolCount + 3,
      fonts.poolCount,
      count,
    );
  });
}

function drawGhost(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const g = scene.field.ghost;
  if (!g) return;
  const age = (scene.field.time - g.at) / MOTION.dur.ghost;
  const pulse = scene.calm ? 0.75 : 0.75 + 0.2 * loop(scene.clock, 3500, 0);
  const paint = Skia.Paint();
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(2);
  paint.setAntiAlias(true);
  paint.setColor(color(THEMES[scene.theme].ink));
  paint.setAlphaf(Math.max(0, 1 - age) * 0.85 * pulse);
  paint.setPathEffect(Skia.PathEffect.MakeDash([6, 5], 0));
  canvas.save();
  canvas.rotate(
    scene.calm ? 0 : (scene.clock / MOTION.loops.ghostSpin) * 360,
    g.x,
    g.y,
  );
  canvas.drawCircle(g.x, g.y, GESTURES.ghostSize / 2 - 1, paint);
  canvas.restore();
}

function drawHoldRing(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const b = scene.field.bubbles[scene.holdIndex];
  if (!b || scene.holdProgress <= 0) return;
  const outer = b.r + 9;
  const paint = Skia.Paint();
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(outer * 0.1);
  paint.setAntiAlias(true);
  paint.setColor(color(THEMES[scene.theme].holdInk));
  const ring = outer * 0.69;
  const path = Skia.PathBuilder.Make()
    .addArc(
      Skia.XYWHRect(b.x - ring, b.y - ring, ring * 2, ring * 2),
      -90,
      Math.min(1, scene.holdProgress) * 360,
    )
    .build();
  canvas.drawPath(path, paint);
}

function drawBreath(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const th = THEMES[scene.theme];
  const swell = scene.calm
    ? 0
    : (loop(scene.clock, MOTION.loops.breathe, 0) + 1) / 2;
  const rx = BREATH.rx * (1 + BREATH.swellX * swell);
  const ry = BREATH.ry * (1 + BREATH.swellY * swell);
  const by = scene.height + BREATH.belowBottom;
  const focus = { x: BREATH.x, y: by - ry + ry * 2 * BREATH.focusY };
  const matrix = Skia.Matrix();
  matrix.translate(focus.x, focus.y);
  matrix.scale(1, ry / rx);
  matrix.translate(-focus.x, -focus.y);
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      focus,
      rx * 1.25,
      th.breath.colors.map((c) => color(c)),
      [...th.breath.positions],
      TileMode.Clamp,
      matrix,
    ),
  );
  canvas.drawOval(Skia.XYWHRect(BREATH.x - rx, by - ry, rx * 2, ry * 2), paint);
}

function drawDishOrb(canvas: SkCanvas, pullProgress: number, light: Light) {
  "worklet";
  const under = Skia.Paint();
  under.setColor(color(rgba(mixRgb(light.top, [0, 0, 0] as Rgb, 0.35), 1)));
  canvas.drawRect(
    Skia.XYWHRect(0, -FRAME.height, FRAME.width, FRAME.height * 3),
    under,
  );
  if (pullProgress <= 0) return;
  const radius = ORB.radius * (0.4 + 0.6 * pullProgress);
  const orb = Skia.Paint();
  orb.setAlphaf(pullProgress);
  orb.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: ORB.x - radius * 0.16, y: ORB.y - radius * 0.28 },
      radius * 1.1,
      MATTER.dishOrb.colors.map((c) => color(c)),
      [...MATTER.dishOrb.positions],
      TileMode.Clamp,
    ),
  );
  orb.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 2, true));
  canvas.drawCircle(ORB.x, ORB.y, radius, orb);
}

const BAND_FADE = 0.76;
const BAND_BLUR = 22;
const SEED = { radius: 6.5, glow: 16, labelGap: 16, swell: 0.22 } as const;

function drawBand(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const th = THEMES[scene.theme];
  const rect = Skia.XYWHRect(
    0,
    -scene.top,
    FRAME.width,
    scene.bandHeight + scene.top,
  );
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: rect.y },
      { x: 0, y: rect.y + rect.height },
      [
        color(th.band),
        color(th.band),
        color(th.band.replace(/[\d.]+\)$/, "0)")),
      ],
      [0, BAND_FADE, 1],
      TileMode.Clamp,
    ),
  );
  if (!scene.bandBlur) {
    canvas.drawRect(rect, paint);
    return;
  }
  canvas.save();
  canvas.clipRect(rect, ClipOp.Intersect, false);
  canvas.saveLayer(
    undefined,
    rect,
    Skia.ImageFilter.MakeBlur(BAND_BLUR, BAND_BLUR, TileMode.Clamp, null),
  );
  canvas.drawRect(rect, paint);
  canvas.restore();
  canvas.restore();
}

function drawSeeds(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const sub = Skia.Paint();
  sub.setColor(color(THEMES[scene.theme].sub));
  sub.setAntiAlias(true);
  scene.seeds.forEach((seed, i) => {
    const swell = scene.calm
      ? 0
      : (loop(scene.clock, MOTION.loops.seed, i * 1.3) + 1) / 2;
    const glow = Skia.Paint();
    glow.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: seed.x, y: seed.y },
        SEED.radius + SEED.glow,
        [color(seed.glow), color(seed.glow.replace(/[\d.]+\)$/, "0)"))],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawCircle(seed.x, seed.y, SEED.radius + SEED.glow, glow);
    const dot = Skia.Paint();
    dot.setColor(color(seed.color));
    dot.setAntiAlias(true);
    dot.setAlphaf(0.8 + 0.2 * swell);
    canvas.drawCircle(
      seed.x,
      seed.y,
      SEED.radius * (1 + SEED.swell * swell),
      dot,
    );
    drawCentered(
      canvas,
      seed.label,
      seed.x,
      seed.y + SEED.labelGap + TYPE.seedLabel * 0.7,
      scene.fonts.seed,
      sub,
    );
  });
}

/** Dessine tout le champ (fond, matière, étiquettes, souffle) dans un canvas déjà mis à l'échelle du cadre 390. */
export function drawField(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { field } = scene;
  const pullProgress = Math.min(1, field.pull / GESTURES.pullVisual);
  drawDishOrb(canvas, pullProgress, scene.light);

  canvas.save();
  const sheetScale = 1 - SHEET_SHRINK * pullProgress;
  canvas.translate(FRAME.width / 2, field.pull * SHEET_PULL_RATIO);
  canvas.scale(sheetScale, sheetScale);
  canvas.translate(-FRAME.width / 2, 0);
  const radius = SHEET_RADIUS * pullProgress;
  canvas.clipRRect(
    Skia.RRectXY(
      Skia.XYWHRect(0, -scene.top, FRAME.width, scene.height + scene.top),
      radius,
      radius,
    ),
    ClipOp.Intersect,
    true,
  );
  drawBackground(canvas, scene);

  canvas.save();
  canvas.translate(field.offset, 0);
  const visible: { b: Bubble; i: number; r: number }[] = [];
  field.bubbles.forEach((b, i) => {
    if (b.dead) return;
    const left = -field.offset - PHYSICS.offscreenMargin;
    if (b.x < left || b.x > left + FRAME.width + PHYSICS.offscreenMargin * 2)
      return;
    const grow = b.pop > 0 ? 1 + b.pop * PHYSICS.popGrow : 1;
    visible.push({ b, i, r: b.r * b.scale * takenScale(b) * grow });
  });
  visible.forEach(({ b, r }) => {
    if (isUrgent(b) && b.pop === 0) drawEmber(canvas, b, r, scene);
  });
  visible.forEach(({ b, i, r }) => {
    if (b.pop > 0) {
      const fade = Skia.Paint();
      fade.setAlphaf(Math.max(0, 1 - b.pop));
      canvas.saveLayer(fade);
      drawGlassBubble(canvas, b, i, r, scene);
      canvas.restore();
      return;
    }
    drawGlassBubble(canvas, b, i, r, scene);
  });
  drawGhost(canvas, scene);
  drawHoldRing(canvas, scene);
  drawPoolLabels(canvas, scene);
  visible.forEach(({ b }) => {
    if (b.pop === 0) drawBubbleLabel(canvas, b, scene);
  });
  canvas.restore();

  drawBand(canvas, scene);
  drawSeeds(canvas, scene);
  drawBreath(canvas, scene);
  canvas.restore();
}
