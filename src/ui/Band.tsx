import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import {
  FONTS,
  FRAME,
  MOTION,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import { OfflineMark } from "./matter/OfflineMark";

type Props = {
  theme: ThemeName;
  scale: number;
  top: number;
  /** Surtitre en majuscules et indicateur de page (deux traits), ou rien. */
  eyebrow?: { text: string; page: number; pages: number };
  /** La voix du copilote : un seul message à la fois, ou rien quand il n'y a rien à dire. */
  message: string | null;
  /** Un message d'événement s'affiche droit, la voix d'ambiance en italique. */
  emphasis: boolean;
  /** Le message est une erreur : il s'écrit en rouge (D-092). */
  error?: boolean;
  /** Pas de réseau : la marque hors ligne suit le surtitre (D-092), avec son libellé TalkBack. */
  offline?: string | null;
};

const BAND = {
  left: 22,
  right: 120,
  eyebrowTop: 18,
  messageTop: 44,
  size: 17,
  lineHeight: 1.28,
  /**
   * Trois lignes au plus, le texte réduit s'il le faut : à quatre, « À finir vite… » descendait sur « FRIGO »
   * (checklist de la Phase 4).
   */
  lines: 3,
  minScale: 0.75,
  dotHeight: 5,
  dotWide: 14,
  dotNarrow: 5,
} as const;

/** Bandeau du haut : surtitre, puis le chuchotement qui entre en montant (handoff/docs/03 §4). */
export function Band({
  theme,
  scale,
  top,
  eyebrow,
  message,
  emphasis,
  error = false,
  offline = null,
}: Props) {
  const th = THEMES[theme];
  const k = scale;
  return (
    <View
      pointerEvents="none"
      style={[styles.root, { top, left: BAND.left * k, right: BAND.right * k }]}
    >
      <StatusBar style={theme === "milk" ? "dark" : "light"} />
      {eyebrow ? (
        <View
          style={[
            styles.eyebrow,
            { marginTop: BAND.eyebrowTop * k, height: 18 * k, gap: 10 * k },
          ]}
        >
          <View style={[styles.dots, { gap: 4 * k }]}>
            {Array.from({ length: eyebrow.pages }, (_, i) => (
              <View
                key={String(i)}
                style={{
                  height: BAND.dotHeight * k,
                  width:
                    (i === eyebrow.page ? BAND.dotWide : BAND.dotNarrow) * k,
                  borderRadius: 3 * k,
                  backgroundColor: th.ink,
                  opacity: i === eyebrow.page ? 0.9 : 0.4,
                }}
              />
            ))}
          </View>
          <Text
            style={{
              fontFamily: FONTS.uiBold,
              fontSize: TYPE.eyebrow * k,
              letterSpacing: TYPE.eyebrow * TYPE.eyebrowTracking * k,
              color: th.sub,
            }}
          >
            {eyebrow.text.toUpperCase()}
          </Text>
          {offline ? (
            <OfflineMark color={th.error} scale={k} label={offline} />
          ) : null}
        </View>
      ) : null}
      {message === null ? null : (
        <Animated.View
          key={message}
          entering={FadeIn.duration(MOTION.dur.text).easing(
            Easing.bezier(...MOTION.settle),
          )}
        >
          <Text
            accessibilityRole="text"
            accessibilityLiveRegion="polite"
            numberOfLines={BAND.lines}
            adjustsFontSizeToFit
            minimumFontScale={BAND.minScale}
            style={{
              marginTop: (BAND.messageTop - BAND.eyebrowTop - 18) * k,
              fontFamily: emphasis ? FONTS.voiceMedium : FONTS.voiceItalic,
              fontSize: BAND.size * k,
              lineHeight: BAND.size * BAND.lineHeight * k,
              color: error ? th.error : th.ink,
              textShadowColor: th.textShadow.color,
              textShadowRadius: th.textShadow.radius,
              textShadowOffset: { width: 0, height: th.textShadow.offsetY },
            }}
          >
            {message}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", maxWidth: FRAME.width * 4 },
  eyebrow: { flexDirection: "row", alignItems: "center" },
  dots: { flexDirection: "row" },
});
