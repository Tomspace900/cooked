import { useEffect } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, withTiming } from "react-native-reanimated";
import {
  AGENT_DROPS,
  FONTS,
  GESTURES,
  MOTION,
  THEMES,
  type ThemeName,
  TYPE,
} from "@/design/tokens";
import { AgentDrops, type Drop } from "./AgentDrops";
import { AgentInput } from "./AgentInput";
import { ConfirmDrop } from "./ConfirmDrop";
import type { AgentMatter } from "./matter/useAgentMatter";
import { agentEdgeY, UndoDrop } from "./UndoDrop";

/** Ce que la couche montre de l'agent ; le mode et les gouttes viennent de sa session (`features/agent`). */
export type AgentLayerState = {
  mode: "idle" | "composing" | "thinking" | "asking" | "confirming";
  draft: string;
  sentence: string | null;
  /** Les réponses proposées par la question en attente (gouttes de réponse, D-080). */
  options: string[];
  undo: { left: number; frozen: boolean } | null;
  confirm: {
    key: string;
    label: string;
    color: string;
    bornAt: number;
    accessibility: {
      label: string;
      actions: { name: string; label: string }[];
    };
  } | null;
};

type Props = {
  theme: ThemeName;
  scale: number;
  originY: number;
  /** Hauteur de l'écran sous la barre d'état, en px du cadre 390. */
  frameHeight: number;
  calm: boolean;
  /** Les gouttes partagées avec la toile, qui les dessine dans le gluant de l'agent. */
  matter: AgentMatter;
  state: AgentLayerState;
  /** Les gouttes de suggestion pendant la saisie (produits), au-dessus du champ. */
  suggestions: Drop[];
  labels: {
    placeholder: string;
    input: string;
    undo: string;
    answer: (option: string) => string;
  };
  onOpen: () => void;
  onClose: () => void;
  onTapOutside: () => void;
  onDraft: (text: string) => void;
  onSubmit: (text: string) => void;
  onPickSuggestion: (key: string) => void;
  onAnswer: (option: string) => void;
  onYes: () => void;
  onKeep: () => void;
  onDetails: () => void;
  onUndo: () => void;
};

/** Marge du halo autour de la phrase en réflexion (px du cadre). */
const HALO_PAD = 22;

/** Les gouttes de réponse : une par réponse proposée, dans la lumière de l'agent. */
function answerDrops(
  options: string[],
  theme: ThemeName,
  answer: (option: string) => string,
): Drop[] {
  const th = THEMES[theme];
  return options.map((option) => ({
    key: option,
    label: option,
    color: th.agent.colors[1]!,
    listed: false,
    accessibilityLabel: answer(option),
  }));
}

/**
 * L'agent en bas, sur les trois écrans (D-080 à D-082, D-088, D-093) : la saisie, la phrase en réflexion, les
 * gouttes de réponse, la goutte de confirmation reliée par son fil, et la goutte de retour. Le dessin de l'agent
 * lui-même est dans la toile de chaque écran.
 */
