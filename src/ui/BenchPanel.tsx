import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { FONTS, GESTURES, THEMES, type ThemeName, TYPE } from "@/design/tokens";
import type { MessageKey, MessageParams } from "@/i18n/translate";
import type {
  ContactMode,
  GooMode,
  MatterBench,
  RimMode,
} from "./matter/glass";

/** Une variante du dessin du champ, basculée en direct par le banc de chauffe (Cooked dev, `bench=1`). */
export type BenchVariant = MatterBench & { goo: GooMode; restEvery: number };

const GOO_ORDER: GooMode[] = ["full", "half", "quarter", "off"];
const GOO_KEY: Record<GooMode, MessageKey> = {
  full: "bench.gooFull",
  half: "bench.gooHalf",
  quarter: "bench.gooQuarter",
  off: "bench.gooOff",
};
const LIGHTEN_STEPS = [0, 0.15, 0.3, 0.45, 0.6];
const RIM_ORDER: RimMode[] = ["on", "fade", "off"];
const CONTACT_KEY: Record<ContactMode, MessageKey> = {
  flat: "bench.contactsFlat",
  cross: "bench.contactsCross",
};
const RIM_KEY: Record<RimMode, MessageKey> = {
  on: "bench.rimOn",
  fade: "bench.rimFade",
  off: "bench.rimOff",
};
const SAMPLE_MS = 1000;
const REFRESH_HZ = 120;

type Props = {
  variant: BenchVariant;
  onChange: (variant: BenchVariant) => void;
  frame: SharedValue<number>;
  draws: SharedValue<number>;
  resting: SharedValue<boolean>;
  blocker: SharedValue<string>;
  energy: SharedValue<number>;
  theme: ThemeName;
  top: number;
  t: (key: MessageKey, params?: MessageParams) => string;
};

/**
 * Exception d'architecture (outil de mesure, jamais affiché hors `bench=1`) : des rangées à toucher, contraires à
 * « zéro bouton », pour comparer à l'œil les variantes du dessin pendant qu'adb mesure la puissance. La première
 * rangée lit chaque seconde les images de la boucle et les dessins de la toile, et déplie ou replie les autres
 * (repliées au départ, pour voir le champ) ; chacune bascule une variante.
 */
export function BenchPanel({
  variant,
  onChange,
  frame,
  draws,
  resting,
  blocker,
  energy,
  theme,
  top,
  t,
}: Props) {
  const th = THEMES[theme];
  const [live, setLive] = useState({
    frames: 0,
    draws: 0,
    rest: false,
    why: "",
    energy: 0,
  });
  const last = useRef({ frame: frame.value, draws: draws.value });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      const f = frame.value;
      const d = draws.value;
      setLive({
        frames: Math.round(((f - last.current.frame) * 1000) / SAMPLE_MS),
        draws: Math.round(((d - last.current.draws) * 1000) / SAMPLE_MS),
        rest: resting.value,
        why: blocker.value,
        energy: energy.value,
      });
      last.current = { frame: f, draws: d };
    }, SAMPLE_MS);
    return () => clearInterval(id);
  }, [frame, draws, resting, blocker, energy]);

  const yesNo = (on: boolean) => t(on ? "bench.on" : "bench.off");
  const rows: { key: string; text: string; next: BenchVariant }[] = [
    {
      key: "goo",
      text: t("bench.goo", { value: t(GOO_KEY[variant.goo]) }),
      next: {
        ...variant,
        goo: GOO_ORDER[
          (GOO_ORDER.indexOf(variant.goo) + 1) % GOO_ORDER.length
        ]!,
      },
    },
    {
      key: "rest",
      text: t("bench.rest", {
        value: Math.round(REFRESH_HZ / variant.restEvery),
      }),
      next: { ...variant, restEvery: variant.restEvery === 1 ? 2 : 1 },
    },
    {
      key: "labels",
      text: t("bench.labels", { value: yesNo(variant.labels) }),
      next: { ...variant, labels: !variant.labels },
    },
    {
      key: "lighten",
      text: t("bench.lighten", { value: Math.round(variant.lighten * 100) }),
      next: {
        ...variant,
        lighten:
          LIGHTEN_STEPS[
            (LIGHTEN_STEPS.indexOf(variant.lighten) + 1) % LIGHTEN_STEPS.length
          ]!,
      },
    },
    {
      key: "rim",
      text: t("bench.rim", { value: t(RIM_KEY[variant.rim]) }),
      next: {
        ...variant,
        rim: RIM_ORDER[
          (RIM_ORDER.indexOf(variant.rim) + 1) % RIM_ORDER.length
        ]!,
      },
    },
    {
      key: "contacts",
      text: t("bench.contacts", { value: t(CONTACT_KEY[variant.contacts]) }),
      next: {
        ...variant,
        contacts: variant.contacts === "flat" ? "cross" : "flat",
      },
    },
  ];
  const textStyle = { color: th.ink, fontSize: TYPE.hint };

  return (
    <View style={[styles.panel, { top, backgroundColor: th.band }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.row}
      >
        <Text style={[styles.text, textStyle, { color: th.sub }]}>
          {t("bench.live", {
            frames: live.frames,
            draws: live.draws,
            rest: t(live.rest ? "bench.resting" : "bench.moving"),
          })}
        </Text>
      </Pressable>
      {(open ? rows : []).map((row) => (
        <Pressable
          key={row.key}
          accessibilityRole="button"
          accessibilityLabel={row.text}
          onPress={() => onChange(row.next)}
          style={styles.row}
        >
          <Text style={[styles.text, textStyle]}>{row.text}</Text>
        </Pressable>
      ))}
      {!open || live.rest ? null : (
        <Text style={[styles.text, textStyle, { color: th.sub }]}>
          {`${live.why} · ${live.energy.toFixed(4)}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    left: 0,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  row: { minHeight: GESTURES.minTouchDp, justifyContent: "center" },
  text: { fontFamily: FONTS.uiSemiBold },
});
