import { Pressable, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { MOTION, THEMES, type ThemeName } from "@/design/tokens";

type Props = {
  theme: ThemeName;
  /** Toucher le voile, c'est toucher le vide : la saisie se referme (handoff/docs/04). */
  onPress: () => void;
};

/**
 * Voile sombre sur le champ pendant la saisie au souffle (handoff/screens/08) : ce qu'on tape et les gouttes
 * ressortent. Monté seulement pendant la saisie ; il passe sous le bandeau et le champ.
 */
export function Veil({ theme, onPress }: Props) {
  return (
    <Animated.View
      entering={FadeIn.duration(MOTION.dur.text)}
      exiting={FadeOut.duration(MOTION.dur.text)}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: THEMES[theme].scrim },
      ]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onPress}
        importantForAccessibility="no"
      />
    </Animated.View>
  );
}
