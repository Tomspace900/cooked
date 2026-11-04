import {
  DAYLIGHT,
  MILK_THRESHOLD,
  MOMENT_BOUNDS,
  type Rgb,
  type ThemeName,
} from "./tokens";

export type Moment = "night" | "morning" | "midday" | "dusk" | "evening";
export type Light = { top: Rgb; bottom: Rgb; ambient: Rgb; light: number };

const HOURS_PER_DAY = 24;

function smoothstep(t: number): number {
  "worklet";
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  "worklet";
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function wrapHour(hour: number): number {
  "worklet";
  return ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
}

/** Lumière à une heure décimale (19.75 = 19h45), interpolée en smoothstep entre deux images-clés. */
export function lightAt(hour: number): Light {
  "worklet";
  const first = DAYLIGHT[0]!;
  let x = wrapHour(hour);
  if (x < first.hour) x += HOURS_PER_DAY;
  for (let i = 0; i < DAYLIGHT.length; i++) {
    const a = DAYLIGHT[i]!;
    const b = DAYLIGHT[(i + 1) % DAYLIGHT.length]!;
    const bHour = b.hour + (i === DAYLIGHT.length - 1 ? HOURS_PER_DAY : 0);
    if (x >= a.hour && x < bHour) {
      const t = smoothstep((x - a.hour) / (bHour - a.hour));
      return {
        top: mix(a.top, b.top, t),
        bottom: mix(a.bottom, b.bottom, t),
        ambient: mix(a.ambient, b.ambient, t),
        light: a.light + (b.light - a.light) * t,
      };
    }
  }
  return first;
}

export function themeAt(hour: number): ThemeName {
  "worklet";
  return lightAt(hour).light > MILK_THRESHOLD ? "milk" : "night";
}

export function momentAt(hour: number): Moment {
  "worklet";
  const h = wrapHour(hour);
  if (h < MOMENT_BOUNDS.morning || h >= MOMENT_BOUNDS.night) return "night";
  if (h < MOMENT_BOUNDS.midday) return "morning";
  if (h < MOMENT_BOUNDS.dusk) return "midday";
  if (h < MOMENT_BOUNDS.evening) return "dusk";
  return "evening";
}

/** Heure décimale locale d'une date. */
export function decimalHour(date: Date): number {
  return date.getHours() + date.getMinutes() / 60;
}

export function rgbString(c: Rgb): string {
  "worklet";
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
