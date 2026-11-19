import {
  ClipOp,
  type SkCanvas,
  Skia,
  type SkShader,
} from "@shopify/react-native-skia";
import type { Light } from "@/design/light";
import { FIELD_GOO, MATTER, MOTION, PHYSICS } from "@/design/tokens";
import { type BubbleStyle, bubbleStyle, type GlassKit } from "./matterKit";

/**
 * La bulle de verre et le gluant, partagés par tous les écrans de matière : chez toi, le magasin et les gouttes
 * d'ingrédients du plat. Chaque écran place ses bulles à sa façon (physique du champ, ressorts du plat) puis
 * appelle ces fonctions dans le repère unité de la bulle : centre (0, 0), rayon 1.
 */

/**
 * Résolution du gluant : demi par défaut (tracé en petit puis agrandi, indiscernable du plein et 1,3 W de moins au
 * repos, D-098) ; plein, quart et sans gluant pour le banc de chauffe (Cooked dev, `goo=full|quarter|0`).
 */
export type GooMode = "full" | "half" | "quarter" | "off";

/** Contour des bulles : toujours, effacé à mesure que le liquide monte (par défaut), ou jamais (celui de l'urgence reste). */
export type RimMode = "on" | "fade" | "off";

/**
 * Réglages du dessin que le banc peut changer en direct (hors banc : `GLASS_DEFAULT`) : couper les noms pour
 * mesurer leur coût, et essayer la clarté du liquide (part de blanc, 0 à 1) et le contour.
 */
export type MatterBench = {
  labels: boolean;
  lighten: number;
  rim: RimMode;
  contacts: ContactMode;
};

/**
 * Contact entre deux bulles qui se chevauchent : `flat`, elles s'écrasent l'une contre l'autre sur une frontière
 * droite ; `cross`, leurs disques se croisent et chaque liseré passe dans la voisine.
 */
export type ContactMode = "flat" | "cross";

/** Le réglage de tous les écrans hors banc (D-098, D-100) : gluant en demi, liquide opaque éclairci, contour qui s'efface. */
export const GLASS_DEFAULT: { goo: GooMode; bench: MatterBench } = {
  goo: "half",
  bench: {
    labels: true,
    lighten: MATTER.liquidLighten,
    rim: "fade",
    contacts: "flat",
  },
};

/** Ce qui fait l'aspect d'une bulle de verre : couleur du produit, niveau de liquide, phase de ses boucles, vitesse. */
export type GlassLook = {
  color: string;
  /** Niveau du liquide, de 0 (verre vide) à 1 (plein). */
  fill: number;
  phase: number;
  /** Vitesse horizontale : le liquide penche à l'opposé. */
  vx: number;
};

/** Ce que le dessin du verre lit de l'écran. */
export type GlassScene = {
  kit: GlassKit;
  /** Horloge des boucles décoratives (ms). */
  clock: number;
  /** Mouvement réduit : pas de slosh ni de pulsation. */
  calm: boolean;
  light: Light;
  goo: GooMode;
  bench: MatterBench;
};

/** Une bulle prise dans le gluant : sa place et sa taille (pour borner le calque), sa couleur et son niveau. */
export type GooMember = {
  x: number;
  y: number;
  radius: number;
  color: string;
  fill: number;
};

const TAU = Math.PI * 2;
const SLOSH_SHIFT = 0.04;
const SLOSH_TILT = 3;
const LIQUID_OVERFLOW = 1.08;
const LIQUID_BOTTOM = 0.06;
const LIQUID_DOME = 0.07;
const LIQUID_WIDTH = 1.4;
/**
 * Hauteur du liquide sous sa surface, bien au-delà du fond : la bulle le découpe. À 2 (un diamètre), un liquide
 * plein s'arrêtait à 0,96 du rayon et laissait un méplat de verre vide en bas, encore relevé par le clapotis.
 */
const LIQUID_DEPTH = 4;
const FULL_LIQUID = 0.97;
/** Au-delà de ce niveau, le reflet blanc du liquide plein apparaît en fondu (sinon il surgit d'un coup à 97 %). */
const FULL_FADE_FROM = 0.85;
const EMBER_REACH = 1.9;
/** Reflet en haut à gauche d'une bulle (repère unité) : centre, demi-axes, inclinaison. */
const HIGHLIGHT = {
  x: -0.3,
  y: -0.56,
  rx: 0.26,
  ry: 0.16,
  angle: -24,
} as const;
const GOO_DIVISOR: Record<GooMode, 0 | 1 | 2 | 4> = {
  full: 1,
  half: 2,
  quarter: 4,
  off: 0,
};

export function loop(clock: number, period: number, phase: number): number {
  "worklet";
  return Math.sin((clock / period) * TAU + phase);
}

