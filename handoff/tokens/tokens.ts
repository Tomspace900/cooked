/**
 * Copilote culinaire — tokens de design et constantes d'interaction.
 * Source de vérité extraite des maquettes (maquettes/*.dc.html). À copier tel quel dans src/design/tokens.ts.
 * Cible : React Native (Expo). Les valeurs dynamiques (fond selon l'heure) se calculent avec palAt() dans le _layout
 * et sont passées aux dégradés Skia. tokens.css reprend les mêmes valeurs pour les maquettes web.
 */

export type Rgb = readonly [number, number, number];
export type ThemeName = 'nuit' | 'lait';
export type Moment = 'nuit' | 'matin' | 'midi' | 'finjour' | 'soir';

const hex = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Images-clés de la lumière de la journée. `light` = 1 → thème lait (clair), 0 → thème nuit. */
export const DAYLIGHT: ReadonlyArray<{ hour: number; top: Rgb; bottom: Rgb; ambient: Rgb; light: number }> = [
  { hour: 6.5, top: hex('#070A12'), bottom: hex('#101830'), ambient: hex('#6F8DF0'), light: 0 },
  { hour: 8, top: hex('#E9E4EA'), bottom: hex('#F2D9C6'), ambient: hex('#E58E62'), light: 1 },
  { hour: 11, top: hex('#F5F0E7'), bottom: hex('#EBDCC3'), ambient: hex('#E39A2E'), light: 1 },
  { hour: 17, top: hex('#F3ECE0'), bottom: hex('#E8D2B4'), ambient: hex('#E0893A'), light: 1 },
  { hour: 18.6, top: hex('#1C1311'), bottom: hex('#2E1B12'), ambient: hex('#FF8A3D'), light: 0 },
  { hour: 21.5, top: hex('#120D0F'), bottom: hex('#231510'), ambient: hex('#FF7A3A'), light: 0 },
  { hour: 23, top: hex('#070A12'), bottom: hex('#0E1424'), ambient: hex('#6F8DF0'), light: 0 }
];

