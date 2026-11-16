import { type Locale, translate } from "@/i18n/translate";

/** Où mène le point de navigation : chez toi depuis le plat, le plat depuis chez toi et le magasin. */
export type NavDestination = "home" | "dish";

/** Les gestes du point (D-057), les mêmes dans les deux sens, et l'action TalkBack qui les remplace. */
export const NAV_SEED_GESTURES = {
  touch: "activate",
  pullToCenter: "activate",
} as const;

export type NavSeedA11y = {
  label: string;
  actions: { name: string; label: string }[];
};

/** Le point pour TalkBack (D-059) : le double toucher ouvre le portail, comme le toucher ou le tirer au doigt. */
export function navSeedA11y(locale: Locale, to: NavDestination): NavSeedA11y {
  const label = translate(
    locale,
    to === "home" ? "a11y.toFridge" : "a11y.back",
  );
  return { label, actions: [{ name: "activate", label }] };
}