export function styleOf(kit: GlassKit, color: string): BubbleStyle {
  "worklet";
  return kit.styles[color] ?? bubbleStyle(color, kit.theme, kit.lighten);
}

/** Trace le cercle unité avec un dégradé, dans un repère centré en (x, y) et mis à l'échelle (rx, ry). */
export function unitDisc(
  canvas: SkCanvas,
  kit: GlassKit,
  shader: SkShader,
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

/** La braise orange qui pulse derrière une bulle à finir vite, centrée en (x, y). */
export function drawEmber(
  canvas: SkCanvas,
  x: number,
  y: number,
  radius: number,
  phase: number,
  scene: GlassScene,
) {
  "worklet";
  const pulse = scene.calm
    ? 0.5
    : (loop(scene.clock, MOTION.loops.ember, phase) + 1) / 2;
  const opacity = (0.45 + 0.55 * pulse) * (0.75 - scene.light.light * 0.45);
  const reach = radius * EMBER_REACH * (0.9 + 0.25 * pulse);
  unitDisc(
    canvas,
    scene.kit,
    scene.kit.shaders.ember,
    x,
    y,
    reach,
    reach,
    opacity,
  );
}

/** Liseré d'une bulle, dans son repère unité ; orange si elle est à finir vite. */
export function drawRim(
  canvas: SkCanvas,
  look: GlassLook,
  radius: number,
  urgent: boolean,
  scene: GlassScene,
) {
  "worklet";
  const { kit } = scene;
  const { rim: rimMode } = scene.bench;
  const rimAlpha =
    urgent || rimMode === "on" ? 1 : rimMode === "fade" ? 1 - look.fill : 0;
  if (rimAlpha <= 0.01) return;
  const rim = kit.paints.stroke;
  const rimColor = urgent ? kit.colors.urgent : styleOf(kit, look.color).rim;
  rim.setColor(rimColor);
  // La couleur du contour porte déjà sa propre opacité : l'effacement la multiplie.
  rim.setAlphaf(rimColor[3]! * rimAlpha);
  rim.setPathEffect(null);
  rim.setStrokeWidth(MATTER.rimWidth / radius);
  canvas.drawCircle(0, 0, 1 - MATTER.rimWidth / 2 / radius, rim);
}

/**
 * Une bulle de verre dans son repère unité, déjà placé par l'écran : corps, liquide, ombre intérieure, liseré et
 * reflet. `urgentRimLater` : le liseré orange sera tracé par-dessus le gluant (`drawRim` après `drawGoo`), pas ici.
 */
export function drawGlass(
  canvas: SkCanvas,
  look: GlassLook,
  radius: number,
  urgent: boolean,
  scene: GlassScene,
  urgentRimLater = false,
) {
  "worklet";
  const { kit, clock, calm } = scene;
  const style = styleOf(kit, look.color);

  const fill = kit.paints.fill;
  fill.setColor(style.body);
  canvas.drawCircle(0, 0, 1, fill);

  if (look.fill > 0.002) {
    canvas.save();
    canvas.clipPath(kit.unitCircle, ClipOp.Intersect, true);
    const level = look.fill * LIQUID_OVERFLOW * 2;
    const top = 1 + LIQUID_BOTTOM * 2 - level;
    const sloshPeriod = urgent ? MOTION.loops.sloshUrgent : MOTION.loops.slosh;
    const slosh = calm ? 0 : loop(clock, sloshPeriod, look.phase);
    // Le liquide traîne derrière le mouvement : sa surface penche à l'opposé de la vitesse horizontale.
    const lag = Math.max(
      -PHYSICS.sloshMax,
      Math.min(PHYSICS.sloshMax, -look.vx * PHYSICS.sloshPerSpeed),
    );
    canvas.translate(slosh * SLOSH_SHIFT * 2, 0);
    canvas.rotate(slosh * SLOSH_TILT + lag, 0, top);
    const full = Math.min(
      1,
      Math.max(
        0,
        (look.fill - FULL_FADE_FROM) / (FULL_LIQUID - FULL_FADE_FROM),
      ),
    );
    const liquid = kit.paints.shader;
    liquid.setAlphaf(1);
    const dome = LIQUID_DOME * level;
    if (look.fill <= FULL_LIQUID) {
      // Dégradé vertical de la surface au fond : repère où la surface est en y = 0 et le fond en y = 1.
      const depth = Math.max(0.01, 1 - top);
      liquid.setShader(style.liquidLevel);
      canvas.save();
      canvas.translate(0, top);
      canvas.scale(1, depth);
      canvas.drawRect(
        Skia.XYWHRect(-LIQUID_WIDTH, 0, LIQUID_WIDTH * 2, LIQUID_DEPTH / depth),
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
      liquid.setAlphaf(full);
      canvas.drawRect(
        Skia.XYWHRect(-LIQUID_WIDTH, top, LIQUID_WIDTH * 2, LIQUID_DEPTH),
        liquid,
      );
      canvas.drawOval(
        Skia.XYWHRect(-LIQUID_WIDTH, top - dome, LIQUID_WIDTH * 2, dome * 2),
        liquid,
      );
      liquid.setAlphaf(1);
    }
    canvas.restore();
  }

  const inner = kit.paints.shader;
  inner.setShader(style.inner);
  inner.setAlphaf(1);
  canvas.drawCircle(0, 0, 1, inner);

  if (!(urgent && urgentRimLater)) drawRim(canvas, look, radius, urgent, scene);

  canvas.save();
  canvas.translate(HIGHLIGHT.x, HIGHLIGHT.y);
  canvas.rotate(HIGHLIGHT.angle, 0, 0);
  canvas.scale(HIGHLIGHT.rx, HIGHLIGHT.ry);
  const highlight = kit.paints.shader;
  highlight.setShader(kit.shaders.highlight);
  highlight.setAlphaf(1);
  canvas.drawCircle(0, 0, 1, highlight);
  canvas.restore();
}

/**
 * Gluant entre les bulles, dessiné par-dessus le verre et sous les étiquettes. `place(k)` pose le repère unité du
 * membre `k` (l'écran le déforme comme son verre) ; le gluant l'entoure de save/restore.
 * Chaque bulle pèse sur les ponts voisins par un halo qui décroît avec la distance (additionnés en Plus) :
 * 1. couleur : la couleur dé-prémultipliée des halos est leur moyenne pondérée, rendue opaque ;
 * 2. densité : même moyenne sur la densité de chaque bulle (verre vide → liquide plein), en opacité ;
 * 3. forme : le calque flouté-seuillé des bulles ne garde que les ponts ;
 * 4. l'intérieur des bulles est gommé jusqu'au liseré : les ponts recouvrent les liserés aux jonctions et les
 *    bulles ont l'air de fusionner, alors que leur bord libre reste net.
 */
export function drawGoo(
  canvas: SkCanvas,
  members: readonly GooMember[],
  place: (k: number) => void,
  scene: GlassScene,
) {
  "worklet";
  const { kit } = scene;
  const { goo } = kit;
  if (members.length < 2 || scene.goo === "off") return;
  // Calque limité aux bulles concernées : le flou ne coûte que là où il y a de la matière.
  const pad = FIELD_GOO.blur * 3;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  members.forEach((m) => {
    const reach = m.radius * (1 + PHYSICS.stretchMax) + pad;
    minX = Math.min(minX, m.x - reach);
    minY = Math.min(minY, m.y - reach);
    maxX = Math.max(maxX, m.x + reach);
    maxY = Math.max(maxY, m.y + reach);
  });
  const bounds = Skia.XYWHRect(minX, minY, maxX - minX, maxY - minY);
  const halo = goo.halo;
  const inUnit = (k: number, draw: (m: GooMember) => void) => {
    canvas.save();
    place(k);
    draw(members[k]!);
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
  members.forEach((_, k) => {
    inUnit(k, (m) => {
      halo.setShader(styleOf(kit, m.color).goo);
      canvas.drawCircle(0, 0, FIELD_GOO.reach, halo);
    });
  });
  canvas.restore();

  canvas.saveLayer(goo.density, bounds);
  members.forEach((_, k) => {
    inUnit(k, (m) => {
      const density = goo.glass + (1 - goo.glass) * m.fill;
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
  members.forEach((_, k) => {
    inUnit(k, () => {
      canvas.drawCircle(0, 0, 1, fill);
    });
  });
  canvas.restore();
  if (divisor === 2 || divisor === 4) canvas.restore();

  members.forEach((_, k) => {
    inUnit(k, (m) => {
      canvas.drawCircle(0, 0, 1 - MATTER.rimWidth / m.radius, goo.cut);
    });
  });
  canvas.restore();
}

/** Un corps opaque pris dans le gluant (l'agent, ses gouttes) : un ovale du cadre, centre et demi-axes. */
export type GooBody = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
};

/** Le gluant entre des corps opaques, dessinés nets juste avant : des ovales pleins (densité 1). */
export function drawBodiesGoo(
  canvas: SkCanvas,
  bodies: readonly GooBody[],
  scene: GlassScene,
) {
  "worklet";
  drawGoo(
    canvas,
    bodies.map((b) => ({
      x: b.x,
      y: b.y,
      radius: Math.max(b.rx, b.ry),
      color: b.color,
      fill: 1,
    })),
    (k) => {
      const b = bodies[k]!;
      canvas.translate(b.x, b.y);
      canvas.scale(b.rx, b.ry);
    },
    scene,
  );
}