const smoothstep = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as Rgb;
export const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`;

/** Lumière à une heure décimale (19.75 = 19h45), interpolée en smoothstep entre deux images-clés. */
export function palAt(hour: number): { top: Rgb; bottom: Rgb; ambient: Rgb; light: number } {
  let x = ((hour % 24) + 24) % 24;
  if (x < DAYLIGHT[0].hour) x += 24;
  for (let i = 0; i < DAYLIGHT.length; i++) {
    const a = DAYLIGHT[i];
    const b = DAYLIGHT[(i + 1) % DAYLIGHT.length];
    const bh = b.hour + (i === DAYLIGHT.length - 1 ? 24 : 0);
    if (x >= a.hour && x < bh) {
      const t = smoothstep((x - a.hour) / (bh - a.hour));
      return { top: mix(a.top, b.top, t), bottom: mix(a.bottom, b.bottom, t), ambient: mix(a.ambient, b.ambient, t), light: a.light + (b.light - a.light) * t };
    }
  }
  return DAYLIGHT[0];
}
export const themeAt = (hour: number): ThemeName => (palAt(hour).light > 0.5 ? 'lait' : 'nuit');

export function momentAt(hour: number): Moment {
  const h = ((hour % 24) + 24) % 24;
  if (h < 6.5 || h >= 23) return 'nuit';
  if (h < 10) return 'matin';
  if (h < 17) return 'midi';
  if (h < 18.6) return 'finjour';
  return 'soir';
}

/** Couleurs par thème (miroir de tokens.css, pour les calculs en JS : gradients, ombres). */
export const THEMES = {
  nuit: {
    ink: '#F3EDF6', sub: '#C2BBD6', textShadow: '0 1px 14px rgba(4,5,15,0.85)', band: 'rgba(14,11,22,0.84)',
    breath: 'radial-gradient(ellipse at 50% 26%, #E4FCFF 0%, #86E6FF 24%, #5B6CFF 56%, #3A1F8F 88%)', breathInk: '#0A0D2E',
    accent: '#FFB27A', urgent: '#FFB27A', ripple: 'rgba(160,230,255,0.6)', scrim: 'rgba(5,6,14,0.6)'
  },
  lait: {
    ink: '#2E1F16', sub: '#62503F', textShadow: '0 1px 12px rgba(243,236,226,0.95)', band: 'rgba(247,241,233,0.88)',
    breath: 'radial-gradient(ellipse at 50% 26%, #FFFFFF 0%, #FFE9DA 30%, #F7BA9E 66%, #E28A74 94%)', breathInk: '#3A2014',
    accent: '#A0441E', urgent: '#B4471A', ripple: 'rgba(214,120,92,0.5)', scrim: 'rgba(243,236,226,0.7)'
  }
} as const;

/** Une couleur par destination : c'est la couleur du point de navigation ET du portail. */
export const DESTINATIONS = {
  plat: { color: '#FFB547', glow: 'rgba(255,181,71,0.6)' },
  frigo: { nuit: { color: '#7FE6CF', glow: 'rgba(127,230,207,0.55)' }, lait: { color: '#2E9C86', glow: 'rgba(46,156,134,0.4)' } },
  memoire: { nuit: { color: '#C4F6FF', glow: 'rgba(127,227,255,0.65)' }, lait: { color: '#F29A76', glow: 'rgba(242,154,118,0.6)' } }
} as const;

/** Rayons : ordre = parcours en magasin. `fridgeName` null = n'existe pas au frigo (non alimentaire). */
export const AISLES = [
  { id: 'legumes', name: 'Fruits & légumes', fridgeName: 'Fruits & légumes', color: '#8CCB5E' },
  { id: 'cremerie', name: 'Crèmerie', fridgeName: 'Crèmerie', color: '#EFDDB8' },
  { id: 'viande', name: 'Boucherie', fridgeName: 'Boucherie', color: '#EE9A86' },
  { id: 'epicerie', name: 'Épicerie & boissons', fridgeName: 'Placard', color: '#E3C07A' },
  { id: 'maison', name: 'Maison & hygiène', fridgeName: null, color: '#9EC5F0' }
] as const;
export type AisleId = (typeof AISLES)[number]['id'];

export const FONTS = {
  voice: "'Fraunces', Georgia, serif", // narration, bandeau, titres de plats — variation SOFT 100, opsz auto
  ui: "'Outfit', system-ui, sans-serif" // étiquettes, chiffres, consignes
} as const;

/** Courbes et durées (ms). */
export const MOTION = {
  elastic: 'cubic-bezier(.2,1.35,.3,1)', // dépassement doux : gouttes, souffle
  settle: 'cubic-bezier(.2,1,.3,1)', // apparition de texte
  portal: 'cubic-bezier(.5,0,.2,1)',
  ripple: 'cubic-bezier(.15,.7,.3,1)',
  dur: { text: 420, ripple: 1100, portal: 560, navigateAfter: 480, breath: 950, toast: 4800, ghost: 5200 },
  loops: { morphMin: 7000, morphMax: 11000, breathe: 5500, ember: 2400, slosh: 2600, drift: 19000 }
} as const;

/** Champ de bulles (frigo / magasin) — intégrateur d'Euler à 60 Hz, unités en px du cadre 390×844. */
export const PHYSICS = {
  homing: 0.006, homingFar: 0.012, farDistance: 150, damping: 0.88,
  collideSameAisle: { gap: 3, k: 0.04 }, collideOtherAisle: { gap: 22, k: 0.03 },
  phyllotaxisAngle: 2.39996, ringStep: 19, // position k : angle k·φ, rayon 19·√k
  growLerp: 0.08, radiusLerp: 0.1, fillLerp: 0.09, labelLerp: 0.08, pagerSpring: 0.17,
  bubble: { freshMin: 24, freshPerQty: 6, glass: 28 } // rayon : frais = 24 + 6·quantité, verre/réserve = 28
} as const;

/** Seuils des gestes (px dans le cadre 390, ms). Voir docs/04-grammaire-des-gestes.md. */
export const GESTURES = {
  tapMaxMove: 8, tapMaxMs: 400, dragStart: 8,
  holdBubble: 560, holdRingDelay: 120, holdCore: 520, holdTimerStop: 800, holdBreathToSpeak: 380,
  flickSpeed: 0.55, // px/ms, jamais vers le bas (réservé au retour)
  pagerDistance: 70, pagerSpeed: 0.5, pullBackDistance: 120, pullBackSpeed: 0.6,
  coreDismissX: 105, coreOpenY: 120, satelliteSnap: 140, moodSnap: 150,
  cookStepX: 60, cookPlusMinuteY: -70, cookExitY: 110,
  navSeedOpen: 90, recatRadiusMin: 60
} as const;

/** Retours haptiques (expo-haptics sur Android). Durées en ms, indicatives : mapper vers Haptics.impactAsync / notificationAsync. */
export const HAPTICS = {
  tick: 6, tap: 8, take: 10, confirm: [6, 30, 6], mutate: [6, 40, 12], stop: [30, 40, 30], timerDone: [80, 60, 80]
} as const;
