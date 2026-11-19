import { MATTER, type Rgb } from "@/design/tokens";

const WHITE: Rgb = [255, 255, 255];

/** Outils de couleur exécutables en worklet (sans allocation de chaînes intermédiaires inutiles). */

export function parseHex(value: string): Rgb {
  "worklet";
  const n = Number.parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(c: Rgb, alpha: number): string {
  "worklet";
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, alpha))})`;
}

export function hexAlpha(value: string, alpha: number): string {
  "worklet";
  return rgba(parseHex(value), alpha);
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  "worklet";
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/** Éclaircit une couleur (hex ou `rgba()` opaque) vers le blanc : `t` est la part de blanc. */
export function lighter(value: string, t: number): string {
  "worklet";
  const rgb: Rgb = value.startsWith("#")
    ? parseHex(value)
    : (value
        .slice(value.indexOf("(") + 1)
        .split(",")
        .slice(0, 3)
        .map(Number) as unknown as Rgb);
  return rgba(mixRgb(rgb, WHITE, t), 1);
}

/**
 * Couleur hex éclaircie vers le blanc juste assez pour atteindre la clarté `min` (0 à 1, moyenne pondérée des
 * canaux) : une couleur déjà assez claire reste telle quelle.
 */
export function atLeastLight(
  value: string,
  min: number,
  alpha: number,
): string {
  "worklet";
  const rgb = parseHex(value);
  const light = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  const t = light >= min ? 0 : (min - light) / (1 - light);
  return rgba(mixRgb(rgb, WHITE, t), alpha);
}

/** Assombrit une couleur de produit vers la teinte d'ombre de la matière (fonction `shade` des maquettes). */
export function shade(value: string, t: number, alpha: number): string {
  "worklet";
  return rgba(mixRgb(parseHex(value), MATTER.shadeTarget, t), alpha);
}
