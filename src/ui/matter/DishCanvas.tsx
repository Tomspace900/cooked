import {
  BlurStyle,
  Canvas,
  ClipOp,
  PaintStyle,
  Picture,
  type SkCanvas,
  Skia,
  TileMode,
  useTypeface,
} from "@shopify/react-native-skia";
import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import {
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { Light } from "@/design/light";
import {
  AGENT_THINK,
  DISH,
  FRAME,
  MATTER,
  MOTION,
  PHYSICS,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import type { StageBlob } from "@/engine/physics/dishStage";
import type { DishStageController } from "@/engine/useDishStage";
import {
  agentGooBodies,
  drawAgentBody,
  drawAgentMatter,
  drawDropShapes,
  drawDropTops,
  drawVeil,
} from "./agentMatter";
import { AGENT, agentPose } from "./agentPose";
import { hexAlpha, rgba } from "./color";
import { type BlobPose, blobPose } from "./dishPose";
import { drawNavPortal, drawNavSeed, type NavSeedLook } from "./drawNavSeed";
import {
  drawEmber,
  drawGlass,
  drawGoo,
  drawRim,
  GLASS_DEFAULT,
  type GlassLook,
  type GlassScene,
  type GooBody,
  type GooMember,
} from "./glass";
import { createGlassKit } from "./matterKit";
import { type AgentMatter, readDrops } from "./useAgentMatter";
import { voiceLevel } from "./voiceLevel";

const outfitMedium = require("../../../assets/fonts/Outfit-Medium.ttf");

const TAU = Math.PI * 2;
const ghostDash = Skia.PathEffect.MakeDash([...DISH.ghost.dash], 0);
const eddyBlur = Skia.MaskFilter.MakeBlur(
  BlurStyle.Normal,
  AGENT_THINK.eddyBlur,
  true,
);

type Props = {
  controller: DishStageController;
  /** Le point de chez toi : couleur, halo et nom de la destination (D-057). */
  seed: { color: string; glow: string; label: string };
  theme: ThemeName;
  light: Light;
  /** Les deux couleurs d'aura du plat au centre, ou la lumière de l'heure sans plat. */
  aura: readonly [string, string];
  calm: boolean;
  width: number;
  height: number;
  originY: number;
  /** L'agent est ouvert (saisie, question, confirmation) : il se gonfle. */
  agentOpen: boolean;
  /** L'agent réfléchit (D-088) : souffle rapide, lumière qui tournoie, tourbillons. */
  thinking: boolean;
  /** Les gouttes de l'agent, dessinées dans son gluant (D-081, D-082). */
  agentMatter: AgentMatter;
  /** Couleurs des gouttes d'ingrédients : leurs dégradés de verre sont préparés une fois. */
  palette: readonly string[];
};

const SWELL_SPRING = { damping: 9, stiffness: 140 } as const;

function loop(clock: number, period: number): number {
  "worklet";
  return (Math.sin((clock / period) * TAU) + 1) / 2;
}

/** Remplit une goutte de ses dégradés radiaux, le premier au-dessus (comme en CSS). */
function fillBlob(
  canvas: SkCanvas,
  blob: StageBlob,
  x: number,
  y: number,
  r: number,
  paint: ReturnType<typeof Skia.Paint>,
) {
  "worklet";
  const layers = blob.gradients.slice().reverse();
  layers.forEach((layer) => {
    // Rayon « farthest-corner » du CSS, sur la boîte 2r × 2r de la goutte.
    const reach = Math.hypot(
      Math.max(layer.x, 1 - layer.x) * 2 * r,
      Math.max(layer.y, 1 - layer.y) * 2 * r,
    );
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: x - r + 2 * r * layer.x, y: y - r + 2 * r * layer.y },
        Math.max(1, reach),
        layer.stops.map((stop) => Skia.Color(stop.color)),
        layer.stops.map((stop) => stop.at),
        TileMode.Clamp,
      ),
    );
    canvas.drawCircle(x, y, r, paint);
  });
}

