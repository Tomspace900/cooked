import { MATTER, type Rgb } from "@/design/tokens";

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

/** Assombrit une couleur de produit vers la teinte d'ombre de la matière (fonction `shade` des maquettes). */
export function shade(value: string, t: number, alpha: number): string {
  "worklet";
  return rgba(mixRgb(parseHex(value), MATTER.shadeTarget, t), alpha);
}
