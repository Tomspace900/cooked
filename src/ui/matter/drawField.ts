import {
  ClipOp,
  type SkCanvas,
  type SkFont,
  Skia,
  type SkPaint,
} from "@shopify/react-native-skia";
import type { Light } from "@/design/light";
import {
  FIELD_GOO,
  FRAME,
  GESTURES,
  MATTER,
  MOTION,
  PHYSICS,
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
import {
  type AgentDropsFrame,
  agentOutline,
  drawAgentMatter,
  drawVeil,
  hasDrops,
} from "./agentMatter";
import { AGENT, type AgentPose, agentPose } from "./agentPose";
import { drawNavPortal, drawNavSeed, type NavSeedLook } from "./drawNavSeed";
import { type BubbleStyle, bubbleStyle, type MatterKit } from "./matterKit";

export { AGENT };

/** Textes déjà traduits, lus par le worklet de dessin (ceux qui varient d'une image à l'autre). */
export type FieldTexts = {
  /** Étiquette courte par clé de produit (« Poulet »). */
  labels: Record<string, string>;
  /** Les mêmes, pour les placards (D-069) : dessinés en petit sur leur petite bulle chez toi. */
  stapleLabels: Record<string, string>;
  /** Nom de tas : `home.<place>` (D-069) et `store.<aisle>`. */
  pools: Record<string, string>;
  /** Échéance par nombre de jours restants (0 à 6), au-delà : « dans N j ». */
  when: string[];
  inDays: string;
};

/**
 * Résolution du gluant : demi par défaut (tracé en petit puis agrandi, indiscernable du plein et 1,3 W de moins au
 * repos) ; plein, quart et sans gluant pour le banc de chauffe (Cooked dev, `goo=full|quarter|0`).
 */
export type GooMode = "full" | "half" | "quarter" | "off";

/** Contour des bulles : toujours, effacé à mesure que le liquide monte (par défaut), ou jamais (celui de l'urgence reste). */
export type RimMode = "on" | "fade" | "off";

/**
 * Réglages du dessin que le banc peut changer en direct (hors banc : noms, liquide à `MATTER.liquidAlpha`, contour
 * qui s'efface) : couper les noms pour mesurer leur coût, et essayer l'intensité du liquide (0 à 1) et le contour.
 */
export type MatterBench = { labels: boolean; liquid: number; rim: RimMode };

const GOO_DIVISOR: Record<GooMode, 0 | 1 | 2 | 4> = {
  full: 1,
  half: 2,
  quarter: 4,
  off: 0,
};

export type FieldFonts = {
  labels: SkFont[];
  staple: SkFont;
  when: SkFont;
  poolName: SkFont;
};

export type FieldScene = {
  field: Field;
  kit: MatterKit;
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
  /** Le point du plat en haut à droite (D-057), le même que celui de chez toi sur le plat. */
  seed: NavSeedLook | null;
  /** Gluant entre les bulles et sa résolution. */
  goo: GooMode;
  bench: MatterBench;
  /** Les gouttes de l'agent (retour, confirmation), dessinées dans son gluant. */
  drops: AgentDropsFrame;
  /** Le voile du fond quand l'agent est ouvert (0..1, D-093) : l'agent reste clair par-dessus. */
  veil: number;
  /** Le niveau de la voix pendant l'écoute (0..1) : le bord de l'agent ondule. */
  vol: number;
};

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
const MORPH_AMPLITUDE = 0.035;
const SLOSH_SHIFT = 0.04;
const SLOSH_TILT = 3;
const LIQUID_OVERFLOW = 1.08;
const LIQUID_BOTTOM = 0.06;
const LIQUID_DOME = 0.07;
const LIQUID_WIDTH = 1.4;
const FULL_LIQUID = 0.97;
/** Au-delà de ce niveau, le reflet blanc du liquide plein apparaît en fondu (sinon il surgit d'un coup à 97 %). */
const FULL_FADE_FROM = 0.85;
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
/** Reflet en haut à gauche d'une bulle (repère unité) : centre, demi-axes, inclinaison. */
const HIGHLIGHT = {
  x: -0.3,
  y: -0.56,
  rx: 0.26,
  ry: 0.16,
  angle: -24,
} as const;
/** Ligne de base du nom d'un tas au-dessus de ses bulles : là où finissait le compte, retiré (une app pratique). */
const POOL_NAME_ABOVE = 12;

function loop(clock: number, period: number, phase: number): number {
  "worklet";
  return Math.sin((clock / period) * TAU + phase);
}

function drawCentered(
  canvas: SkCanvas,
  text: string,
  cx: number,
  y: number,
  font: SkFont,
  paint: SkPaint,
) {
  "worklet";
  canvas.drawText(text, cx - font.getTextWidth(text) / 2, y, paint, font);
}

function baseKey(key: string): string {
  "worklet";
  return key.replace(/-re\d+$/, "");
}

function styleOf(kit: MatterKit, color: string): BubbleStyle {
  "worklet";
  return kit.styles[color] ?? bubbleStyle(color, kit.theme);
}

/** Trace le cercle unité avec un dégradé, dans un repère centré en (x, y) et mis à l'échelle (rx, ry). */
function unitDisc(
  canvas: SkCanvas,
  kit: MatterKit,
  shader: MatterKit["shaders"]["aura"],
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
  /** Remplit aussi au-delà du rayon avec la dernière couleur (dégradé « clampé »), dans la zone découpée. */
  fillBeyond = false,
) {
  "worklet";
  const p = kit.paints.shader;
  p.setShader(shader);
  p.setAlphaf(alpha);
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(rx, ry);
  if (fillBeyond) canvas.drawRect(Skia.XYWHRect(-4, -4, 8, 8), p);
  else canvas.drawCircle(0, 0, 1, p);
  canvas.restore();
}

function drawBackground(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { kit, clock, calm, field } = scene;
  const bg = kit.paints.shader;
  bg.setShader(kit.shaders.background);
  bg.setAlphaf(1);
  canvas.drawRect(
    Skia.XYWHRect(0, -scene.top, FRAME.width, scene.height + scene.top),
    bg,
  );

  const progress = Math.max(0, Math.min(1, -field.offset / FRAME.width));
  const drift = calm ? 0 : (loop(clock, MOTION.loops.drift, 0) + 1) / 2;
  const auraRadius = AURA.radius * (1 + AURA.driftScale * drift);
  unitDisc(
    canvas,
    kit,
    progress > 0.5 ? kit.shaders.auraStore : kit.shaders.aura,
    AURA.x + AURA.driftX * drift,
    AURA.y + AURA.driftY * drift,
    auraRadius,
    auraRadius,
    1,
  );
  unitDisc(
    canvas,
    kit,
    kit.shaders.ambient,
    AMBIENT.x,
    scene.height + AMBIENT.belowBottom,
    AMBIENT.rx,
    AMBIENT.ry,
    1,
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
  unitDisc(
    canvas,
    scene.kit,
    scene.kit.shaders.ember,
    b.x,
    b.y,
    reach,
    reach,
    opacity,
  );
}

/**
 * Place le repère unité d'une bulle (centre, souplesse, étirement, morph, rayon) : la bulle y est le cercle
 * de rayon 1. Partagé par le verre et le gluant pour qu'ils se déforment ensemble. À entourer de save/restore.
 */
function shapeBubble(
  canvas: SkCanvas,
  b: Bubble,
  index: number,
  radius: number,
  scene: FieldScene,
) {
  "worklet";
  const { clock, calm } = scene;
  const wobble = PHYSICS.jiggleAmount * b.jiggle * Math.sin(b.jiggleT);
  const morphPeriod = MOTION.loops.morphMin + (index % 4) * 1000;
  const morph = calm ? 0 : MORPH_AMPLITUDE * loop(clock, morphPeriod, b.phase);
  const morphAngle = calm ? 0 : (clock / morphPeriod) * 360 + b.phase * DEG;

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
  if (morph !== 0) {
    canvas.rotate(morphAngle, 0, 0);
    canvas.scale(1 + morph, 1 - morph);
    canvas.rotate(-morphAngle, 0, 0);
  }
  // Repère unité : la bulle est le cercle de rayon 1.
  canvas.scale(radius, radius);
}

/**
 * Gluant entre les bulles, dessiné par-dessus le verre et sous les étiquettes.
 * Chaque bulle pèse sur les ponts voisins par un halo qui décroît avec la distance (additionnés en Plus) :
 * 1. couleur : la couleur dé-prémultipliée des halos est leur moyenne pondérée, rendue opaque ;
 * 2. densité : même moyenne sur la densité de chaque bulle (verre vide → liquide plein), en opacité ;
 * 3. forme : le calque flouté-seuillé des bulles ne garde que les ponts ;
 * 4. l'intérieur des bulles est gommé jusqu'au liseré : les ponts recouvrent les liserés aux jonctions et les
 *    bulles ont l'air de fusionner, alors que leur bord libre reste net.
 */
function drawGoo(
  canvas: SkCanvas,
  indices: readonly number[],
  radiusOf: (b: Bubble) => number,
  scene: FieldScene,
) {
  "worklet";
  const { kit, field } = scene;
  const { goo } = kit;
  if (indices.length < 2) return;
  // Calque limité aux bulles concernées : le flou ne coûte que là où il y a de la matière.
  const pad = FIELD_GOO.blur * 3;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  indices.forEach((i) => {
    const b = field.bubbles[i]!;
    const reach = radiusOf(b) * (1 + PHYSICS.stretchMax) + pad;
    minX = Math.min(minX, b.x - reach);
    minY = Math.min(minY, b.y - reach);
    maxX = Math.max(maxX, b.x + reach);
    maxY = Math.max(maxY, b.y + reach);
  });
  const bounds = Skia.XYWHRect(minX, minY, maxX - minX, maxY - minY);
  const halo = goo.halo;
  const inUnit = (i: number, draw: (b: Bubble) => void) => {
    const b = field.bubbles[i]!;
    canvas.save();
    shapeBubble(canvas, b, i, radiusOf(b), scene);
    draw(b);
    canvas.restore();
  };

  canvas.saveLayer(undefined, bounds);
  // Demi ou quart de résolution : couleur, densité et forme sont tracées en petit, puis agrandies d'un coup ; le
  // calque extérieur et la découpe des bulles restent à pleine résolution, pour que le liseré reste net.
  const divisor = GOO_DIVISOR[scene.goo];
  if (divisor === 2 || divisor === 4) {
    const k = 1 / divisor;
    canvas.saveLayer(
      goo.up[divisor],
      Skia.XYWHRect(minX * k, minY * k, (maxX - minX) * k, (maxY - minY) * k),
    );
    canvas.scale(k, k);
  }
  canvas.saveLayer(goo.colors, bounds);
  halo.setAlphaf(FIELD_GOO.weight);
  indices.forEach((i) => {
    inUnit(i, (b) => {
      halo.setShader(styleOf(kit, b.color).goo);
      canvas.drawCircle(0, 0, FIELD_GOO.reach, halo);
    });
  });
  canvas.restore();

  canvas.saveLayer(goo.density, bounds);
  indices.forEach((i) => {
    inUnit(i, (b) => {
      const density = goo.glass + (1 - goo.glass) * b.fill;
      halo.setShader(goo.white);
      halo.setAlphaf(FIELD_GOO.weight * density);
      canvas.drawCircle(0, 0, FIELD_GOO.reach, halo);
      halo.setShader(goo.black);
      halo.setAlphaf(FIELD_GOO.weight * (1 - density));
      canvas.drawCircle(0, 0, FIELD_GOO.reach, halo);
    });
  });
  canvas.restore();

  canvas.saveLayer(goo.shape, bounds);
  const fill = kit.paints.fill;
  fill.setColor(kit.colors.ink);
  fill.setAlphaf(1);
  indices.forEach((i) => {
    inUnit(i, () => {
      canvas.drawCircle(0, 0, 1, fill);
    });
  });
  canvas.restore();
  if (divisor === 2 || divisor === 4) canvas.restore();

  indices.forEach((i) => {
    inUnit(i, (b) => {
      canvas.drawCircle(0, 0, 1 - MATTER.rimWidth / radiusOf(b), goo.cut);
    });
  });
  canvas.restore();
}

/** Liseré d'une bulle, dans son repère unité ; orange si elle est à finir vite. */
function drawRim(
  canvas: SkCanvas,
  b: Bubble,
  radius: number,
  scene: FieldScene,
  urgent: boolean,
) {
  "worklet";
  const { kit } = scene;
  const { rim: rimMode } = scene.bench;
  const rimAlpha =
    urgent || rimMode === "on" ? 1 : rimMode === "fade" ? 1 - b.fill : 0;
  if (rimAlpha <= 0.01) return;
  const rim = kit.paints.stroke;
  const rimColor = urgent ? kit.colors.urgent : styleOf(kit, b.color).rim;
  rim.setColor(rimColor);
  // La couleur du contour porte déjà sa propre opacité : l'effacement la multiplie.
  rim.setAlphaf(rimColor[3]! * rimAlpha);
  rim.setPathEffect(null);
  rim.setStrokeWidth(MATTER.rimWidth / radius);
  canvas.drawCircle(0, 0, 1 - MATTER.rimWidth / 2 / radius, rim);
}

/**
 * Liseré orange des bulles à finir vite, par-dessus le gluant : sinon les ponts le recouvrent et il ne reste
 * continu qu'aux contacts entre bulles.
 */
function drawUrgentRims(
  canvas: SkCanvas,
  indices: readonly number[],
  radiusOf: (b: Bubble) => number,
  scene: FieldScene,
) {
  "worklet";
  indices.forEach((i) => {
    const b = scene.field.bubbles[i]!;
    if (!isUrgent(b)) return;
    canvas.save();
    shapeBubble(canvas, b, i, radiusOf(b), scene);
    drawRim(canvas, b, radiusOf(b), scene, true);
    canvas.restore();
  });
}

/** `urgentRimLater` : le liseré orange sera tracé par-dessus le gluant (`drawUrgentRims`), pas ici. */
function drawGlassBubble(
  canvas: SkCanvas,
  b: Bubble,
  index: number,
  radius: number,
  scene: FieldScene,
  urgentRimLater = false,
) {
  "worklet";
  const { kit, clock, calm } = scene;
  const style = styleOf(kit, b.color);
  const urgent = isUrgent(b);
  canvas.save();
  shapeBubble(canvas, b, index, radius, scene);

  const fill = kit.paints.fill;
  fill.setColor(style.body);
  canvas.drawCircle(0, 0, 1, fill);

  const intensity = scene.bench.liquid;
  if (b.fill > 0.002 && intensity > 0) {
    canvas.save();
    canvas.clipPath(kit.unitCircle, ClipOp.Intersect, true);
    const level = b.fill * LIQUID_OVERFLOW * 2;
    const top = 1 + LIQUID_BOTTOM * 2 - level;
    const sloshPeriod = urgent ? MOTION.loops.sloshUrgent : MOTION.loops.slosh;
    const slosh = calm ? 0 : loop(clock, sloshPeriod, b.phase);
    // Le liquide traîne derrière le mouvement : sa surface penche à l'opposé de la vitesse horizontale.
    const lag = Math.max(
      -PHYSICS.sloshMax,
      Math.min(PHYSICS.sloshMax, -b.vx * PHYSICS.sloshPerSpeed),
    );
    canvas.translate(slosh * SLOSH_SHIFT * 2, 0);
    canvas.rotate(slosh * SLOSH_TILT + lag, 0, top);
    const full = Math.min(
      1,
      Math.max(0, (b.fill - FULL_FADE_FROM) / (FULL_LIQUID - FULL_FADE_FROM)),
    );
    // Pendant le fondu vers le plein, les deux liquides se superposent : à opacité réduite, ils s'additionneraient
    // (flash plus opaque juste avant le plein). Un calque à l'opacité voulue les fond d'abord à pleine opacité.
    const blend = full > 0 && full < 1 && intensity < 1;
    if (blend) {
      kit.paints.layer.setAlphaf(intensity);
      canvas.saveLayer(kit.paints.layer, Skia.XYWHRect(-1, -1, 2, 2));
    }
    const alpha = blend ? 1 : intensity;
    const liquid = kit.paints.shader;
    liquid.setAlphaf(alpha);
    const dome = LIQUID_DOME * level;
    if (b.fill <= FULL_LIQUID) {
      // Dégradé vertical de la surface au fond : repère où la surface est en y = 0 et le fond en y = 1.
      const depth = Math.max(0.01, 1 - top);
      liquid.setShader(style.liquidLevel);
      canvas.save();
      canvas.translate(0, top);
      canvas.scale(1, depth);
      canvas.drawRect(
        Skia.XYWHRect(-LIQUID_WIDTH, 0, LIQUID_WIDTH * 2, 2 / depth),
        liquid,
      );
      canvas.drawOval(
        Skia.XYWHRect(
          -LIQUID_WIDTH,
          -dome / depth,
          LIQUID_WIDTH * 2,
          (dome * 2) / depth,
        ),
        liquid,
      );
      canvas.restore();
    }
    if (full > 0) {
      // Même forme que le liquide à niveau, avec le dégradé du plein par-dessus.
      liquid.setShader(style.liquidFull);
      liquid.setAlphaf(full * alpha);
      canvas.drawRect(
        Skia.XYWHRect(-LIQUID_WIDTH, top, LIQUID_WIDTH * 2, 2),
        liquid,
      );
      canvas.drawOval(
        Skia.XYWHRect(-LIQUID_WIDTH, top - dome, LIQUID_WIDTH * 2, dome * 2),
        liquid,
      );
      liquid.setAlphaf(1);
    }
    if (blend) canvas.restore();
    canvas.restore();
  }

  const inner = kit.paints.shader;
  inner.setShader(style.inner);
  inner.setAlphaf(1);
  canvas.drawCircle(0, 0, 1, inner);

  if (!(urgent && urgentRimLater)) drawRim(canvas, b, radius, scene, urgent);

  canvas.save();
  canvas.translate(HIGHLIGHT.x, HIGHLIGHT.y);
  canvas.rotate(HIGHLIGHT.angle, 0, 0);
  canvas.scale(HIGHLIGHT.rx, HIGHLIGHT.ry);
  const highlight = kit.paints.shader;
  highlight.setShader(kit.shaders.highlight);
  highlight.setAlphaf(1);
  canvas.drawCircle(0, 0, 1, highlight);
  canvas.restore();

  canvas.restore();
}

function drawBubbleLabel(canvas: SkCanvas, b: Bubble, scene: FieldScene) {
  "worklet";
  const { kit, texts, fonts, theme } = scene;
  const dark = b.fill > MATTER.darkInkFill || theme === "milk";
  const ink = kit.paints.text;
  ink.setColor(dark ? kit.colors.darkInk : kit.colors.ink);
  // Petite bulle de placard chez toi (D-069) : son nom en petit, sur une ou deux lignes.
  const lines =
    b.staple && b.state === "have"
      ? (kit.stapleLabels[b.key] ?? kit.stapleLabels[baseKey(b.key)])
      : undefined;
  if (lines) {
    const size = lines[0]!.font.getSize();
    const firstY = b.y + size * 0.35 - ((lines.length - 1) * size) / 2;
    lines.forEach((line, i) => {
      canvas.drawText(
        line.text,
        b.x - line.width / 2,
        firstY + i * size,
        ink,
        line.font,
      );
    });
    return;
  }
  // Clé directe d'abord : seules les bulles rachetées (« -re12 ») passent par l'expression régulière.
  const layout = kit.labels[b.key] ?? kit.labels[baseKey(b.key)];
  if (!layout) return;
  const urgent = isUrgent(b);
  const lineY = urgent ? b.y - 1 : b.y + layout.font.getSize() * 0.35;
  canvas.drawText(layout.text, b.x - layout.width / 2, lineY, ink, layout.font);
  if (urgent) {
    ink.setColor(
      b.fill > MATTER.darkInkFill ? kit.colors.urgentOnFull : kit.colors.urgent,
    );
    const known = kit.when[Math.max(0, b.daysLeft)];
    const whenY = lineY + TYPE.bubbleWhen + 1;
    if (known)
      canvas.drawText(
        known.text,
        b.x - known.width / 2,
        whenY,
        ink,
        known.font,
      );
    else
      drawCentered(
        canvas,
        texts.inDays.replace("{days}", String(b.daysLeft)),
        b.x,
        whenY,
        fonts.when,
        ink,
      );
  }
}

function drawPoolLabels(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { field, fonts, kit } = scene;
  const paint = kit.paints.text;
  paint.setColor(kit.colors.ink);
  // Le nom seul (plus de compte sous le tas) : posé là où finissait l'ancien compte, au ras des bulles.
  field.pools.forEach((pool) => {
    if (!pool.count) return;
    const title =
      kit.titles[`${pool.page === 0 ? "home" : "store"}.${pool.group}`];
    if (!title) return;
    canvas.drawGlyphs(
      title.glyphs,
      title.positions,
      pool.labelX - title.width / 2,
      pool.labelY - POOL_NAME_ABOVE,
      fonts.poolName,
      paint,
    );
  });
}

function drawGhost(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const g = scene.field.ghost;
  if (!g) return;
  const { kit } = scene;
  const age = (scene.field.time - g.at) / MOTION.dur.ghost;
  const pulse = scene.calm ? 0.75 : 0.75 + 0.2 * loop(scene.clock, 3500, 0);
  const paint = kit.paints.stroke;
  paint.setStrokeWidth(2);
  paint.setColor(kit.colors.ink);
  paint.setAlphaf(Math.max(0, 1 - age) * 0.85 * pulse);
  paint.setPathEffect(kit.dash);
  canvas.save();
  canvas.rotate(
    scene.calm ? 0 : (scene.clock / MOTION.loops.ghostSpin) * 360,
    g.x,
    g.y,
  );
  canvas.drawCircle(g.x, g.y, GESTURES.ghostSize / 2 - 1, paint);
  canvas.restore();
  paint.setPathEffect(null);
}

function drawHoldRing(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const b = scene.field.bubbles[scene.holdIndex];
  if (!b || scene.holdProgress <= 0) return;
  const { kit } = scene;
  const outer = b.r + 9;
  const paint = kit.paints.stroke;
  paint.setPathEffect(null);
  paint.setStrokeWidth(outer * 0.1);
  paint.setColor(kit.colors.holdInk);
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

/** Les tourbillons de lumière de l'agent qui réfléchit (D-088, maquette 03) : blancs, flous, dans l'agent. */
export function drawEddies(
  canvas: SkCanvas,
  kit: MatterKit,
  eddies: AgentPose["eddies"],
) {
  "worklet";
  if (!eddies.length) return;
  const paint = kit.paints.fill;
  paint.setColor(Skia.Color(MATTER.white));
  paint.setMaskFilter(kit.eddyBlur);
  eddies.forEach((eddy) => {
    paint.setAlphaf(eddy.alpha);
    canvas.drawCircle(eddy.x, eddy.y, eddy.r, paint);
  });
  paint.setMaskFilter(null);
  paint.setAlphaf(1);
}

function drawAgent(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const pose = agentPose(
    scene.clock,
    scene.height,
    scene.field.agent.think,
    scene.field.agent.swell,
    scene.calm,
    scene.vol,
  );
  const { rx, ry, by } = pose;
  if (hasDrops(scene.drops)) {
    // Des gouttes : l'agent passe dans un calque gluant avec elles (maquettes 01 et 02).
    const th = THEMES[scene.theme];
    drawAgentMatter(
      canvas,
      pose,
      scene.drops,
      th.agent.colors,
      th.agent.positions,
      th.agentInk,
      scene.clock,
    );
    canvas.save();
    canvas.clipRRect(
      Skia.RRectXY(
        Skia.XYWHRect(AGENT.x - rx, by - ry, rx * 2, ry * 2),
        rx,
        ry,
      ),
      ClipOp.Intersect,
      true,
    );
    drawEddies(canvas, scene.kit, pose.eddies);
    canvas.restore();
    return;
  }
  // L'ovale de l'agent, découpé dans le dégradé centré sur son foyer (en haut de l'ovale, qui tournoie quand il
  // réfléchit).
  canvas.save();
  // Quand on lui parle, son bord ondule avec la voix (maquette 03).
  if (pose.vol > 0) canvas.clipPath(agentOutline(pose), ClipOp.Intersect, true);
  else
    canvas.clipRRect(
      Skia.RRectXY(
        Skia.XYWHRect(AGENT.x - rx, by - ry, rx * 2, ry * 2),
        rx,
        ry,
      ),
      ClipOp.Intersect,
      true,
    );
  const reach = rx * AGENT.reach;
  unitDisc(
    canvas,
    scene.kit,
    scene.kit.shaders.agent,
    pose.fx,
    pose.fy,
    reach,
    reach * (ry / rx),
    1,
    true,
  );
  drawEddies(canvas, scene.kit, pose.eddies);
  canvas.restore();
}

function drawDishOrb(canvas: SkCanvas, pullProgress: number, kit: MatterKit) {
  "worklet";
  const under = kit.paints.fill;
  under.setColor(kit.colors.under);
  under.setAlphaf(1);
  canvas.drawRect(
    Skia.XYWHRect(0, -FRAME.height, FRAME.width, FRAME.height * 3),
    under,
  );
  if (pullProgress <= 0) return;
  const radius = ORB.radius * (0.4 + 0.6 * pullProgress);
  const orb = kit.paints.shader;
  orb.setMaskFilter(kit.orbBlur);
  unitDisc(
    canvas,
    kit,
    kit.shaders.orb,
    ORB.x,
    ORB.y,
    radius,
    radius,
    pullProgress,
  );
  orb.setMaskFilter(null);
}

function drawBand(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { kit } = scene;
  const rect = Skia.XYWHRect(
    0,
    -scene.top,
    FRAME.width,
    scene.bandHeight + scene.top,
  );
  const paint = kit.paints.shader;
  paint.setShader(kit.shaders.band);
  paint.setAlphaf(1);
  if (!scene.bandBlur) {
    canvas.drawRect(rect, paint);
    return;
  }
  canvas.save();
  canvas.clipRect(rect, ClipOp.Intersect, false);
  canvas.saveLayer(undefined, rect, kit.bandBlur);
  canvas.drawRect(rect, paint);
  canvas.restore();
  canvas.restore();
}

/** Dessine tout le champ (fond, matière, étiquettes, agent) dans un canvas déjà mis à l'échelle du cadre 390. */
export function drawField(canvas: SkCanvas, scene: FieldScene) {
  "worklet";
  const { field, kit } = scene;
  const pullProgress = Math.min(1, field.pull / GESTURES.pullVisual);
  drawDishOrb(canvas, pullProgress, kit);

  canvas.save();
  if (pullProgress > 0) {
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
  }
  drawBackground(canvas, scene);

  canvas.save();
  canvas.translate(field.offset, 0);
  const left = -field.offset - PHYSICS.offscreenMargin;
  const right = left + FRAME.width + PHYSICS.offscreenMargin * 2;
  const visible: number[] = [];
  field.bubbles.forEach((b, i) => {
    if (!b.dead && b.x >= left && b.x <= right) visible.push(i);
  });
  const radiusOf = (b: Bubble) => {
    const grow = b.pop > 0 ? 1 + b.pop * PHYSICS.popGrow : 1;
    return b.r * b.scale * takenScale(b) * grow;
  };
  visible.forEach((i) => {
    const b = field.bubbles[i]!;
    if (isUrgent(b) && b.pop === 0) drawEmber(canvas, b, radiusOf(b), scene);
  });
  // La bulle tenue et celle que l'agent aspire passent au-dessus de l'agent : dessinées à la fin.
  const lifted = visible.filter((i) => {
    const b = field.bubbles[i]!;
    return b.dragged || b.toYou;
  });
  visible.forEach((i) => {
    const b = field.bubbles[i]!;
    if (b.dragged || b.toYou) return;
    if (b.pop > 0) {
      kit.paints.layer.setAlphaf(Math.max(0, 1 - b.pop));
      canvas.saveLayer(kit.paints.layer);
      drawGlassBubble(canvas, b, i, radiusOf(b), scene);
      canvas.restore();
      return;
    }
    drawGlassBubble(canvas, b, i, radiusOf(b), scene, scene.goo !== "off");
  });
  if (scene.goo !== "off") {
    const gooed = visible.filter((i) => {
      const b = field.bubbles[i]!;
      return b.pop === 0 && !b.toYou;
    });
    drawGoo(canvas, gooed, radiusOf, scene);
    drawUrgentRims(
      canvas,
      gooed.filter((i) => !field.bubbles[i]!.dragged),
      radiusOf,
      scene,
    );
  }
  drawGhost(canvas, scene);
  drawHoldRing(canvas, scene);
  if (scene.bench.labels) {
    drawPoolLabels(canvas, scene);
    visible.forEach((i) => {
      const b = field.bubbles[i]!;
      if (b.pop === 0 && !b.toYou && !b.dragged)
        drawBubbleLabel(canvas, b, scene);
    });
  }
  canvas.restore();

  drawBand(canvas, scene);
  if (scene.seed)
    drawNavSeed(canvas, field.seed, scene.seed, scene.clock, scene.calm);
  drawVeil(
    canvas,
    THEMES[scene.theme].scrim,
    scene.veil,
    scene.top,
    scene.height,
  );
  drawAgent(canvas, scene);
  if (lifted.length) {
    canvas.save();
    canvas.translate(field.offset, 0);
    lifted.forEach((i) => {
      const b = field.bubbles[i]!;
      drawGlassBubble(canvas, b, i, radiusOf(b), scene);
      if (!b.toYou) drawBubbleLabel(canvas, b, scene);
    });
    canvas.restore();
  }
  canvas.restore();
  // Le portail vers le plat, par-dessus tout (le même que du plat vers chez toi).
  if (scene.seed)
    drawNavPortal(canvas, field.seed, scene.seed.color, scene.light.bottom);
}