/** Pose le repère d'une goutte centré sur elle : respiration et ballottement, puis rayon 1 si `unit`. */
function placeBlob(canvas: SkCanvas, pose: BlobPose, unit: boolean) {
  "worklet";
  canvas.translate(pose.x, pose.y);
  canvas.scale(1 + pose.stretch, 1 - pose.stretch);
  if (pose.slosh > 0) {
    canvas.rotate(pose.heading, 0, 0);
    canvas.scale(1 + pose.slosh, 1 - pose.slosh * 0.7);
    canvas.rotate(-pose.heading, 0, 0);
  }
  if (unit) canvas.scale(pose.r, pose.r);
  else canvas.translate(-pose.x, -pose.y);
}

/** Une goutte tenue, ou qui entre dans le noyau, passe au-dessus des autres. */
function isLifted(blob: StageBlob): boolean {
  "worklet";
  return blob.dragged || blob.entry !== "none";
}

/**
 * Les gouttes de recette (noyau, satellites, humeurs) ; celles d'ingrédients sont en verre (`drawGlassDrops`).
 * `lifted` : les gouttes soulevées seules, dessinées après les autres.
 */
function drawBlobs(
  canvas: SkCanvas,
  blobs: readonly StageBlob[],
  clock: number,
  calm: boolean,
  paint: ReturnType<typeof Skia.Paint>,
  lifted: boolean,
) {
  "worklet";
  blobs.forEach((blob) => {
    if (blob.glass || isLifted(blob) !== lifted) return;
    const pose = blobPose(blob, clock, calm);
    if (pose.r < 0.5) return;
    paint.setAlphaf(blob.alpha);
    canvas.save();
    placeBlob(canvas, pose, false);
    fillBlob(canvas, blob, pose.x, pose.y, pose.r, paint);
    canvas.restore();
  });
}

function glassLook(blob: StageBlob): GlassLook {
  "worklet";
  return {
    color: blob.glass?.color ?? blob.glow,
    fill: blob.glass?.fill ?? 1,
    phase: blob.phase,
    vx: blob.vx,
  };
}

/** Les gouttes d'ingrédients, en verre comme les bulles de chez toi (liseré orange tracé après le gluant). */
function drawGlassDrops(
  canvas: SkCanvas,
  blobs: readonly StageBlob[],
  scene: GlassScene,
) {
  "worklet";
  const { clock, calm, kit } = scene;
  blobs.forEach((blob) => {
    if (!blob.glass) return;
    const pose = blobPose(blob, clock, calm);
    if (pose.r < 0.5) return;
    const faded = blob.alpha < 1;
    if (faded) {
      kit.paints.layer.setAlphaf(blob.alpha);
      canvas.saveLayer(kit.paints.layer);
    }
    canvas.save();
    placeBlob(canvas, pose, true);
    drawGlass(
      canvas,
      glassLook(blob),
      pose.r,
      blob.glass.urgent,
      scene,
      !blob.leaving,
    );
    canvas.restore();
    if (faded) canvas.restore();
  });
}

/**
 * Le gluant du plat, le même que chez toi : il relie les gouttes (de recette pleines de leur couleur, d'ingrédient
 * à leur niveau), l'agent et ses gouttes ; puis le liseré orange des ingrédients à finir vite, par-dessus.
 */
function drawDishGoo(
  canvas: SkCanvas,
  blobs: readonly StageBlob[],
  agent: readonly GooBody[],
  scene: GlassScene,
) {
  "worklet";
  const { clock, calm } = scene;
  // Une humeur qui fond dans le noyau quitte le gluant à mi-chemin.
  const held = blobs.filter((b) => !b.leaving && b.cr >= 0.5 && b.alpha > 0.5);
  const poses = held.map((b) => blobPose(b, clock, calm));
  const members: GooMember[] = held.map((b, k) => {
    const look = glassLook(b);
    return {
      x: poses[k]!.x,
      y: poses[k]!.y,
      radius: poses[k]!.r,
      color: look.color,
      fill: look.fill,
    };
  });
  agent.forEach((body) => {
    members.push({
      x: body.x,
      y: body.y,
      radius: Math.max(body.rx, body.ry),
      color: body.color,
      fill: 1,
    });
  });
  drawGoo(
    canvas,
    members,
    (k) => {
      if (k < held.length) {
        placeBlob(canvas, poses[k]!, true);
        return;
      }
      const body = agent[k - held.length]!;
      canvas.translate(body.x, body.y);
      canvas.scale(body.rx, body.ry);
    },
    scene,
  );
  held.forEach((b, k) => {
    if (!b.glass?.urgent) return;
    canvas.save();
    placeBlob(canvas, poses[k]!, true);
    drawRim(canvas, glassLook(b), poses[k]!.r, true, scene);
    canvas.restore();
  });
}

