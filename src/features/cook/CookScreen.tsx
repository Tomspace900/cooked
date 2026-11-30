import { useKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { newClientId, useItems, useItemWriter } from "@/data/items";
import { useProducts } from "@/data/products";
import { useRecipes } from "@/data/recipes";
import {
  COOK,
  DISH,
  FRAME,
  GESTURES,
  MOTION,
  THEMES,
  TIMER_BUBBLES,
} from "@/design/tokens";
import { type HapticName, haptic } from "@/engine/haptics";
import { askAlarmPermission } from "@/engine/timerAlarms";
import { agentA11y } from "@/features/agent/agentA11y";
import { cookDone, freshUndo, update } from "@/features/agent/agentSession";
import {
  agentNames,
  layerState,
  useAgentLine,
} from "@/features/agent/agentView";
import { useAgent } from "@/features/agent/useAgent";
import { leftoverDishOf } from "@/features/dish/logic/assembly";
import { bodyStops } from "@/features/dish/logic/ink";
import { isAlreadyListed, resolveTyped } from "@/features/fridge/logic/matcher";
import { homeTraits } from "@/features/fridge/logic/places";
import { useLocale } from "@/i18n/useLocale";
import { AgentLayer } from "@/ui/AgentLayer";
import { CookBand } from "@/ui/CookBand";
import { CookPage } from "@/ui/CookPage";
import { CookScore } from "@/ui/CookScore";
import { CookCanvas } from "@/ui/matter/CookCanvas";
import { StepVisual } from "@/ui/matter/StepVisual";
import { useAgentMatter } from "@/ui/matter/useAgentMatter";
import {
  bubbleAt,
  columnBottom,
  type TimerBubble,
  TimerBubbles,
} from "@/ui/TimerBubbles";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { type CookActionName, cookA11y } from "./cookA11y";
import {
  cookScreen,
  cookSessionStore,
  useCookSession,
} from "./cookSessionStore";
import { EndScreen } from "./EndScreen";
import { ringingTimers } from "./logic/alarmPlan";
import {
  cookingContext,
  correctedSteps,
  runCookCommand,
} from "./logic/cookAgent";
import { cookGestureOf, startsOnSystemEdge } from "./logic/cookGestures";
import {
  addMinute,
  applyCorrection,
  type CookSession,
  goToStep,
  nextStep,
  previousStep,
  resumeTimer,
  startTimer,
  stopTimer,
  timerOf,
  touch as touchSession,
} from "./logic/cookSession";
import { cookView } from "./logic/cookView";
import { scoreOf } from "./logic/score";
import { useNow } from "./useNow";
import { silencedSince } from "./useTimerAlarms";

/** Le toucher qui fait taire l'alarme peut arriver juste avant le début du geste. */
const SILENCE_SLACK_MS = 100;

/** Une action de la séance : la nouvelle séance, ou `null` si elle est refusée. */
type Step = (session: CookSession, now: number) => CookSession | null;

/**
 * La cuisine (D-121 à D-123, D-152) : une étape à la fois, sur tout l'écran. ← ou toucher à droite = étape
 * suivante, → ou toucher à gauche = précédente, toucher la bulle du minuteur = le lancer, la maintenir 800 ms =
 * l'arrêter, ↑ = +1 min, ↓ = sortir (la séance est gardée, D-122). Pas de
 * point de navigation ; le retour Android ramène au plat. L'écran ne s'éteint pas (D-121).
 */
export function CookScreen({ step }: { step?: number }) {
  useKeepAwake();
  const router = useRouter();
  const { locale, t } = useLocale();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const daylight = useDaylight();
  const { calm } = useAccessibilityPreferences();
  const session = useCookSession();
  const catalog = useProducts();
  const recipes = useRecipes();
  const items = useItems();
  const writer = useItemWriter();
  const now = useNow(MOTION.dur.cookTick);
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const [holding, setHolding] = useState(false);
  const [shiver, setShiver] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const scale = width / FRAME.width;
  const originY = insets.top;
  const frameHeight = (height - originY) / scale;

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  useEffect(() => {
    cookScreen.open = true;
    // Ouvrir la cuisine est un geste : une séance reprise se recale sur maintenant (D-155).
    const opened = cookSessionStore.get();
    if (opened) cookSessionStore.set(touchSession(opened, Date.now()));
    return () => {
      cookScreen.open = false;
    };
  }, []);

  // Sans séance (finie, abandonnée), la cuisine n'a rien à montrer.
  useEffect(() => {
    if (!session) leave();
  }, [session, leave]);

  // La notification d'un minuteur ramène sur son étape (D-127).
  useEffect(() => {
    const current = cookSessionStore.get();
    if (current && step !== undefined)
      cookSessionStore.set(goToStep(current, step, Date.now()));
  }, [step]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), MOTION.dur.toast);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Exécute une action de la séance : refusée, le minuteur frémit avec une vibration, sans texte (D-123). */
  const run = useCallback((action: Step, feel: HapticName): boolean => {
    const current = cookSessionStore.get();
    if (!current) return false;
    const next = action(current, Date.now());
    if (!next) {
      haptic("stop");
      setShiver((n) => n + 1);
      return false;
    }
    haptic(feel);
    cookSessionStore.set(next);
    return true;
  }, []);

  const exit = useCallback(() => {
    haptic("throw");
    leave();
  }, [leave]);

  /** Arrêter : la goutte de retour le relance là où il en était, 10 s (D-123, D-082). */
  const stop = useCallback(() => {
    const id = (() => {
      const s = cookSessionStore.get();
      return s ? timerOf(s, s.current)?.id : undefined;
    })();
    if (!run(stopTimer, "stop") || !id) return;
    update((s) => ({
      ...s,
      undo: freshUndo({
        kind: "local",
        undo: () => {
          const current = cookSessionStore.get();
          const resumed = current && resumeTimer(current, id, Date.now());
          if (resumed) cookSessionStore.set(resumed);
        },
      }),
    }));
  }, [run]);

  const act = useCallback(
    (name: CookActionName) => {
      if (name === "next") {
        // Des restes réchauffés (D-136) : ← sur l'unique étape revient au plat, les restes au centre.
        const current = cookSessionStore.get();
        if (
          current &&
          current.current >= current.dish.steps.length - 1 &&
          leftoverDishOf(current.dish.key, catalogRef.current)
        ) {
          haptic("take");
          cookSessionStore.set(null);
          return;
        }
        run(nextStep, "take");
      }
      if (name === "previous") run(previousStep, "take");
      // La permission des notifications se demande au premier minuteur lancé (D-127).
      if (name === "startTimer" && run(startTimer, "confirm"))
        void askAlarmPermission();
      if (name === "addMinute") run(addMinute, "tick");
      if (name === "stopTimer") stop();
      if (name === "exit") exit();
    },
    [run, exit, stop],
  );

  // Les bulles des minuteurs, relues par la surface pour savoir ce que le doigt touche.
  const bubblesRef = useRef<TimerBubble[]>([]);
  const onBubble = (x: number, y: number) =>
    bubbleAt(bubblesRef.current, "cook", scale, originY, x, y);

  // Le maintien : il ne compte que sur la bulle de l'étape, si son minuteur tourne, et sans bouger (D-123, D-152).
  const touch = useRef<{
    ignored: boolean;
    held: boolean;
    at: number;
    /** Le doigt s'est posé sur la bulle du minuteur de l'étape. */
    onTimer: boolean;
  } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelHold = useCallback(() => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHolding(false);
  }, []);
  const runningHere = () => {
    const s = cookSessionStore.get();
    const timer = s && !s.ending ? timerOf(s, s.current) : undefined;
    return (
      !!timer &&
      timer.stoppedAt === undefined &&
      timer.acknowledgedAt === undefined
    );
  };

  /**
   * Les touches qui ne sont pas à la cuisine (D-123) : la zone de l'agent en bas (goutte de retour comprise), les
   * bulles des autres étapes (les toucher y mène), et sur l'écran de fin le noyau et la bulle, qui ont leurs propres
   * gestes. La surface échoue tout de suite : elle ne leur prend pas le toucher.
   */
  const notMine = (x: number, y: number): boolean => {
    const fx = x / scale;
    const fy = (y - originY) / scale;
    if (fy > frameHeight - COOK.agentZone) return true;
    const bubble = onBubble(x, y);
    if (bubble && !bubble.here) return true;
    if (!cookSessionStore.get()?.ending) return false;
    return (
      Math.hypot(fx - DISH.core.x, fy - DISH.core.y) < DISH.core.r ||
      Math.hypot(fx - DISH.meals.x, fy - DISH.meals.y) <
        DISH.meals.r + DISH.meals.travel
    );
  };
  const surface = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .manualActivation(true)
    .onTouchesDown((e, manager) => {
      const t = e.changedTouches[0];
      if (!t || notMine(t.absoluteX, t.absoluteY)) manager.fail();
      else manager.activate();
    })
    .onBegin((e) => {
      const ignored = startsOnSystemEdge(
        e.absoluteX,
        e.absoluteY,
        width,
        height,
        {
          side: COOK.edge,
          bottom: COOK.bottom + insets.bottom,
        },
      );
      const onTimer = !ignored && !!onBubble(e.absoluteX, e.absoluteY)?.here;
      touch.current = { ignored, held: false, at: Date.now(), onTimer };
      if (!onTimer || !runningHere()) return;
      setHolding(true);
      holdTimer.current = setTimeout(() => {
        if (touch.current) touch.current.held = true;
        setHolding(false);
        stop();
      }, GESTURES.holdTimerStop);
    })
    .onUpdate((e) => {
      if (
        holdTimer.current &&
        Math.hypot(e.translationX, e.translationY) > GESTURES.axisLock * scale
      )
        cancelHold();
    })
    .onFinalize((e) => {
      const current = touch.current;
      touch.current = null;
      cancelHold();
      if (!current || current.ignored || current.held) return;
      // Le toucher qui a fait taire une alarme ne fait rien d'autre.
      if (silencedSince(current.at - SILENCE_SLACK_MS)) return;
      const gesture = cookGestureOf(
        e.translationX / scale,
        e.translationY / scale,
      );
      if (gesture === "exit") exit();
      if (gesture === "next") act("next");
      if (gesture === "previous") act("previous");
      if (gesture === "addMinute") act("addMinute");
      // Toucher la bulle de l'étape lance son minuteur ; ailleurs, à droite l'étape suivante, à gauche la précédente,
      // comme des stories (Thomas, 2026-11-27, D-152).
      if (gesture === "tap") {
        if (current.onTimer) act("startTimer");
        else act(e.absoluteX < width / 2 ? "previous" : "next");
      }
    });

  const view = useMemo(
    () => (session ? cookView(session, now, locale, catalog) : null),
    [session, now, locale, catalog],
  );

  // L'agent, en bas, comme sur le plat : parler, écrire, la goutte de retour (D-087, D-112).
  const nameOf = useMemo(
    () => agentNames(locale, catalog, recipes ?? []),
    [locale, catalog, recipes],
  );
  const addToList = useCallback(
    (text: string): (() => void) | null => {
      const typed = resolveTyped(text, catalog);
      if (!typed || isAlreadyListed(items ?? [], typed)) return null;
      const clientId = newClientId();
      writer.create({
        clientId,
        catalogKey: typed.catalogKey,
        text: typed.text,
        aisle: typed.aisle,
        state: "buy",
        color: typed.color,
        quantity: 0,
        isReserve: typed.isReserve,
        why: t("why.typed"),
        source: "told",
      });
      haptic("confirm");
      return () => writer.update(clientId, { removedAt: Date.now() });
    },
    [catalog, items, t, writer],
  );
  const agent = useAgent({
    locale,
    screen: "cook",
    centerRecipe: session?.dish.key ?? null,
    // L'étape en cours part avec chaque phrase (D-127, D-128).
    cooking: () => {
      const s = cookSessionStore.get();
      return s ? cookingContext(s, Date.now()) : null;
    },
    names: nameOf,
    home: (key) =>
      homeTraits({ catalogKey: key, aisle: "grocery" }, catalog).place,
    addLocal: (product) => addToList(product.name[locale]),
    showItems: () => undefined,
    visible: () => false,
  });
  const agentLine = useAgentLine(agent.session);
  const agentMatter = useAgentMatter();

  // Une commande dite (D-128) : l'agent l'a comprise, la cuisine l'exécute comme un geste.
  const [finishNote, setFinishNote] = useState<{
    note: string | null;
    at: number;
  } | null>(null);
  const request = agent.session.cook;
  useEffect(() => {
    if (request?.kind !== "command") return;
    cookDone();
    const current = cookSessionStore.get();
    if (!current) return;
    const outcome = runCookCommand(
      current,
      request.command,
      request.timerTag,
      Date.now(),
    );
    if (outcome.kind === "exit") exit();
    if (outcome.kind === "finish")
      setFinishNote({ note: request.note, at: Date.now() });
    if (outcome.kind === "refused") {
      haptic("stop");
      setShiver((n) => n + 1);
    }
    if (outcome.kind === "session") {
      haptic("take");
      cookSessionStore.set(outcome.session);
    }
  }, [request, exit]);

  // La recette ou une préparation corrigée pendant la cuisine (D-128, D-140) : la séance prend les nouvelles
  // étapes, les minuteurs se recalent.
  useEffect(() => {
    const current = cookSessionStore.get();
    if (!current) return;
    const steps = correctedSteps(current, recipes ?? [], catalog, locale);
    if (steps)
      cookSessionStore.set(applyCorrection(current, steps, Date.now()));
  }, [recipes, catalog, locale]);

  if (!session || !view) return null;
  // Le texte de la cuisine s'écrit sur la lumière de l'heure : l'encre du thème, pas celle du plat (faite pour son
  // noyau), qui disparaissait sur le fond de nuit.
  const ink = THEMES[daylight.theme].ink;
  const ringing = ringingTimers(session, now);
  const score = scoreOf(session, now, locale);
  const current = session.dish.steps[session.current]!;
  const a11y = cookA11y(locale, view, session.current);
  // Le minuteur de l'étape en tête de la colonne, puis ceux des autres étapes (Thomas, 2026-11-27).
  const bubbles: TimerBubble[] = [
    ...(view.stepTimer && !session.ending
      ? [
          {
            id: view.stepTimer.id,
            tag: view.stepTimer.tag,
            left: view.stepTimer.left,
            level: view.stepTimer.level,
            accessibilityLabel: view.stepTimer.text,
            here: {
              ready: view.timer.kind === "ready" || view.timer.kind === "over",
              holding,
              shiver,
            },
          },
        ]
      : []),
    ...view.pills.map((p) => ({
      id: p.id,
      tag: p.tag,
      left: p.left,
      level: p.level,
      accessibilityLabel: t("a11y.cook.pill", { text: p.text }),
    })),
  ];
  bubblesRef.current = bubbles;

  return (
    <View style={styles.root}>
      <CookCanvas
        theme={daylight.theme}
        light={daylight.light}
        aura={[session.dish.colors.aura, session.dish.colors.aura2]}
        ink={ink}
        liquid={session.ending ? null : view.liquid}
        calm={calm}
        width={width}
        height={height}
        originY={originY}
        agentOpen={agent.session.mode !== "idle"}
        thinking={agent.session.mode === "thinking"}
        agentMatter={agentMatter}
      />
      <GestureDetector gesture={surface}>
        <View
          collapsable={false}
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel={a11y.label}
          accessibilityActions={a11y.actions}
          onAccessibilityAction={(e) =>
            act(e.nativeEvent.actionName as CookActionName)
          }
        >
          {session.ending ? null : (
            <CookPage
              scale={scale}
              originY={originY}
              ink={ink}
              calm={calm}
              eyebrow={view.eyebrow}
              delay={view.delay}
              title={view.title}
              heat={view.heat}
              ingredients={view.ingredients}
              startsIn={view.startsIn}
              text={view.text}
              visual={
                <StepVisual
                  visual={current.visual}
                  ink={ink}
                  calm={calm}
                  width={COOK.visual.width * scale}
                  height={COOK.visual.height * scale}
                />
              }
              score={
                <CookScore
                  lanes={score.lanes}
                  now={score.now}
                  start={score.start}
                  ready={score.ready}
                  readyLabel={t("cook.readyAt")}
                  ink={ink}
                  color={session.dish.colors.aura}
                  scale={scale}
                />
              }
              clearTop={columnBottom(bubbles)}
              stepKey={String(session.current)}
            />
          )}
        </View>
      </GestureDetector>
      {session.ending ? (
        <EndScreen
          session={session}
          finishNote={finishNote}
          theme={daylight.theme}
          scale={scale}
          originY={originY}
          width={width}
          height={height}
          calm={calm}
        />
      ) : null}
      <TimerBubbles
        bubbles={bubbles}
        liquid={bodyStops(session.dish.colors).map((stop) => stop.color)}
        aura={session.dish.colors.aura}
        jar={TIMER_BUBBLES.jar[daylight.theme]}
        ink={THEMES[daylight.theme].ink}
        shadow={THEMES[daylight.theme].textShadow}
        scale={scale}
        originY={originY}
        calm={calm}
        place="cook"
        onPress={(id) => {
          const pill = view.pills.find((p) => p.id === id);
          if (pill?.step === null || pill?.step === undefined) return;
          const target = pill.step;
          run((s, at) => goToStep(s, target, at), "take");
        }}
      />
      <CookBand
        theme={daylight.theme}
        scale={scale}
        message={
          agentLine?.text ??
          (ringing.length
            ? t("cook.ready", { tags: ringing.map((r) => r.tag).join(", ") })
            : notice)
        }
        error={agentLine?.error ?? false}
      />
      <AgentLayer
        theme={daylight.theme}
        scale={scale}
        originY={originY}
        frameHeight={frameHeight}
        calm={calm}
        matter={agentMatter}
        state={layerState(agent.session, locale, nameOf, (pending) => ({
          label:
            pending.kind === "product"
              ? nameOf.product(pending.key)
              : nameOf.recipe(pending.key),
          color: ink,
        }))}
        suggestions={[]}
        labels={{
          placeholder: t("agent.placeholder"),
          input: t("a11y.agent.input"),
          undo: t("a11y.undoDrop"),
          answer: (option) => t("a11y.answerDrop", { option }),
          agent: agentA11y(locale).label,
          agentActions: agentA11y(locale).actions,
        }}
        onOpen={agent.open}
        onTapOutside={agent.tapOutside}
        onDraft={agent.setDraft}
        onSubmit={(text) => void agent.submit(text)}
        onPickSuggestion={() => undefined}
        onAnswer={(option) => void agent.submit(option)}
        onYes={() => void agent.confirmYes()}
        onKeep={agent.keep}
        onDetails={agent.holdConfirm}
        onUndo={() => void agent.undo()}
        onTalk={agent.talk}
        onVoice={agent.voice}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
