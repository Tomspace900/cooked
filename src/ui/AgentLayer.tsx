import { useEffect } from "react";
import {
  Keyboard,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, FadeOut, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AGENT_DROPS,
  FONTS,
  GESTURES,
  MOTION,
  THEMES,
  type ThemeName,
  TYPE,
  VOICE,
} from "@/design/tokens";
import { AgentDrops, type Drop } from "./AgentDrops";
import { AgentInput } from "./AgentInput";
import { ConfirmDrop } from "./ConfirmDrop";
import { AGENT } from "./matter/agentPose";
import type { AgentMatter } from "./matter/useAgentMatter";
import { agentEdgeY, UndoDrop } from "./UndoDrop";

/** Ce que la couche montre de l'agent ; le mode et les gouttes viennent de sa session (`features/agent`). */
export type AgentLayerState = {
  mode:
    | "idle"
    | "composing"
    | "thinking"
    | "asking"
    | "confirming"
    | "listening"
    | "handsFree";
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
    /** L'agent pour TalkBack : écrire (et parler, D-087). */
    agent: string;
    agentActions: { name: string; label: string }[];
  };
  onOpen: () => void;
  onTapOutside: () => void;
  onDraft: (text: string) => void;
  onSubmit: (text: string) => void;
  onPickSuggestion: (key: string) => void;
  onAnswer: (option: string) => void;
  onYes: () => void;
  onKeep: () => void;
  onDetails: () => void;
  onUndo: () => void;
  /**
   * Les touches qui commencent sur l'agent (D-087) : toucher = écrire, maintenir = parler. `inside` : le doigt est
   * dans la bulle (l'agent au début de l'écoute, plus la marge d'annulation).
   */
  /** TalkBack « parler » : l'écoute démarre en mains libres. */
  onTalk: () => void;
  onVoice: (
    event:
      | { kind: "down" | "move"; at: number; inside: boolean }
      | { kind: "up" | "cancel"; at: number },
  ) => void;
};

const AGENT_X = AGENT.x;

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
  onTapOutside,
  onDraft,
  onSubmit,
  onPickSuggestion,
  onAnswer,
  onYes,
  onKeep,
  onDetails,
  onUndo,
  onTalk,
  onVoice,
}: Props) {
  const th = THEMES[theme];
  const k = scale;
  const answers = answerDrops(state.options, theme, labels.answer);
  const agentTop = originY + agentEdgeY(195, frameHeight) * k;
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  // Seule l'écoute fait onduler l'agent : un niveau du micro arrivé après ne compte pas.
  useEffect(() => {
    matter.listen.value =
      state.mode === "listening" || state.mode === "handsFree" ? 1 : 0;
  }, [state.mode, matter]);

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

  /**
   * Le fond derrière l'agent ouvert (D-093) : une seule zone, dans le même système de gestes que les toiles, qui
   * arrête toutes les touches de la matière dessous (portail, heure, bulles). Toucher l'agent : `onOpen` ;
   * ailleurs : `onTapOutside`. La session décide selon le mode (saisie, réflexion, question, confirmation).
   */
  const backdrop = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      if (e.absoluteY > agentTop) onOpen();
      else onTapOutside();
    });

  // L'agent, en bas : la zone où une touche commence (au moins 48 dp), et la bulle d'annulation, plus large (D-095).
  // Elle s'arrête au-dessus de la barre des gestes d'Android : un retour à l'accueil n'y commence pas (D-180).
  const zone = {
    left: (AGENT_X - GESTURES.agentHalfWidth) * k,
    right: (AGENT_X + GESTURES.agentHalfWidth) * k,
    top: Math.min(
      agentTop,
      window.height - insets.bottom - GESTURES.minTouchDp,
    ),
    bottom: insets.bottom,
  };
  const margin = VOICE.cancelMargin * k;
  const inBubble = (x: number, y: number) =>
    x >= zone.left - margin &&
    x <= zone.right + margin &&
    y >= zone.top - margin;
  const agentTouch = Gesture.Manual()
    .runOnJS(true)
    .onTouchesDown((e, manager) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      manager.begin();
      onVoice({ kind: "down", at: Date.now(), inside: true });
    })
    .onTouchesMove((e) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      onVoice({
        kind: "move",
        at: Date.now(),
        inside: inBubble(touch.absoluteX, touch.absoluteY),
      });
    })
    .onTouchesUp((_, manager) => {
      onVoice({ kind: "up", at: Date.now() });
      manager.end();
    })
    // Le système reprend le toucher (un geste de navigation) : ce n'est pas un doigt levé (D-180).
    .onTouchesCancelled((_, manager) => {
      onVoice({ kind: "cancel", at: Date.now() });
      manager.end();
    });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {state.mode !== "idle" ? (
        <GestureDetector gesture={backdrop}>
          <View
            collapsable={false}
            style={StyleSheet.absoluteFill}
            importantForAccessibility="no"
          />
        </GestureDetector>
      ) : null}

      {/* La zone de l'agent : au-dessus du fond et de la matière, une touche qui commence ici est à lui. */}
      <GestureDetector gesture={agentTouch}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="button"
          accessibilityLabel={labels.agent}
          accessibilityActions={labels.agentActions}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === "activate") onOpen();
            if (e.nativeEvent.actionName === "talk") onTalk();
          }}
          style={{
            position: "absolute",
            left: zone.left,
            width: zone.right - zone.left,
            top: zone.top,
            bottom: zone.bottom,
          }}
        />
      </GestureDetector>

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

      {(state.mode === "thinking" ||
        state.mode === "listening" ||
        state.mode === "handsFree") &&
      state.sentence ? (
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
