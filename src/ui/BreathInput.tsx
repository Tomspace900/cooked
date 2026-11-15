import { type ReactNode, useState } from "react";
import { StyleSheet, TextInput } from "react-native";
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
} from "react-native-reanimated";
import { FONTS, GESTURES, THEMES, type ThemeName, TYPE } from "@/design/tokens";

type Props = {
  theme: ThemeName;
  scale: number;
  placeholder: string;
  accessibilityLabel: string;
  /** Saisie masquée (mot de passe). */
  secure?: boolean;
  /** Texte centré (ajout de produits, handoff/screens/15) plutôt qu'aligné à gauche (« Dis-moi… »). */
  centered?: boolean;
  /** Ce qui flotte juste au-dessus du champ : les gouttes de suggestion. */
  above?: ReactNode;
  /** Saisie contrôlée par l'écran (vider le champ quand une goutte est touchée) ; sinon le champ la garde. */
  value?: string;
  onChangeText?: (text: string) => void;
  /** Entrée : le texte est rendu, le champ reste ouvert et se vide (handoff/docs/04). */
  onSubmit: (text: string) => void;
};

const INPUT = {
  left: 25,
  right: 25,
  aboveKeyboard: 28,
  restBottom: 54,
} as const;

/**
 * Le souffle en mode texte : un champ sans bordure ni fond, dans la voix du copilote (handoff/screens/08 :
 * « Dis-moi… »). Il se tient juste au-dessus du clavier. Monté seulement quand le souffle est ouvert.
 */
export function BreathInput({
  theme,
  scale,
  placeholder,
  accessibilityLabel,
  secure = false,
  centered = false,
  above,
  value,
  onChangeText,
  onSubmit,
}: Props) {
  const th = THEMES[theme];
  const k = scale;
  const [own, setOwn] = useState("");
  const text = value ?? own;
  const keyboard = useAnimatedKeyboard();
  const lift = useAnimatedStyle(() => ({
    bottom:
      keyboard.height.value > 0
        ? keyboard.height.value + INPUT.aboveKeyboard * k
        : INPUT.restBottom * k,
  }));

  return (
    <Animated.View
      style={[
        styles.root,
        { left: INPUT.left * k, right: INPUT.right * k },
        lift,
      ]}
    >
      {above}
      <TextInput
        autoFocus
        value={text}
        onChangeText={(next) => {
          setOwn(next);
          onChangeText?.(next);
        }}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={secure ? "current-password" : "off"}
        returnKeyType="go"
        submitBehavior="submit"
        onSubmitEditing={() => {
          if (!text) return;
          onSubmit(text);
          setOwn("");
          onChangeText?.("");
        }}
        placeholder={placeholder}
        placeholderTextColor={th.sub}
        cursorColor={th.ink}
        selectionColor={th.sub}
        underlineColorAndroid="transparent"
        accessibilityLabel={accessibilityLabel}
        style={{
          minHeight: GESTURES.minTouchDp,
          padding: 0,
          fontFamily: FONTS.voiceItalic,
          fontSize: TYPE.whisper * k,
          textAlign: centered ? "center" : "left",
          color: th.ink,
          textShadowColor: th.textShadow.color,
          textShadowRadius: th.textShadow.radius,
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ root: { position: "absolute" } });
