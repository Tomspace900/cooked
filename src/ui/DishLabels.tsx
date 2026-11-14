import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
} from "react-native-reanimated";
import {
  DISH,
  FONTS,
  MOTION,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import type { BlobRole } from "@/engine/physics/dishStage";
import type { DishStageController } from "@/engine/useDishStage";
import { blobPose } from "./matter/dishPose";

/** Le texte d'une goutte du plat : il suit sa goutte, flotte avec elle et s'efface quand elle part. */
export type DishLabel = {
  key: string;
  role: BlobRole;
  text: string;
  /** Sous le nom d'une goutte du frigo : « à finir demain », « manque · touche ». */
  note?: string;
  ink: string;
  noteInk?: string;
};

type Props = {
  controller: DishStageController;
  labels: readonly DishLabel[];
  /** Légende du point du frigo : elle s'efface quand on le tire. */
  seedLabel: string;
  /** Accroche et raison du plat au centre, sous les gouttes. */
  pitch: { key: string; hook: string; reason: string } | null;
  theme: ThemeName;
  calm: boolean;
  scale: number;
  originY: number;
};

const WIDTH: Record<BlobRole, number> = {
  core: DISH.titleWidth,
  satellite: DISH.satelliteLabelWidth,
  mood: DISH.moodLabelWidth,
  drop: DISH.dropLabelWidth,
};
/** Le titre du noyau n'apparaît qu'une fois la goutte presque à sa taille. */
const CORE_TEXT_FROM = 0.6;
const LINE = 1.1;

function FollowLabel({
  label,
  controller,
  theme,
  calm,
  scale,
  originY,
}: { label: DishLabel } & Omit<Props, "labels" | "pitch" | "seedLabel">) {
  const th = THEMES[theme];
  const { stage, frame, clock } = controller;
  const width = WIDTH[label.role];
  const centered = label.role === "core" || label.role === "mood";

  const style = useAnimatedStyle(() => {
    frame.value;
    const blob = stage.value.blobs.find((b) => b.key === label.key);
    if (!blob || blob.r <= 0) return { opacity: 0 };
    const pose = blobPose(blob, clock.value, calm);
    const grown = pose.r / blob.r;
    const opacity =
      blob.alpha *
      (label.role === "core"
        ? Math.max(
            0,
            Math.min(1, (grown - CORE_TEXT_FROM) / (1 - CORE_TEXT_FROM)),
          )
        : Math.max(0, Math.min(1, grown)));
    const box = centered ? pose.r * 2 : 0;
    const top = centered ? pose.y - pose.r : pose.y + pose.r;
    return {
      opacity,
      transform: [
        { translateX: (pose.x - width / 2) * scale },
        { translateY: originY + top * scale },
      ],
      ...(centered ? { height: box * scale } : {}),
    };
  });

  const size =
    label.role === "core"
      ? TYPE.dishTitle
      : label.role === "mood"
        ? TYPE.moodLabel
        : label.role === "drop"
          ? TYPE.dropName
          : TYPE.satelliteLabel;
  const family =
    label.role === "core"
      ? FONTS.displayBold
      : label.role === "satellite"
        ? FONTS.ui
        : FONTS.uiSemiBold;
  const shadow =
    label.role === "satellite" || label.role === "drop"
      ? {
          textShadowColor: th.textShadow.color,
          textShadowRadius: th.textShadow.radius,
        }
      : null;

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.follow,
        { width: width * scale },
        centered ? styles.centered : null,
        style,
      ]}
    >
      <Text
        android_hyphenationFrequency="none"
        textBreakStrategy="simple"
        style={[
          styles.text,
          {
            fontFamily: family,
            fontSize: size * scale,
            lineHeight: size * LINE * scale,
            color: label.ink,
          },
          shadow,
        ]}
      >
        {label.text}
      </Text>
      {label.note ? (
        <Text
          style={[
            styles.text,
            {
              fontFamily: FONTS.ui,
              fontSize: TYPE.dropNote * scale,
              color: label.noteInk ?? th.sub,
            },
            shadow,
          ]}
        >
          {label.note}
        </Text>
      ) : null}
    </Animated.View>
  );
}

const SEED_LABEL_WIDTH = 60;

/** La légende du point du frigo, sous lui ; elle s'efface quand on le tire (capture 09). */
function SeedLabel({
  text,
  controller,
  theme,
  scale,
  originY,
}: {
  text: string;
  controller: DishStageController;
  theme: ThemeName;
  scale: number;
  originY: number;
}) {
  const { stage, frame } = controller;
  const style = useAnimatedStyle(() => {
    frame.value;
    const sd = stage.value.seed;
    return {
      opacity: Math.max(0, 1 - Math.hypot(sd.dx, sd.dy) / DISH.seed.labelFade),
    };
  });
  return (
    <Animated.Text
      importantForAccessibility="no"
      style={[
        styles.text,
        styles.seed,
        {
          left: (DISH.seed.x - SEED_LABEL_WIDTH / 2) * scale,
          top: originY + (DISH.seed.y + DISH.seed.labelGap) * scale,
          width: SEED_LABEL_WIDTH * scale,
          fontFamily: FONTS.ui,
          fontSize: TYPE.seedLabel * scale,
          color: THEMES[theme].sub,
        },
        style,
      ]}
    >
      {text}
    </Animated.Text>
  );
}

/** Les textes du plat, au-dessus de la toile : ils ne captent aucun toucher (la matière les reçoit). */
export function DishLabels(props: Props) {
  const { labels, pitch, theme, scale, originY, seedLabel, controller } = props;
  const th = THEMES[theme];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SeedLabel
        text={seedLabel}
        controller={controller}
        theme={theme}
        scale={scale}
        originY={originY}
      />
      {labels.map((label) => (
        <FollowLabel
          key={`${label.role}:${label.key}`}
          label={label}
          {...props}
        />
      ))}
      {pitch ? (
        <Animated.View
          key={pitch.key}
          entering={FadeIn.duration(MOTION.dur.text).easing(
            Easing.bezier(...MOTION.settle),
          )}
          style={[
            styles.pitch,
            {
              left: DISH.pitchSide * scale,
              right: DISH.pitchSide * scale,
              top: originY + DISH.pitchTop * scale,
            },
          ]}
        >
          <Text
            importantForAccessibility="no"
            style={[
              styles.text,
              {
                fontSize: TYPE.dishPitch * scale,
                lineHeight: TYPE.dishPitch * 1.42 * scale,
                color: th.ink,
                textShadowColor: th.textShadow.color,
                textShadowRadius: th.textShadow.radius,
              },
            ]}
          >
            <Text style={{ fontFamily: FONTS.voiceMedium }}>{pitch.hook} </Text>
            <Text style={{ fontFamily: FONTS.voiceItalic }}>
              {pitch.reason}
            </Text>
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  follow: { position: "absolute", left: 0, top: 0, alignItems: "center" },
  centered: { justifyContent: "center" },
  text: { textAlign: "center" },
  pitch: { position: "absolute" },
  seed: { position: "absolute" },
});