/**
 * Toile du plat : la lumière de l'heure, l'aura du plat, puis noyau, satellites, gouttes d'ingrédients en verre,
 * humeurs et agent dessinés nets, reliés par le gluant de chez toi (`drawGoo`) ; enfin l'anneau du maintien. Un
 * seul enregistrement (Picture) par image.
 */
export function DishCanvas({
  controller,
  seed,
  theme,
  light,
  aura,
  calm,
  width,
  height,
  originY,
  agentOpen,
  thinking,
  agentMatter,
  palette,
}: Props) {
  const { stage, frame, clock } = controller;
  const think = useSharedValue(0);
  const react = useSharedValue(0);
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
  const th = THEMES[theme];
  const scale = width / FRAME.width;
  const top = originY / scale;
  const frameHeight = height / scale;
  const auraAlpha = DISH.auraAlpha[theme];
  const paletteKey = palette.join(",");
  // biome-ignore lint/correctness/useExhaustiveDependencies: la palette change par son contenu (paletteKey).
  const kit = useMemo(
    () => createGlassKit(theme, palette),
    [theme, paletteKey],
  );
  const medium = useTypeface(outfitMedium);
  const seedLook = useMemo<NavSeedLook | null>(
    () =>
      medium
        ? {
            ...seed,
            font: Skia.Font(medium, TYPE.seedLabel),
            ink: th.sub,
          }
        : null,
    [medium, seed, th.sub],
  );

  const picture = useDerivedValue(() => {
    frame.value;
    const t = clock.value;
    const s = stage.value;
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
    canvas.translate(0, top);
    const glass: GlassScene = {
      kit,
      clock: t,
      calm,
      light,
      goo: GLASS_DEFAULT.goo,
      bench: GLASS_DEFAULT.bench,
    };

    // Aura du plat : deux grandes taches douces qui dérivent lentement.
    const drift = calm ? 0 : loop(t, MOTION.loops.drift);
    DISH.aura.forEach((spot, i) => {
      const color = aura[i]!;
      const x = spot.x + (i === 0 ? 1 : -1) * 30 * drift;
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x, y: spot.y },
          spot.r,
          [
            Skia.Color(hexAlpha(color, auraAlpha)),
            Skia.Color(hexAlpha(color, 0)),
          ],
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(x, spot.y, spot.r, paint);
    });

    // Halo derrière chaque goutte de recette ; braise de chez toi derrière un ingrédient à finir vite.
    s.blobs.forEach((blob) => {
      const pose = blobPose(blob, t, calm);
      if (pose.r < 1) return;
      if (blob.glass) {
        if (blob.glass.urgent)
          drawEmber(canvas, pose.x, pose.y, pose.r, blob.phase, glass);
        return;
      }
      const strength = DISH.glowAlpha * blob.alpha;
      const reach = pose.r * DISH.glow;
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: pose.x, y: pose.y },
          reach,
          [
            Skia.Color(hexAlpha(blob.glow, strength)),
            Skia.Color(hexAlpha(blob.glow, 0)),
          ],
          null,
          TileMode.Clamp,
        ),
      );
      canvas.drawCircle(pose.x, pose.y, reach, paint);
    });

    // Agent, dans le même gluant : les humeurs s'y collent quand elles en approchent. Sa pose est celle du champ
    // (maquette 03) : souffle, et réflexion.
    const agentNow = agentPose(
      t,
      s.height,
      think.value,
      react.value,
      calm,
      voiceLevel.value * agentMatter.listen.value,
    );
    const { rx, ry, by } = agentNow;
    const agent = Skia.Paint();
    agent.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: agentNow.fx, y: agentNow.fy },
        rx * AGENT.reach,
        th.agent.colors.map((c) => Skia.Color(c)),
        [...th.agent.positions],
        TileMode.Clamp,
        Skia.Matrix()
          .translate(agentNow.fx, agentNow.fy)
          .scale(1, ry / rx)
          .translate(-agentNow.fx, -agentNow.fy),
      ),
    );
    const oval = Skia.XYWHRect(AGENT.x - rx, by - ry, rx * 2, ry * 2);

    // Tout est dessiné net, puis un seul gluant, celui de chez toi, relie gouttes, noyau, humeurs et agent.
    const drops = readDrops(agentMatter);
    drawAgentBody(canvas, agentNow, agent);
    drawBlobs(canvas, s.blobs, t, calm, paint, false);
    const dropPaint = Skia.Paint();
    dropPaint.setAntiAlias(true);
    drawDropShapes(canvas, agentNow, drops, th.agent.colors, t, dropPaint);
    drawGlassDrops(canvas, s.blobs, glass);
    drawBlobs(canvas, s.blobs, t, calm, paint, true);
    drawDishGoo(
      canvas,
      s.blobs,
      agentGooBodies(agentNow, drops, th.agent.colors, t),
      glass,
    );
    drawDropTops(canvas, agentNow, drops, th.agentInk, t);
    const eddies = () => {
      if (!agentNow.eddies.length) return;
      canvas.save();
      canvas.clipRRect(Skia.RRectXY(oval, rx, ry), ClipOp.Intersect, true);
      const eddy = Skia.Paint();
      eddy.setColor(Skia.Color(MATTER.white));
      eddy.setMaskFilter(eddyBlur);
      agentNow.eddies.forEach((e) => {
        eddy.setAlphaf(e.alpha);
        canvas.drawCircle(e.x, e.y, e.r, eddy);
      });
      canvas.restore();
    };
    eddies();

    // L'ombre d'une goutte lancée (D-147) : un cercle en pointillés qui tourne et s'efface en 5 s.
    if (s.ghost) {
      const age = (Date.now() - s.ghost.at) / MOTION.dur.ghost;
      if (age < 1) {
        const ghost = Skia.Paint();
        ghost.setAntiAlias(true);
        ghost.setStyle(PaintStyle.Stroke);
        ghost.setStrokeWidth(DISH.ghost.width);
        ghost.setColor(Skia.Color(th.ink));
        ghost.setAlphaf((1 - age) * DISH.ghost.alpha);
        ghost.setPathEffect(ghostDash);
        canvas.save();
        canvas.rotate(
          calm ? 0 : (t / MOTION.loops.ghostSpin) * 360,
          s.ghost.x,
          s.ghost.y,
        );
        canvas.drawCircle(s.ghost.x, s.ghost.y, DISH.dropR, ghost);
        canvas.restore();
      }
    }

    // Anneau du maintien autour du noyau.
    const core = s.blobs.find((b) => b.role === "core" && !b.leaving);
    if (core && s.hold > 0) {
      const ring = core.cr + DISH.ring.gap;
      const stroke = Skia.Paint();
      stroke.setStyle(PaintStyle.Stroke);
      stroke.setStrokeWidth(DISH.ring.width);
      stroke.setColor(Skia.Color(th.holdInk));
      const path = Skia.PathBuilder.Make()
        .addArc(
          Skia.XYWHRect(core.cx - ring, core.cy - ring, ring * 2, ring * 2),
          -90,
          Math.min(1, s.hold) * 360,
        )
        .build();
      canvas.drawPath(path, stroke);
    }
    // Le point de chez toi (D-057).
    if (seedLook) drawNavSeed(canvas, s.seed, seedLook, t, calm);
    // Le voile (D-093), comme chez toi : tout se brunit, le point compris ; l'agent et ses gouttes sont redessinés
    // clairs par-dessus.
    const veil = agentMatter.veil.value;
    if (veil > 0) {
      drawVeil(canvas, th.agentVeil, veil, top, s.height);
      drawAgentMatter(
        canvas,
        agentNow,
        drops,
        th.agent.colors,
        th.agent.positions,
        th.agentInk,
        t,
        glass,
      );
      eddies();
    }
    // Le portail par-dessus tout (le même que chez toi vers le plat ; vers la cuisine, à la couleur du plat).
    drawNavPortal(
      canvas,
      s.seed,
      s.seed.target === "cook" ? aura[0] : seed.color,
      light.bottom,
    );
    return recorder.finishRecordingAsPicture();
  }, [seed, seedLook, theme, light, aura, calm, width, height, originY, kit]);

  return (
    <Canvas opaque style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
    </Canvas>
  );
}
