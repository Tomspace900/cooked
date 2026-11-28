import { StyleSheet, Text, View } from "react-native";
import { COOK, FONTS } from "@/design/tokens";
import { hexAlpha } from "./matter/color";

type Bar = {
  step: number;
  x: number;
  width: number;
  tense: "current" | "past" | "future";
  progress: number;
};

type Props = {
  lanes: { key: string; label: string; bars: Bar[] }[];
  now: number;
  start: string;
  ready: string;
  readyLabel: string;
  ink: string;
  /** La couleur du plat : la barre de l'étape à l'écran la prend, et se remplit (D-154). */
  color: string;
  scale: number;
};

/**
 * La partition (capture 05) : une ligne par poste, une barre par étape qui se remplit, celle de l'étape à l'écran à
 * la couleur du plat (D-154), la tête de lecture à
 * maintenant, l'heure de départ et « prêt vers ». Recalculée une fois par seconde : pas d'animation à chaque image.
 */
export function CookScore({
  lanes,
  now,
  start,
  ready,
  readyLabel,
  ink,
  color,
  scale: k,
}: Props) {
  const s = COOK.score;
  const text = { color: ink, fontSize: s.label * k };
  return (
    <View
      style={{ marginTop: s.top * k, gap: s.gap * k, width: "100%" }}
      importantForAccessibility="no-hide-descendants"
    >
      {lanes.map((lane) => (
        <View key={lane.key} style={[styles.lane, { gap: s.labelGap * k }]}>
          <Text
            numberOfLines={1}
            style={[styles.label, text, { width: s.labelWidth * k }]}
          >
            {lane.label}
          </Text>
          <View style={[styles.track, { height: s.row * k }]}>
            {lane.bars.map((bar) => (
              <View
                key={bar.step}
                style={[
                  styles.bar,
                  {
                    left: `${bar.x * 100}%`,
                    width: `${bar.width * 100}%`,
                    top: (s.row - s.bar) * 0.5 * k,
                    height: s.bar * k,
                    borderRadius: s.bar * k,
                    backgroundColor:
                      bar.tense === "current"
                        ? hexAlpha(color, s.currentAlpha)
                        : hexAlpha(ink, s.alpha[bar.tense]),
                  },
                ]}
              >
                <View
                  style={{
                    width: `${bar.progress * 100}%`,
                    height: "100%",
                    backgroundColor:
                      bar.tense === "current"
                        ? color
                        : hexAlpha(ink, s.fillAlpha),
                  }}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
      <View
        style={[
          styles.head,
          {
            left: (s.labelWidth + s.labelGap) * k,
            right: 0,
            bottom: s.footer * k,
          },
        ]}
        pointerEvents="none"
      >
        <View
          style={{
            position: "absolute",
            left: `${now * 100}%`,
            top: -s.headOver * k,
            bottom: 0,
            width: s.head * k,
            borderRadius: s.head * k,
            backgroundColor: ink,
          }}
        />
      </View>
      <View
        style={[
          styles.footer,
          { paddingLeft: (s.labelWidth + s.labelGap) * k },
        ]}
      >
        <Text style={[styles.label, text]}>{start}</Text>
        <Text style={[styles.label, text]}>{`${readyLabel} ${ready}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lane: { flexDirection: "row", alignItems: "center" },
  label: { fontFamily: FONTS.uiSemiBold, fontVariant: ["tabular-nums"] },
  track: { flex: 1, position: "relative" },
  bar: { position: "absolute", overflow: "hidden" },
  head: { position: "absolute", top: 0 },
  footer: { flexDirection: "row", justifyContent: "space-between" },
});
