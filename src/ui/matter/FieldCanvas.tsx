import { Canvas, Picture, Skia, useTypeface } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { StyleSheet } from "react-native";
import { type SharedValue, useDerivedValue } from "react-native-reanimated";
import type { Light } from "@/design/light";
import { FRAME, THEMES, type ThemeName, TYPE } from "@/design/tokens";
import type { FieldController } from "@/engine/useField";
import { drawField, type FieldFonts, type FieldTexts } from "./drawField";
import type { NavSeedLook } from "./drawNavSeed";
import type { GooMode, MatterBench } from "./glass";
import { createMatterKit } from "./matterKit";
import { type AgentMatter, readDrops } from "./useAgentMatter";
import { voiceLevel } from "./voiceLevel";

const outfitSemiBold = require("../../../assets/fonts/Outfit-SemiBold.ttf");
const outfitBold = require("../../../assets/fonts/Outfit-Bold.ttf");
const outfitMedium = require("../../../assets/fonts/Outfit-Medium.ttf");

type Props = {
  controller: FieldController;
  texts: FieldTexts;
  theme: ThemeName;
  light: Light;
  calm: boolean;
  /** Taille de la vue en dp ; le dessin se fait dans le cadre 390 mis à l'échelle. */
  width: number;
  height: number;
  originY: number;
  bandHeight: number;
  bandBlur: boolean;
  /** Le point du plat : couleur, halo et nom de la destination. */
  seed: { color: string; glow: string; label: string };
  /** Couleurs des produits du champ : leurs dégradés sont préparés une fois. */
  palette: readonly string[];
  /** Gluant entre les bulles et sa résolution (pleine hors banc de chauffe). */
  goo: GooMode;
  /** Postes du dessin coupés au banc de chauffe. */
  bench: MatterBench;
  /** Banc de chauffe : compte les images enregistrées, pour les comparer aux images de la boucle. */
  draws?: SharedValue<number>;
  /** Les gouttes de l'agent, dessinées dans son gluant (D-081, D-082). */
  agentMatter: AgentMatter;
};

/** Toile Skia du champ : un seul enregistrement (Picture) par image, rejoué par le GPU. */
export function FieldCanvas({
  controller,
  texts,
  theme,
  light,
  calm,
  width,
  height,
  originY,
  bandHeight,
  bandBlur,
  seed,
  palette,
  goo,
  bench,
  draws,
  agentMatter,
}: Props) {
  const semiBold = useTypeface(outfitSemiBold);
  const bold = useTypeface(outfitBold);
  const medium = useTypeface(outfitMedium);

  const fonts = useMemo<FieldFonts | null>(() => {
    if (!semiBold || !bold || !medium) return null;
    /**
     * Les noms des bulles et les comptes des tas, petits et agrandis par l'échelle de l'écran : sans placement au sous-pixel, les chasses
     * arrondies au pixel ouvrent des trous entre les lettres (« Pas ta »).
     */
    const label = (size: number, typeface = semiBold) => {
      const font = Skia.Font(typeface, size);
      font.setSubpixel(true);
      font.setLinearMetrics(true);
      return font;
    };
    return {
      labels: TYPE.bubbleLabel.map((size) => label(size)),
      staple: label(TYPE.stapleLabel),
      when: label(TYPE.bubbleWhen, bold),
      poolName: Skia.Font(bold, TYPE.poolName),
    };
  }, [semiBold, bold, medium]);

  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale - top;
  const { field, frame, clock, hold } = controller;
  const seedLook = useMemo<NavSeedLook | null>(
    () =>
      medium
        ? {
            ...seed,
            font: Skia.Font(medium, TYPE.seedLabel),
            ink: THEMES[theme].sub,
          }
        : null,
    [medium, seed, theme],
  );

  // Préparé une fois par thème, lumière, langue ou taille : rien de tout ça ne se recrée à chaque image.
  const kit = useMemo(
    () =>
      fonts
        ? createMatterKit({
            theme,
            light,
            palette,
            fonts,
            labels: texts.labels,
            stapleLabels: texts.stapleLabels,
            pools: texts.pools,
            when: texts.when,
            top,
            height: frameHeight,
            bandHeight,
            lighten: bench.lighten,
          })
        : null,
    [
      fonts,
      theme,
      light,
      palette,
      texts,
      top,
      frameHeight,
      bandHeight,
      bench.lighten,
    ],
  );

  const picture = useDerivedValue(() => {
    frame.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    if (fonts && kit) {
      canvas.scale(scale, scale);
      canvas.translate(0, top);
      drawField(canvas, {
        field: field.value,
        kit,
        texts,
        fonts,
        theme,
        light,
        clock: clock.value,
        holdIndex: hold.value.index,
        holdProgress: hold.value.progress,
        calm,
        height: frameHeight,
        top,
        bandHeight,
        bandBlur,
        seed: seedLook,
        goo,
        bench,
        drops: readDrops(agentMatter),
        veil: agentMatter.veil.value,
        vol: voiceLevel.value * agentMatter.listen.value,
      });
    }
    if (draws) draws.value += 1;
    return recorder.finishRecordingAsPicture();
  }, [
    fonts,
    kit,
    texts,
    theme,
    light,
    calm,
    width,
    height,
    originY,
    bandHeight,
    bandBlur,
    seedLook,
    goo,
    bench,
    draws,
  ]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