export function AgentLayer({
  theme,
  scale,
  originY,
  frameHeight,
  calm,
  matter,
  state,
  suggestions,
  labels,
  onOpen,
  onClose,
  onTapOutside,
  onDraft,
  onSubmit,
  onPickSuggestion,
  onAnswer,
  onYes,
  onKeep,
  onDetails,
  onUndo,
}: Props) {
  const th = THEMES[theme];
  const k = scale;
  const answers = answerDrops(state.options, theme, labels.answer);
  const agentTop = originY + agentEdgeY(195, frameHeight) * k;

  // Le fond se brunit tant que l'agent est ouvert ; la toile le dessine sous l'agent (D-093).
  useEffect(() => {
    const target = state.mode === "idle" ? 0 : 1;
    matter.veil.value = calm
      ? target
      : withTiming(target, { duration: MOTION.dur.text });
  }, [state.mode, calm, matter]);

  // Une phrase part au modèle : le clavier se baisse, pour voir la réflexion et l'effet (D-093).
  useEffect(() => {
    if (state.mode === "thinking" || state.mode === "asking")
      Keyboard.dismiss();
  }, [state.mode]);

  const waiting = state.mode === "asking" || state.mode === "confirming";

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {state.mode === "composing" || state.mode === "thinking" ? (
        // Toucher le voile ferme la saisie ; pendant la réflexion, il ne fait rien (pas d'interruption, D-093).
        <Pressable
          style={StyleSheet.absoluteFill}
          importantForAccessibility="no"
          onPress={(e) => {
            if (state.mode === "composing" && e.nativeEvent.pageY <= agentTop)
              onClose();
          }}
        />
      ) : null}

      {waiting ? (
        // Toucher en dehors, ou toucher l'agent (D-081, D-094) : la couche sait où est l'agent.
        <Pressable
          style={StyleSheet.absoluteFill}
          importantForAccessibility="no"
          onPress={(e) =>
            e.nativeEvent.pageY > agentTop ? onOpen() : onTapOutside()
          }
        />
      ) : null}

      {state.mode === "composing" ? (
        <AgentInput
          theme={theme}
          scale={k}
          placeholder={labels.placeholder}
          accessibilityLabel={labels.input}
          value={state.draft}
          onChangeText={onDraft}
          onSubmit={onSubmit}
          above={
            <AgentDrops
              theme={theme}
              scale={k}
              drops={answers.length ? answers : suggestions}
              onPick={answers.length ? onAnswer : onPickSuggestion}
            />
          }
        />
      ) : null}

      {state.mode === "thinking" && state.sentence ? (
        // La phrase en réflexion, sur un halo doux : lisible sur le voile, quel que soit ce qu'il y a dessous.
        <Animated.View
          entering={FadeIn.duration(MOTION.dur.text)}
          exiting={FadeOut.duration(MOTION.dur.text)}
          style={[
            styles.sentence,
            {
              left: 12 * k,
              right: 12 * k,
              top: agentTop - (AGENT_DROPS.sentenceAbove + HALO_PAD) * k,
              paddingVertical: HALO_PAD * k,
              paddingHorizontal: 13 * k,
              backgroundImage: `radial-gradient(ellipse at center, ${th.halo} 35%, transparent 72%)`,
            },
          ]}
        >
          <Text
            style={{
              textAlign: "center",
              fontFamily: FONTS.voiceItalic,
              fontSize: TYPE.whisper * k,
              color: th.ink,
              textShadowColor: th.halo,
              textShadowRadius: th.textShadow.radius,
            }}
          >
            {state.sentence}
          </Text>
        </Animated.View>
      ) : null}

      {state.mode === "asking" && answers.length ? (
        <View
          style={[
            styles.answers,
            {
              left: 25 * k,
              right: 25 * k,
              top: agentTop - AGENT_DROPS.sentenceAbove * k,
              minHeight: GESTURES.minTouchDp,
            },
          ]}
        >
          <AgentDrops
            theme={theme}
            scale={k}
            drops={answers}
            onPick={onAnswer}
          />
        </View>
      ) : null}

      {state.mode === "confirming" && state.confirm ? (
        <ConfirmDrop
          key={`${state.confirm.key}-${state.confirm.bornAt}`}
          theme={theme}
          scale={k}
          frameHeight={frameHeight}
          originY={originY}
          matter={matter}
          calm={calm}
          label={state.confirm.label}
          color={state.confirm.color}
          bornAt={state.confirm.bornAt}
          accessibility={state.confirm.accessibility}
          onYes={onYes}
          onKeep={onKeep}
          onDetails={onDetails}
        />
      ) : null}

      {state.undo ? (
        <UndoDrop
          scale={k}
          frameHeight={frameHeight}
          originY={originY}
          left={state.undo.left}
          frozen={state.undo.frozen}
          calm={calm}
          matter={matter}
          label={labels.undo}
          onPress={onUndo}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sentence: { position: "absolute" },
  answers: { position: "absolute", justifyContent: "flex-end" },
});
