import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { FONTS, MOTION, THEMES, type ThemeName } from "@/design/tokens";

type Props = {
  theme: ThemeName;
  scale: number;
  /** Un seul message à la fois, ou rien (D-073). */
  message: string | null;
  error?: boolean;
};

const BAND = {
  left: 22,
  right: 22,
  top: 30,
  bottom: 34,
  size: 16,
  lineHeight: 1.3,
} as const;

/**
 * Le bandeau de la cuisine : les messages montent du bas, au-dessus de l'agent, pour ne jamais couvrir l'étape
 * (handoff/docs/05, capture 06). Il se tait quand il n'a rien à dire.
 */
export function CookBand({ theme, scale: k, message, error = false }: Props) {
  if (!message) return null;
  const th = THEMES[theme];
  return (
    <Animated.View
      key={message}
      entering={FadeIn.duration(MOTION.dur.text)}
      exiting={FadeOut.duration(MOTION.dur.text)}
      style={[styles.band, { backgroundColor: th.band }]}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
    >
      <View
        style={{
          paddingLeft: BAND.left * k,
          paddingRight: BAND.right * k,
          paddingTop: BAND.top * k,
          paddingBottom: BAND.bottom * k,
        }}
      >
        <Text
          style={[
            styles.text,
            {
              color: error ? th.error : th.ink,
              fontSize: BAND.size * k,
              lineHeight: BAND.size * BAND.lineHeight * k,
            },
          ]}
        >
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", left: 0, right: 0, bottom: 0 },
  text: { fontFamily: FONTS.voiceMedium },
});
