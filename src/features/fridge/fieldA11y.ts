import { AISLES } from "@/design/tokens";
import type { FieldItem } from "@/engine/physics/field";
import type { A11yAction } from "@/engine/useField";
import { type Locale, translate } from "@/i18n/translate";
import { aisleName } from "./fieldMessages";

/**
 * L'équivalent accessible des gestes d'une bulle du champ (D-059) : chaque geste a une action nommée pour
 * TalkBack. Vérifié par test : chaque geste de chaque page a son action, chaque libellé existe en fr et en.
 */
export const FIELD_GESTURES = {
  /** Chez toi (D-028) : vers toi ou sur le côté, c'est fini ; l'endroit ne change pas (D-069). */
  home: { touch: "tap", hold: "hold", toBreath: "toYou", throwAside: "toYou" },
  /** Au magasin (D-029) : déposer sur un autre tas change de rayon. */
  store: {
    touch: "tap",
    hold: "hold",
    toBreath: "toYou",
    throwAside: "finish",
    dropOnHeap: "recat",
  },
} as const;

export type BubbleA11yAction = { name: A11yAction; label: string };

/** Les actions TalkBack d'une bulle, selon sa page : chez toi si on l'a, au magasin sinon. */
export function bubbleA11yActions(
  locale: Locale,
  b: Pick<FieldItem, "state" | "aisle">,
): BubbleA11yAction[] {
  if (b.state === "have")
    return [
      { name: "tap", label: translate(locale, "a11y.action.why") },
      { name: "toYou", label: translate(locale, "a11y.action.finished") },
      { name: "hold", label: translate(locale, "a11y.action.rebuy") },
    ];
  const recat = AISLES.filter((a) => a.id !== b.aisle).map(
    (a): BubbleA11yAction => ({
      name: `recat:${a.id}`,
      label: translate(locale, "a11y.action.recat", {
        aisle: aisleName(locale, a.id).toLowerCase(),
      }),
    }),
  );
  return [
    {
      name: "tap",
      label: translate(
        locale,
        b.state === "buy" ? "a11y.action.take" : "a11y.action.untake",
      ),
    },
    { name: "toYou", label: translate(locale, "a11y.action.bought") },
    { name: "finish", label: translate(locale, "a11y.action.remove") },
    { name: "hold", label: translate(locale, "a11y.action.reason") },
    ...recat,
  ];
}
