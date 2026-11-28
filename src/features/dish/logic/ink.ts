import type { Recipe } from "@/data/recipes";
import { DISH } from "@/design/tokens";

/** La luminance relative d'une couleur `#rrggbb` ou `rgba(r, g, b, a)` (0 noir, 1 blanc). */
function luminance(color: string): number | null {
  const hex = color.match(/^#([0-9a-fA-F]{6})$/);
  const rgb = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  const channels = hex
    ? [0, 2, 4].map((i) => Number.parseInt(hex[1]!.slice(i, i + 2), 16))
    : rgb
      ? [rgb[1], rgb[2], rgb[3]].map(Number)
      : null;
  if (!channels) return null;
  const [r, g, b] = channels.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Une couleur opaque : sans alpha, ou avec un alpha de 1. */
function isOpaque(color: string): boolean {
  const hex = color.match(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/);
  if (hex) return !hex[1] || hex[1].toLowerCase() === "ff";
  const rgba = color.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)$/);
  return !rgba || Number(rgba[1]) >= 1;
}

/**
 * Le corps du noyau : ses calques sont dessinés le premier par-dessus (`convex/schema.ts`), et un reflet blanc qui s'efface en
 * transparent ne le couvre pas. C'est le premier calque qui finit opaque, sinon le dernier. Le liquide d'un
 * minuteur, la bulle des repas et l'écran de fin en prennent la couleur (Thomas, 2026-11-28 : « pourquoi est-ce que
 * dans le minuteur et même dans le plat là, il est tout blanc ? »).
 */
export function bodyStops(
  colors: Recipe["colors"],
): { color: string; at: number }[] {
  const layers = colors.gradients;
  const body =
    layers.find((layer) => {
      const last = layer.stops[layer.stops.length - 1];
      return !!last && isOpaque(last.color);
    }) ?? layers[layers.length - 1];
  return body?.stops ?? [];
}

/**
 * L'encre du titre dans le noyau (Thomas, 2026-11-26 : « le texte noir ne se voit pas, faut qu'il soit blanc ») :
 * claire sur un noyau coloré, sombre seulement sur un noyau clair (une crème, des pâtes). Elle se lit sur le
 * corps du noyau, ses arrêts au-delà du reflet.
 */
export function titleInk(colors: Recipe["colors"]): string {
  const body = bodyStops(colors)
    .filter((stop) => stop.at >= DISH.titleInk.from)
    .flatMap((stop) => {
      const l = luminance(stop.color);
      return l === null ? [] : [l];
    });
  if (!body.length) return colors.ink;
  const mean = body.reduce((a, b) => a + b, 0) / body.length;
  return mean > DISH.titleInk.lightCore
    ? DISH.titleInk.dark
    : DISH.titleInk.light;
}
