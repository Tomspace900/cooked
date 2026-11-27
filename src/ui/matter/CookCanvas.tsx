import {
  BlurStyle,
  Canvas,
  ClipOp,
  Picture,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import { useEffect, useMemo, useRef } from "react";
import { StyleSheet } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { Light } from "@/design/light";
import {
  AGENT_THINK,
  COOK,
  COOK_URGENT,
  DISH,
  FRAME,
  MATTER,
  MOTION,
  PHYSICS,
  THEMES,
  type ThemeName,
  TIMER_BUBBLES,
} from "@/design/tokens";
import { useMatterClock } from "../useMatterClock";
import { drawAgentMatter, drawVeil } from "./agentMatter";
import { AGENT, agentPose } from "./agentPose";
import { hexAlpha, rgba } from "./color";
import { GLASS_DEFAULT, type GlassScene, loop } from "./glass";
import { createGlassKit } from "./matterKit";
import { type AgentMatter, readDrops } from "./useAgentMatter";
import { voiceLevel } from "./voiceLevel";

const TAU = Math.PI * 2;
const SWELL_SPRING = { damping: 9, stiffness: 140 } as const;
const WAVE_STEPS = 24;
const eddyBlur = Skia.MaskFilter.MakeBlur(
  BlurStyle.Normal,
  AGENT_THINK.eddyBlur,
  true,
);

type Props = {
  theme: ThemeName;
  light: Light;
  /** L'aura du plat (`aura`, `aura2`) et son encre. */
  aura: readonly [string, string];
  ink: string;
  /** Le liquide du minuteur de l'étape à l'écran : sa part restante, orange la dernière minute ; `null` s'il ne tourne pas. */
  liquid: { level: number; urgent: boolean } | null;
  calm: boolean;
  width: number;
  height: number;
  originY: number;
  agentOpen: boolean;
  thinking: boolean;
  agentMatter: AgentMatter;
};

/**
 * La matière de la cuisine (captures 05 et 06) : la lumière de l'heure, l'aura du plat, le liquide du minuteur qui
 * descend avec le temps restant de l'étape à l'écran, et l'agent en bas, avec son voile (D-112). Un seul enregistrement par image ;
 * l'horloge s'arrête hors de l'écran, en arrière-plan et en mouvement réduit (D-040).
 */
export function CookCanvas({
  theme,
  light,
  aura,
  ink,
  liquid,
  calm,
  width,
  height,
  originY,
  agentOpen,
  thinking,
  agentMatter,
}: Props) {
  const clock = useMatterClock(calm);
  const think = useSharedValue(0);
  const react = useSharedValue(0);
  const level = useSharedValue(liquid?.level ?? 0);
  const lastLevel = useRef(liquid?.level ?? 0);
  useEffect(() => {
    const target = thinking ? 1 : 0;
    think.value = calm
      ? target
      : withTiming(target, { duration: MOTION.dur.agent });
  }, [thinking, calm, think]);
  useEffect(() => {
    const target = agentOpen ? PHYSICS.agent.hover : 0;
    react.value = calm ? target : withSpring(target, SWELL_SPRING);
  }, [agentOpen, calm, react]);
  // Le niveau suit le temps restant, une fois par seconde, sans à-coup. Il change d'un coup (minuteur lancé, arrêté,
  // une autre étape à l'écran) : le liquide s'y verse ou se vide en douceur (Thomas, 2026-11-27).
  const target = liquid?.level ?? 0;
  useEffect(() => {
    const jump = Math.abs(target - lastLevel.current) > TIMER_BUBBLES.pourJump;
    lastLevel.current = target;
    level.value = calm
      ? target
      : withTiming(target, {
          duration: jump ? MOTION.dur.cookPour : MOTION.dur.cookLiquid,
          easing: jump ? Easing.bezier(...MOTION.settle) : Easing.linear,
        });
  }, [target, calm, level]);

  const th = THEMES[theme];
  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale;
  const auraAlpha = DISH.auraAlpha[theme];
  const liquidColor = liquid?.urgent
    ? COOK_URGENT
    : hexAlpha(ink, COOK.liquid.alpha);
  const kit = useMemo(() => createGlassKit(theme, []), [theme]);

  const picture = useDerivedValue(() => {
    const t = clock.value;
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    canvas.scale(scale, scale);
    const paint = Skia.Paint();
    paint.setShader(
      Skia.Shader.MakeLinearGradient(
        { x: 0, y: 0 },
        { x: 0, y: frameHeight },
        [Skia.Color(rgba(light.top, 1)), Skia.Color(rgba(light.bottom, 1))],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawRect(Skia.XYWHRect(0, 0, FRAME.width, frameHeight), paint);

    // L'aura du plat, comme sur le plat : deux grandes taches qui dérivent lentement.
    const drift = calm ? 0 : loop(t, MOTION.loops.drift, 0);
    DISH.aura.forEach((spot, i) => {
      const color = aura[i]!;
      const x = spot.x + (i === 0 ? 1 : -1) * 30 * drift;
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x, y: spot.y + top },
          spot.r,
          [
            Skia.Color(hexAlpha(color, auraAlpha)),
            Skia.Color(hexAlpha(color, 0)),
          ],
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(x, spot.y + top, spot.r, paint);
    });

    // Le liquide du minuteur : il monte du bas jusqu'à sa part restante, sa surface ondule.
    if (level.value > 0.001) {
      const surface = frameHeight * (1 - level.value);
      const phase = calm ? 0 : (t / COOK.liquid.spin) * TAU;
      const wave = Skia.PathBuilder.Make();
      wave.moveTo(0, frameHeight);
      Array.from({ length: WAVE_STEPS + 1 }, (_, i) => i).forEach((i) => {
        const x = (FRAME.width * i) / WAVE_STEPS;
        const y =
          surface +
          COOK.liquid.wave *
            Math.sin(phase + (i / WAVE_STEPS) * TAU) *
            Math.min(1, level.value * 4);
        wave.lineTo(x, y);
      });
      wave.lineTo(FRAME.width, frameHeight);
      wave.close();
      const fill = Skia.Paint();
      fill.setAntiAlias(true);
      fill.setColor(Skia.Color(liquidColor));
      canvas.drawPath(wave.build(), fill);
    }

    // L'agent, en bas, avec ses gouttes ; le voile brunit tout le reste quand il est ouvert (D-112).
    canvas.translate(0, top);
    const pose = agentPose(
      t,
      frameHeight - top,
      think.value,
      react.value,
      calm,
      voiceLevel.value * agentMatter.listen.value,
    );
    const glass: GlassScene = {
      kit,
      clock: t,
      calm,
      light,
      goo: GLASS_DEFAULT.goo,
      bench: GLASS_DEFAULT.bench,
    };
    const veil = agentMatter.veil.value;
    if (veil > 0) drawVeil(canvas, th.agentVeil, veil, top, frameHeight - top);
    drawAgentMatter(
      canvas,
      pose,
      readDrops(agentMatter),
      th.agent.colors,
      th.agent.positions,
      th.agentInk,
      t,
      glass,
    );
    if (pose.eddies.length) {
      canvas.save();
      const oval = Skia.XYWHRect(
        AGENT.x - pose.rx,
        pose.by - pose.ry,
        pose.rx * 2,
        pose.ry * 2,
      );
      canvas.clipRRect(
        Skia.RRectXY(oval, pose.rx, pose.ry),
        ClipOp.Intersect,
        true,
      );
      const eddy = Skia.Paint();
      eddy.setColor(Skia.Color(MATTER.white));
      eddy.setMaskFilter(eddyBlur);
      pose.eddies.forEach((e) => {
        eddy.setAlphaf(e.alpha);
        canvas.drawCircle(e.x, e.y, e.r, eddy);
      });
      canvas.restore();
    }
    return recorder.finishRecordingAsPicture();
  }, [theme, light, aura, liquidColor, calm, width, height, originY, kit]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
