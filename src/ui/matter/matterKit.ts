import {
  BlendMode,
  BlurStyle,
  FilterMode,
  MipmapMode,
  PaintStyle,
  type SkColor,
  type SkFont,
  type SkImageFilter,
  Skia,
  type SkMaskFilter,
  type SkPaint,
  type SkPath,
  type SkPathEffect,
  type SkPoint,
  type SkShader,
  TileMode,
} from "@shopify/react-native-skia";
import type { Light } from "@/design/light";
import {
  AGENT_THINK,
  FIELD_GOO,
  MATTER,
  PHYSICS,
  type Rgb,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import { atLeastLight, hexAlpha, lighter, mixRgb, rgba, shade } from "./color";

/**
 * Tout ce que le dessin du champ peut préparer une fois, hors de la boucle d'images : couleurs, dégradés,
 * pinceaux, largeurs de texte. À chaque image, le worklet ne fait plus que placer et tracer.
 *
 * Exception d'architecture : les pinceaux (`paints`) sont partagés et MUTÉS par le worklet de dessin
 * (couleur, dégradé, opacité) juste avant chaque tracé. L'enregistreur Skia copie l'état du pinceau au moment
 * du tracé, la mutation suivante ne réécrit donc pas ce qui est déjà enregistré.
 *
 * Les dégradés de bulles sont en « repère unité » : centre (0, 0), rayon 1. Le dessin met le canvas à
 * l'échelle de la bulle, si bien qu'un seul dégradé sert à toutes les tailles et positions.
 */

/** Ce qui ne dépend que de la couleur d'un produit (et du thème). */
export type BubbleStyle = {
  body: SkColor;
  /** Halo de couleur des ponts du gluant : opaque au centre, transparent à `FIELD_GOO.reach` (repère unité). */
  goo: SkShader;
  rim: SkColor;
  /** Liquide plein (« bulle pleine ») : dégradé radial blanc → produit → ombre. */
  liquidFull: SkShader;
  /** Liquide partiel : dégradé vertical de la surface (y = 0) au fond (y = 1). */
  liquidLevel: SkShader;
  /** Ombre intérieure en bas à droite (inset des maquettes). */
  inner: SkShader;
};

export type LabelLayout = { text: string; font: SkFont; width: number };
export type TrackedTitle = {
  glyphs: number[];
  positions: SkPoint[];
  width: number;
};

export type MatterKit = {
  paints: {
    fill: SkPaint;
    shader: SkPaint;
    stroke: SkPaint;
    text: SkPaint;
    layer: SkPaint;
  };
  colors: {
    ink: SkColor;
    sub: SkColor;
    darkInk: SkColor;
    urgent: SkColor;
    urgentOnFull: SkColor;
    holdInk: SkColor;
    under: SkColor;
  };
  styles: Record<string, BubbleStyle>;
  /** Le thème et la clarté du liquide, pour construire un style manquant (produit inconnu, chemin lent). */
  theme: ThemeName;
  lighten: number;
  shaders: {
    background: SkShader;
    aura: SkShader;
    auraStore: SkShader;
    ambient: SkShader;
    agent: SkShader;
    band: SkShader;
    ember: SkShader;
    highlight: SkShader;
    orb: SkShader;
  };
  /**
   * Gluant entre les bulles, voir `drawGoo` :
   * - `halo` additionne les halos (Plus) ; `colors` rend opaque leur moyenne pondérée ;
   * - `density` change la densité moyenne (halos `white` et `black`) en opacité, appliquée en DstIn ;
   * - `shape` seuille la forme et ne garde que les ponts (DstIn) ; `cut` gomme l'intérieur des bulles ;
   * - `glass` est l'opacité du verre vide ;
   * - `up` agrandit 2 ou 4 fois le gluant tracé en petit (banc de chauffe, `goo=half|quarter`).
   */
  goo: {
    up: Record<2 | 4, SkPaint>;
    halo: SkPaint;
    colors: SkPaint;
    density: SkPaint;
    shape: SkPaint;
    cut: SkPaint;
    white: SkShader;
    black: SkShader;
    glass: number;
  };
  unitCircle: SkPath;
  dash: SkPathEffect;
  orbBlur: SkMaskFilter;
  /** Flou des tourbillons de lumière de l'agent qui réfléchit (D-088). */
  eddyBlur: SkMaskFilter;
  bandBlur: SkImageFilter;
  labels: Record<string, LabelLayout>;
  /** Nom d'une petite bulle de placard chez toi (D-069) : une ou deux lignes. */
  stapleLabels: Record<string, LabelLayout[]>;
  when: LabelLayout[];
  titles: Record<string, TrackedTitle>;
};

/**
 * La part du kit qui sert à la bulle de verre et au gluant (`glass.ts`), la même sur tous les écrans : chez toi et
 * le magasin la complètent (`createMatterKit`), le plat s'en sert seule pour ses gouttes d'ingrédients.
 */
export type GlassKit = Pick<
  MatterKit,
  "paints" | "styles" | "theme" | "lighten" | "goo" | "unitCircle"
> & {
  colors: Pick<MatterKit["colors"], "ink" | "urgent">;
  shaders: Pick<MatterKit["shaders"], "highlight" | "ember">;
};

const UNIT = { x: 0, y: 0 } as const;
const BAND_FADE = 0.76;
const BAND_BLUR = 22;
const ORB_BLUR = 2;
const UNDER_DARKEN = 0.35;
/** Marge (px du cadre) entre le nom d'une petite bulle de placard et son bord. */
const STAPLE_LABEL_PAD = 6;
const BLACK: Rgb = [0, 0, 0];

function transparent(rgbaString: string): string {
  return rgbaString.replace(/[\d.]+\)$/, "0)");
}

