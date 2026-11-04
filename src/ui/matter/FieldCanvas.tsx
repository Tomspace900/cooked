import { Canvas, Picture, Skia, useTypeface } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { StyleSheet } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import type { Light } from "@/design/light";
import { FRAME, type ThemeName, TYPE } from "@/design/tokens";
import type { FieldController } from "@/engine/useField";
import {
  drawField,
  type FieldFonts,
  type FieldTexts,
  type Seed,
} from "./drawField";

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
  seeds: Seed[];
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
  seeds,
}: Props) {
  const semiBold = useTypeface(outfitSemiBold);
  const bold = useTypeface(outfitBold);
  const medium = useTypeface(outfitMedium);

  const fonts = useMemo<FieldFonts | null>(() => {
    if (!semiBold || !bold || !medium) return null;
    return {
      labels: TYPE.bubbleLabel.map((size) => Skia.Font(semiBold, size)),
      when: Skia.Font(bold, TYPE.bubbleWhen),
      poolName: Skia.Font(bold, TYPE.poolName),
      poolCount: Skia.Font(medium, TYPE.poolCount),
      seed: Skia.Font(medium, TYPE.seedLabel),
    };
  }, [semiBold, bold, medium]);

  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale - top;
  const { field, frame, clock, hold } = controller;

  const picture = useDerivedValue(() => {
    frame.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    if (fonts) {
      canvas.scale(scale, scale);
      canvas.translate(0, top);
      drawField(canvas, {
        field: field.value,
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
        seeds,
      });
    }
    return recorder.finishRecordingAsPicture();
  }, [
    fonts,
    texts,
    theme,
    light,
    calm,
    width,
    height,
    originY,
    bandHeight,
    bandBlur,
    seeds,
  ]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
