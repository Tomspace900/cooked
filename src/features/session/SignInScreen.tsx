import { useCallback, useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "@/data/session";
import { FONTS, FRAME, GESTURES, THEMES, TYPE } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import { useLocale } from "@/i18n/useLocale";
import { AgentInput } from "@/ui/AgentInput";
import { Band } from "@/ui/Band";
import { AgentCanvas } from "@/ui/matter/AgentCanvas";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { type SignInPhase, sessionMessage } from "./sessionMessage";

/** Zone de l'agent à toucher pour écrire : bas de l'écran, centrée (px du cadre 390). */
const AGENT_TOUCH = { width: 300, height: 110 } as const;
const HINT_FROM_BOTTOM = 128;

/**
 * Connexion à l'agent (D-035) : le bandeau demande le mot de passe, toucher l'agent ouvre une saisie
 * masquée sans bordure, Entrée vérifie. Pas de bouton, pas de champ bordé.
 */
export function SignInScreen() {
  const { locale, t } = useLocale();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const daylight = useDaylight();
  const { calm } = useAccessibilityPreferences();
  const { firstTime, signInWithPassword } = useSession();
  const th = THEMES[daylight.theme];
  const k = width / FRAME.width;

  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<SignInPhase>("ask");

  const openAgent = useCallback(() => {
    haptic("tap");
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    Keyboard.dismiss();
    setOpen(false);
  }, []);

  const submit = useCallback(
    async (password: string) => {
      setPhase("checking");
      const outcome = await signInWithPassword(password);
      if (outcome === "ok") {
        haptic("confirm");
        Keyboard.dismiss();
        return;
      }
      haptic("stop");
      setPhase(outcome);
    },
    [signInWithPassword],
  );

  return (
    <View style={styles.root}>
      <AgentCanvas
        theme={daylight.theme}
        light={daylight.light}
        width={width}
        height={height}
        open={open}
        calm={calm}
      />
      {/* Toucher dans le vide referme l'agent (handoff/docs/04). */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        importantForAccessibility="no"
      />
      <Band
        theme={daylight.theme}
        scale={k}
        top={insets.top}
        message={sessionMessage(locale, phase, firstTime)}
        emphasis={phase !== "ask"}
      />
      {open ? (
        <AgentInput
          theme={daylight.theme}
          scale={k}
          secure
          placeholder={t("session.placeholder")}
          accessibilityLabel={t("a11y.session.input")}
          onSubmit={submit}
        />
      ) : (
        <>
          <Text
            pointerEvents="none"
            importantForAccessibility="no"
            style={[
              styles.hint,
              {
                bottom: HINT_FROM_BOTTOM * k,
                fontSize: TYPE.hint * k,
                color: th.sub,
              },
            ]}
          >
            {t("hint.session")}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("a11y.session.agent")}
            onPress={openAgent}
            style={{
              position: "absolute",
              bottom: 0,
              left: ((FRAME.width - AGENT_TOUCH.width) / 2) * k,
              width: AGENT_TOUCH.width * k,
              height: Math.max(GESTURES.minTouchDp, AGENT_TOUCH.height * k),
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hint: {
    position: "absolute",
    left: 20,
    right: 20,
    textAlign: "center",
    fontFamily: FONTS.ui,
  },
});