/**
 * Style d'une couleur de produit. Exporté pour le chemin lent du worklet (couleur inconnue). `lighten` : part de
 * blanc dans le liquide, opaque (D-100).
 */
export function bubbleStyle(
  color: string,
  theme: ThemeName,
  lighten: number,
): BubbleStyle {
  "worklet";
  const milk = theme === "milk";
  return {
    body: Skia.Color(
      hexAlpha(color, milk ? MATTER.glassBody.milk : MATTER.glassBody.night),
    ),
    goo: Skia.Shader.MakeRadialGradient(
      { x: 0, y: 0 },
      FIELD_GOO.reach,
      FIELD_GOO.falloff.weights.map((w) =>
        Skia.Color(shade(color, FIELD_GOO.shade, w)),
      ),
      [...FIELD_GOO.falloff.positions],
      TileMode.Clamp,
    ),
    rim: Skia.Color(
      milk
        ? shade(color, 0.42, 0.75)
        : atLeastLight(color, MATTER.rimMinLight, 0.8),
    ),
    liquidFull: Skia.Shader.MakeRadialGradient(
      { x: -0.2, y: -0.6 },
      1.6,
      [
        Skia.Color(MATTER.white),
        Skia.Color(lighter(color, lighten)),
        Skia.Color(lighter(shade(color, 0.25, 1), lighten)),
      ],
      [0, 0.45, 1],
      TileMode.Clamp,
    ),
    liquidLevel: Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      [
        Skia.Color(lighter(color, lighten)),
        Skia.Color(lighter(shade(color, 0.3, 1), lighten)),
      ],
      null,
      TileMode.Clamp,
    ),
    inner: Skia.Shader.MakeRadialGradient(
      { x: -0.18, y: -0.24 },
      1.15,
      [
        Skia.Color(hexAlpha(color, 0)),
        Skia.Color(hexAlpha(color, 0)),
        Skia.Color(hexAlpha(color, 0.25)),
      ],
      [0, 0.7, 1],
      TileMode.Clamp,
    ),
  };
}

function layout(text: string, font: SkFont): LabelLayout {
  return { text, font, width: font.getTextWidth(text) };
}

/**
 * Le nom d'une petite bulle de placard : une ligne s'il tient dans la bulle, sinon deux, coupées à l'espace le plus
 * proche du milieu (« Paprika / fumé »). Un seul mot trop long déborde un peu.
 */
function stapleLines(text: string, font: SkFont): LabelLayout[] {
  const fits = 2 * PHYSICS.bubble.staple - STAPLE_LABEL_PAD;
  const spaces = [...text].flatMap((c, i) => (c === " " ? [i] : []));
  if (font.getTextWidth(text) <= fits || !spaces.length)
    return [layout(text, font)];
  const middle = text.length / 2;
  const cut = spaces.reduce((best, i) =>
    Math.abs(i - middle) < Math.abs(best - middle) ? i : best,
  );
  return [layout(text.slice(0, cut), font), layout(text.slice(cut + 1), font)];
}

/** Taille de police d'une étiquette de bulle selon sa longueur (handoff/docs/03 §2). */
function labelFont(fonts: SkFont[], text: string): SkFont {
  if (text.length > 10) return fonts[3]!;
  if (text.length > 9) return fonts[2]!;
  if (text.length > 7) return fonts[1]!;
  return fonts[0]!;
}

