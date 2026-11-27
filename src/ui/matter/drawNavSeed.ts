import {
  type SkCanvas,
  type SkFont,
  Skia,
  TileMode,
} from "@shopify/react-native-skia";
import { Easing } from "react-native-reanimated";
import { MOTION, NAV_SEED, type Rgb, TYPE } from "@/design/tokens";
import type { NavSeed } from "@/engine/physics/navSeed";
import { hexAlpha, rgba } from "./color";

/** Ce qu'il faut pour dessiner le point : la destination (couleur, halo, nom) et l'encre de la légende. */
export type NavSeedLook = {
  color: string;
  glow: string;
  label: string;
  font: SkFont;
  ink: string;
};

const TAU = Math.PI * 2;
const portalEase = Easing.bezierFn(...MOTION.portal);

/** Ouverture du portail sur sa courbe (0..1) : la même pour le disque et les textes qui s'effacent. */
export function portalGrowth(seed: NavSeed): number {
  "worklet";
  return seed.open ? portalEase(seed.portal) : 0;
}

/**
 * Le point de navigation (D-057), le même sur le plat et chez toi : il respire, suit le doigt et grossit, son halo
 * de la couleur de la destination ; sa légende s'efface quand on le tire (capture 09). Canvas dans le cadre 390.
 */
export function drawNavSeed(
  canvas: SkCanvas,
  seed: NavSeed,
  look: NavSeedLook,
  clock: number,
  calm: boolean,
): void {
  "worklet";
  const dist = Math.hypot(seed.dx, seed.dy);
  const grow = 1 + Math.min(NAV_SEED.growMax, dist / NAV_SEED.growPer);
  const breathe = calm
    ? 0
    : (NAV_SEED.pulse * (Math.sin((clock / MOTION.loops.seed) * TAU) + 1)) / 2;
  const x = NAV_SEED.x + seed.dx;
  const y = NAV_SEED.y + seed.dy;
  const r = NAV_SEED.r * grow * (1 + breathe);
  const halo = r + NAV_SEED.glow;
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      { x, y },
      halo,
      [Skia.Color(look.glow), Skia.Color(hexAlpha(look.color, 0))],
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawCircle(x, y, halo, paint);
  paint.setShader(null);
  paint.setColor(Skia.Color(look.color));
  canvas.drawCircle(x, y, r, paint);

  const fade = Math.max(0, 1 - dist / NAV_SEED.labelFade);
  if (fade <= 0) return;
  paint.setColor(Skia.Color(look.ink));
  paint.setAlphaf(fade);
  const width = look.font.measureText(look.label).width;
  canvas.drawText(
    look.label,
    NAV_SEED.x - width / 2,
    NAV_SEED.y + NAV_SEED.labelGap + TYPE.seedLabel * 0.7,
    paint,
    look.font,
  );
}

/**
 * Le portail (handoff/docs/03) : un disque de la couleur de la destination grandit depuis le point en 560 ms et
 * couvre tout, jusqu'à la lumière du bas de l'écran. À dessiner en dernier, par-dessus le bandeau.
 */
export function drawNavPortal(
  canvas: SkCanvas,
  seed: NavSeed,
  color: string,
  below: Rgb,
): void {
  "worklet";
  if (!seed.open) return;
  const { r, to, fade } = NAV_SEED.portal;
  const radius =
    seed.portalFrom + (r * to - seed.portalFrom) * portalGrowth(seed);
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: seed.portalX, y: seed.portalY },
      radius,
      [Skia.Color(color), Skia.Color(rgba(below, 1))],
      [0, fade],
      TileMode.Clamp,
    ),
  );
  canvas.drawCircle(seed.portalX, seed.portalY, radius, paint);
}
