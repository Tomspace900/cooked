import {
  ClipOp,
  type SkCanvas,
  type SkFont,
  Skia,
  type SkPaint,
} from "@shopify/react-native-skia";
import type { Light } from "@/design/light";
import {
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
import {
  drawEmber,
  drawGlass,
  drawGoo,
  drawRim,
  type GooMember,
  type GooMode,
  loop,
  type MatterBench,
  unitDisc,
} from "./glass";
import type { MatterKit } from "./matterKit";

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

const DEG = 180 / Math.PI;
/** En deçà (px du cadre), deux bulles sont confondues : pas de frontière (direction indéfinie). */
const CONTACT_MIN_DISTANCE = 0.5;
/** Demi-taille du rectangle de découpe d'un contact, en rayons : couvre la bulle déformée. */
const CONTACT_SPAN = 3;
const MORPH_AMPLITUDE = 0.035;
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
/** Ligne de base du nom d'un tas au-dessus de ses bulles : là où finissait le compte, retiré (une app pratique). */
const POOL_NAME_ABOVE = 12;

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
  // Écrasée dans le sens du choc qui l'a fait trembler.
  if (wobble !== 0) {
    const jiggleAngle = b.jiggleAngle * DEG;
    canvas.rotate(jiggleAngle, 0, 0);
    canvas.scale(1 - wobble, 1 + wobble);
    canvas.rotate(-jiggleAngle, 0, 0);
  }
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

/** Frontière plate d'une bulle contre une voisine : la droite à `at` du centre, perpendiculaire à `angle` (degrés). */
type ContactPlane = { angle: number; at: number };

/**
 * Frontières de contact des bulles qui se chevauchent (`contacts=flat`) : l'axe radical de chaque paire, la droite
 * où les deux cercles se coupent. Chaque bulle est rognée de son côté : les deux s'écrasent l'une contre l'autre au
 * lieu de se croiser. Les bulles tenues, aspirées ou qui éclatent n'en ont pas : elles passent par-dessus.
 */
function contactPlanes(
  bubbles: readonly Bubble[],
  indices: readonly number[],
  radiusOf: (b: Bubble) => number,
): Record<number, ContactPlane[]> {
  "worklet";
  const planes: Record<number, ContactPlane[]> = {};
  const pressed = indices.filter((i) => {
    const b = bubbles[i]!;
    return b.pop === 0 && !b.dragged && !b.toYou;
  });
  pressed.forEach((i, k) => {
    const a = bubbles[i]!;
    const ra = radiusOf(a);
    pressed.slice(k + 1).forEach((j) => {
      const b = bubbles[j]!;
      const rb = radiusOf(b);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= ra + rb || d < CONTACT_MIN_DISTANCE) return;
      const at = (d * d + ra * ra - rb * rb) / (2 * d);
      const angle = Math.atan2(dy, dx) * DEG;
      if (!planes[i]) planes[i] = [];
      if (!planes[j]) planes[j] = [];
      planes[i]!.push({ angle, at });
      planes[j]!.push({ angle: angle + 180, at: d - at });
    });
  });
  return planes;
}

/** Rogne le canvas aux frontières de contact d'une bulle (repère du champ, avant `shapeBubble`). */
function clipContacts(
  canvas: SkCanvas,
  b: Bubble,
  radius: number,
  planes: readonly ContactPlane[] | undefined,
) {
  "worklet";
  if (!planes) return;
  const span = radius * CONTACT_SPAN;
  planes.forEach((p) => {
    canvas.translate(b.x, b.y);
    canvas.rotate(p.angle, 0, 0);
    canvas.clipRect(
      Skia.XYWHRect(p.at - span, -span, span, span * 2),
      ClipOp.Intersect,
      true,
    );
    canvas.rotate(-p.angle, 0, 0);
    canvas.translate(-b.x, -b.y);
  });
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
  planes: Record<number, ContactPlane[]>,
) {
  "worklet";
  indices.forEach((i) => {
    const b = scene.field.bubbles[i]!;
    if (!isUrgent(b)) return;
    canvas.save();
    clipContacts(canvas, b, radiusOf(b), planes[i]);
    shapeBubble(canvas, b, i, radiusOf(b), scene);
    drawRim(canvas, b, radiusOf(b), true, scene);
    canvas.restore();
  });
}

/** Une bulle du champ en verre, déformée par `shapeBubble` (`urgentRimLater` : voir `drawGlass`). */
function drawGlassBubble(
  canvas: SkCanvas,
  b: Bubble,
  index: number,
  radius: number,
  scene: FieldScene,
  urgentRimLater = false,
  planes?: readonly ContactPlane[],
) {
  "worklet";
  canvas.save();
  clipContacts(canvas, b, radius, planes);
  shapeBubble(canvas, b, index, radius, scene);
  drawGlass(canvas, b, radius, isUrgent(b), scene, urgentRimLater);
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
    // Des gouttes : l'agent et elles sont pris dans le gluant (maquettes 01 et 02).
    const th = THEMES[scene.theme];
    drawAgentMatter(
      canvas,
      pose,
      scene.drops,
      th.agent.colors,
      th.agent.positions,
      th.agentInk,
      scene.clock,
      scene,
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
    if (isUrgent(b) && b.pop === 0)
      drawEmber(canvas, b.x, b.y, radiusOf(b), b.phase, scene);
  });
  const planes =
    scene.bench.contacts === "flat"
      ? contactPlanes(field.bubbles, visible, radiusOf)
      : {};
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
    drawGlassBubble(
      canvas,
      b,
      i,
      radiusOf(b),
      scene,
      scene.goo !== "off",
      planes[i],
    );
  });
  if (scene.goo !== "off") {
    const gooed = visible.filter((i) => {
      const b = field.bubbles[i]!;
      return b.pop === 0 && !b.toYou;
    });
    const members: GooMember[] = gooed.map((i) => {
      const b = field.bubbles[i]!;
      return {
        x: b.x,
        y: b.y,
        radius: radiusOf(b),
        color: b.color,
        fill: b.fill,
      };
    });
    drawGoo(
      canvas,
      members,
      (k) => {
        const i = gooed[k]!;
        shapeBubble(canvas, field.bubbles[i]!, i, members[k]!.radius, scene);
      },
      scene,
    );
    drawUrgentRims(
      canvas,
      gooed.filter((i) => !field.bubbles[i]!.dragged),
      radiusOf,
      scene,
      planes,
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