/** Titre en capitales avec interlettrage : glyphes et positions calculés une fois, un seul tracé par image. */
function tracked(text: string, font: SkFont, tracking: number): TrackedTitle {
  const glyphs = font.getGlyphIDs(text);
  const widths = font.getGlyphWidths(glyphs);
  const spacing = font.getSize() * tracking;
  const positions: SkPoint[] = [];
  let x = 0;
  widths.forEach((w, i) => {
    positions.push(Skia.Point(x, 0));
    x += w + (i < widths.length - 1 ? spacing : 0);
  });
  return { glyphs, positions, width: x };
}

export type KitInput = {
  theme: ThemeName;
  light: Light;
  palette: readonly string[];
  fonts: { labels: SkFont[]; staple: SkFont; when: SkFont; poolName: SkFont };
  labels: Record<string, string>;
  stapleLabels: Record<string, string>;
  pools: Record<string, string>;
  when: string[];
  /** Hauteurs en px du cadre : au-dessus de l'origine, en dessous, et bandeau. */
  top: number;
  height: number;
  bandHeight: number;
  /** Clarté du liquide (banc) ; `MATTER.liquidLighten` sinon. */
  lighten?: number;
};

function paintOf(style: PaintStyle): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setStyle(style);
  return p;
}

function unitRadial(colors: string[], positions: number[] | null): SkShader {
  return Skia.Shader.MakeRadialGradient(
    UNIT,
    1,
    colors.map((c) => Skia.Color(c)),
    positions,
    TileMode.Clamp,
  );
}

/** Prépare la part verre et gluant du kit (thread JS, une fois par thème ou par palette). */
export function createGlassKit(
  theme: ThemeName,
  palette: readonly string[],
  lighten: number = MATTER.liquidLighten,
): GlassKit {
  const th = THEMES[theme];
  const styles: Record<string, BubbleStyle> = {};
  // La couleur des ponts de l'agent et de sa goutte de retour est préparée aussi (D-099).
  [...palette, th.agent.colors[1]!].forEach((c) => {
    if (!styles[c]) styles[c] = bubbleStyle(c, theme, lighten);
  });

  const gooShape = Skia.Paint();
  gooShape.setBlendMode(BlendMode.DstIn);
  gooShape.setImageFilter(
    Skia.ImageFilter.MakeColorFilter(
      Skia.ColorFilter.MakeMatrix([...FIELD_GOO.alpha]),
      Skia.ImageFilter.MakeBlur(
        FIELD_GOO.blur,
        FIELD_GOO.blur,
        TileMode.Decal,
        null,
      ),
    ),
  );
  // Le gluant tracé à 1/2 ou 1/4 de la résolution, agrandi d'un coup (filtre linéaire) à la fermeture du calque.
  const gooUp = (k: number) => {
    const p = Skia.Paint();
    p.setImageFilter(
      Skia.ImageFilter.MakeMatrixTransform(
        Skia.Matrix().scale(k, k),
        FilterMode.Linear,
        MipmapMode.None,
        null,
      ),
    );
    return p;
  };
  const gooCut = paintOf(PaintStyle.Fill);
  gooCut.setBlendMode(BlendMode.DstOut);
  const gooHalo = paintOf(PaintStyle.Fill);
  gooHalo.setBlendMode(BlendMode.Plus);
  // Couleur dé-prémultipliée = somme des poids × couleurs / somme des poids : on garde la couleur, opaque.
  const gooColors = Skia.Paint();
  gooColors.setColorFilter(
    Skia.ColorFilter.MakeMatrix([
      1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1,
    ]),
  );
  // Densité moyenne (rouge du calque gris) → opacité.
  const gooDensity = Skia.Paint();
  gooDensity.setBlendMode(BlendMode.DstIn);
  gooDensity.setColorFilter(
    Skia.ColorFilter.MakeMatrix([
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0,
    ]),
  );
  const gooWeight = (c: string) =>
    Skia.Shader.MakeRadialGradient(
      UNIT,
      FIELD_GOO.reach,
      FIELD_GOO.falloff.weights.map((w) => Skia.Color(hexAlpha(c, w))),
      [...FIELD_GOO.falloff.positions],
      TileMode.Clamp,
    );

  return {
    paints: {
      fill: paintOf(PaintStyle.Fill),
      shader: paintOf(PaintStyle.Fill),
      stroke: paintOf(PaintStyle.Stroke),
      text: paintOf(PaintStyle.Fill),
      layer: Skia.Paint(),
    },
    colors: { ink: Skia.Color(th.ink), urgent: Skia.Color(th.urgent) },
    styles,
    theme,
    lighten,
    shaders: {
      ember: unitRadial(
        [
          hexAlpha(MATTER.ember, 1),
          hexAlpha(MATTER.ember, 0.5),
          hexAlpha(MATTER.ember, 0),
        ],
        [0, 0.45, 1],
      ),
      highlight: unitRadial(
        [MATTER.highlight, MATTER.highlight, transparent(MATTER.highlight)],
        [0, 0.6, 1],
      ),
    },
    goo: {
      up: { 2: gooUp(2), 4: gooUp(4) },
      halo: gooHalo,
      colors: gooColors,
      density: gooDensity,
      shape: gooShape,
      cut: gooCut,
      white: gooWeight(MATTER.white),
      black: gooWeight(MATTER.black),
      glass: theme === "milk" ? MATTER.glassBody.milk : MATTER.glassBody.night,
    },
    unitCircle: Skia.Path.Circle(0, 0, 1),
  };
}

/** Prépare le kit (thread JS, une fois par changement de thème, de lumière, de langue ou de taille). */
export function createMatterKit(input: KitInput): MatterKit {
  const { theme, light, fonts } = input;
  const th = THEMES[theme];
  const glass = createGlassKit(theme, input.palette, input.lighten);

  const labels: Record<string, LabelLayout> = {};
  Object.entries(input.labels).forEach(([key, text]) => {
    labels[key] = layout(text, labelFont(fonts.labels, text));
  });
  const stapleLabels: Record<string, LabelLayout[]> = {};
  Object.entries(input.stapleLabels).forEach(([key, text]) => {
    stapleLabels[key] = stapleLines(text, fonts.staple);
  });
  const titles: Record<string, TrackedTitle> = {};
  Object.entries(input.pools).forEach(([key, text]) => {
    titles[key] = tracked(
      text.toUpperCase(),
      fonts.poolName,
      TYPE.poolTracking,
    );
  });

  const auraOpacity = 0.55 - light.light * 0.2;
  const bandTop = -input.top;
  const bandBottom = input.bandHeight;

  return {
    ...glass,
    colors: {
      ...glass.colors,
      sub: Skia.Color(th.sub),
      darkInk: Skia.Color(MATTER.darkInk),
      urgentOnFull: Skia.Color(MATTER.urgentOnFull),
      holdInk: Skia.Color(th.holdInk),
      under: Skia.Color(rgba(mixRgb(light.top, BLACK, UNDER_DARKEN), 1)),
    },
    shaders: {
      ...glass.shaders,
      background: Skia.Shader.MakeLinearGradient(
        { x: 0, y: -input.top },
        { x: 0, y: input.height },
        [Skia.Color(rgba(light.top, 1)), Skia.Color(rgba(light.bottom, 1))],
        null,
        TileMode.Clamp,
      ),
      aura: unitRadial(
        [hexAlpha(th.aura, auraOpacity), hexAlpha(th.aura, 0)],
        null,
      ),
      auraStore: unitRadial(
        [hexAlpha(th.auraStore, auraOpacity), hexAlpha(th.auraStore, 0)],
        null,
      ),
      ambient: unitRadial(
        [rgba(light.ambient, 0.7), rgba(light.ambient, 0)],
        null,
      ),
      agent: unitRadial([...th.agent.colors], [...th.agent.positions]),
      band: Skia.Shader.MakeLinearGradient(
        { x: 0, y: bandTop },
        { x: 0, y: bandBottom },
        [
          Skia.Color(th.band),
          Skia.Color(th.band),
          Skia.Color(transparent(th.band)),
        ],
        [0, BAND_FADE, 1],
        TileMode.Clamp,
      ),
      orb: Skia.Shader.MakeRadialGradient(
        { x: -0.16, y: -0.28 },
        1.1,
        MATTER.dishOrb.colors.map((c) => Skia.Color(c)),
        [...MATTER.dishOrb.positions],
        TileMode.Clamp,
      ),
    },
    dash: Skia.PathEffect.MakeDash([6, 5], 0),
    orbBlur: Skia.MaskFilter.MakeBlur(BlurStyle.Normal, ORB_BLUR, true),
    eddyBlur: Skia.MaskFilter.MakeBlur(
      BlurStyle.Normal,
      AGENT_THINK.eddyBlur,
      true,
    ),
    bandBlur: Skia.ImageFilter.MakeBlur(
      BAND_BLUR,
      BAND_BLUR,
      TileMode.Clamp,
      null,
    ),
    labels,
    stapleLabels,
    when: input.when.map((text) => layout(text, fonts.when)),
    titles,
  };
}
