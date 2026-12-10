import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { AppState, useWindowDimensions } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";
import {
  type SharedValue,
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import {
  type AisleId,
  FRAME,
  GESTURES,
  PHYSICS,
  type PlaceId,
} from "@/design/tokens";
import { useDeviceMotion } from "./motion/MotionProvider";
import {
  applyFromAgent,
  bringHome,
  createField,
  type Field,
  type FieldEvent,
  type FieldItem,
  fromAgent,
  goToPage,
  hitBubble,
  hitGhost,
  holdBubble,
  inAgent,
  type Page,
  placeTo,
  recatTo,
  releaseBubble,
  removeBubble,
  restBlocker,
  reviveGhost,
  sendToYou,
  stepField,
  tapBubble,
  voidDrag,
} from "./physics/field";
import {
  closeNavPortal,
  dragNavSeed,
  hitNavSeed,
  openNavPortal,
  releaseNavSeed,
} from "./physics/navSeed";

type Sample = { x: number; y: number; t: number };
type PointerMode =
  | "none"
  | "bubble"
  | "ghost"
  | "field"
  | "pager"
  | "pull"
  | "seed";
type Pointer = {
  mode: PointerMode;
  index: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  baseOffset: number;
  downAt: number;
  moved: boolean;
  held: boolean;
  samples: Sample[];
};

/**
 * Instantané d'une bulle vivante, des deux pages : pour le bandeau et la couche TalkBack. x est dans la bande des
 * deux pages (magasin = +390) ; à l'écran, retirer la page × 390.
 */
export type BubbleSnapshot = FieldItem & {
  index: number;
  x: number;
  y: number;
  r: number;
};

/**
 * Équivalents TalkBack des gestes : toucher, maintenir, enlever (lancer de côté), amener vers toi (vers l'agent)
 * et déposer sur un autre tas : d'un autre rayon au magasin, d'un autre endroit chez toi (D-162).
 */
export type A11yAction =
  | "tap"
  | "hold"
  | "finish"
  | "toYou"
  | `recat:${AisleId}`
  | `place:${PlaceId}`;

/** Un événement du champ, enrichi de ce que le thread JS doit savoir de la bulle pour en parler. */
export type FieldNotice = {
  kind: FieldEvent["kind"];
  bubble: FieldItem | null;
  aisle?: FieldItem["aisle"];
  place?: PlaceId;
  page?: Page;
  count?: number;
  /** Rachat : la clé de la bulle de verre vide créée. */
  spawnedKey?: string;
};

export type IdleMode = "motion" | "always" | "never";

export type FieldOptions = {
  page: Page;
  /** Mouvement réduit (useReducedMotion). */
  calm: boolean;
  /**
   * Boucles décoratives quand le champ est posé : `always` par défaut (la matière vit toujours, D-023 levée),
   * `motion` = seulement quand le téléphone bouge (ancien D-023), `never` pour les mesures de chauffe.
   */
  idle: IdleMode;
  /**
   * Banc de chauffe : quand le champ est posé et que les boucles décoratives tournent, une image sur `restEvery`
   * est dessinée (2 = 60 images/s sur l'écran à 120 Hz) ; tout geste ou mouvement rend la pleine cadence.
   */
  restEvery: number;
  /** Banc de chauffe : le champ publie à chaque image ce qui l'empêche d'être posé et son énergie. */
  trace: boolean;
  /** Échelle dp par px du cadre 390, et origine du cadre dans la vue (dp). */
  scale: number;
  originY: number;
  /** Hauteur visible du champ, en px du cadre (l'agent est en bas). */
  height: number;
  onEvents: (notices: FieldNotice[], page: Page) => void;
  onHoldStart: () => void;
  /** Toucher l'agent (écrire), ou le vide (refermer la saisie). */
  onAgentTap: () => void;
  onVoidTap: () => void;
  onLeave: () => void;
  onSnapshot: (bubbles: BubbleSnapshot[]) => void;
};

export type FieldController = {
  field: SharedValue<Field>;
  /** Incrémenté à chaque image dessinée : c'est lui qui déclenche le redessin Skia. */
  frame: SharedValue<number>;
  clock: SharedValue<number>;
  /** Le champ est posé (rien ne bouge sous le doigt ni dans la physique) : lu par le banc de chauffe. */
  resting: SharedValue<boolean>;
  /** Ce qui empêche le champ d'être posé (vide s'il l'est), pour le banc de chauffe. */
  blocker: SharedValue<string>;
  /** Énergie moyenne des bulles à la dernière image (repos sous `PHYSICS.restEnergy`), pour le banc de chauffe. */
  energy: SharedValue<number>;
  /** Banc de chauffe : images enregistrées par la toile (elle l'incrémente si on le lui passe). */
  draws: SharedValue<number>;
  hold: SharedValue<{ index: number; progress: number }>;
  /** Ouverture du portail vers le plat (0..1), pour effacer le bandeau (`PortalFade`). */
  portal: SharedValue<number>;
  gesture: ReturnType<typeof usePanGesture>;
  /** Équivalents TalkBack des gestes. */
  act: (index: number, action: A11yAction) => void;
  revive: () => void;
  setPage: (page: Page) => void;
  /** Une bulle naît de l'agent (ajout au clavier). */
  fromAgent: (item: FieldItem) => void;
  /** L'agent chez toi nomme un produit de la liste : sa bulle (`key`) se range chez toi (D-069). */
  bringHome: (key: string, item: FieldItem) => void;
  /** Ce que l'agent a changé à un item : la bulle change, part, arrive ou se dissout (D-080, D-082). */
  applyFromAgent: (key: string, item: FieldItem | null) => void;
  /** L'agent réfléchit : son souffle s'accélère, sa lumière tournoie (D-088). */
  setAgentThinking: (thinking: boolean) => void;
  /** L'agent écoute : son bord ondule avec la voix, le champ reste éveillé (D-087). */
  setAgentListening: (listening: boolean) => void;
  /** L'agent écoute : il reste gonflé tant que la saisie est ouverte. */
  setAgentOpen: (open: boolean) => void;
  leave: () => void;
  /** Toucher le point du plat (TalkBack) : le portail s'ouvre. */
  openSeed: () => void;
  /** De retour sur l'écran : le portail se referme, les gestes reprennent. */
  unlock: () => void;
};

const SETTLE_GRACE_MS = 1000;
const NO_HOLD = { index: -1, progress: 0 };
const NO_JOLT = { x: 0, y: 0 };

/**
 * Fait vivre le champ de bulles sur le thread UI.
 *
 * Exception d'architecture : l'état du champ vit dans un SharedValue muté en place par des worklets
 * (pas d'état React par image, CLAUDE.md §4). React ne reçoit que des événements discrets (`onEvents`).
 */
export function useField(
  items: readonly FieldItem[],
  options: FieldOptions,
): FieldController {
  const initial = useMemo(
    () => createField(items, options.page, options.height),
    [items, options.page, options.height],
  );
  const field = useSharedValue<Field>(initial);
  const frame = useSharedValue(0);
  const clock = useSharedValue(0);
  const settledFor = useSharedValue(0);
  const resting = useSharedValue(false);
  const blocker = useSharedValue("");
  const lastEnergy = useSharedValue(0);
  const trace = useSharedValue(options.trace);
  const draws = useSharedValue(0);
  const restTick = useSharedValue(0);
  const restEvery = useSharedValue(options.restEvery);
  const hold = useSharedValue(NO_HOLD);
  const portal = useSharedValue(0);
  const calm = useSharedValue(options.calm);
  const idle = useSharedValue<IdleMode>(options.idle);
  const motion = useDeviceMotion();
  const pauseAsked = useSharedValue(false);
  const snapshotWanted = useSharedValue(true);
  const pointer = useSharedValue<Pointer>({
    mode: "none",
    index: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    baseOffset: 0,
    downAt: 0,
    moved: false,
    held: false,
    samples: [],
  });

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const emit = useCallback(
    (notices: FieldNotice[], page: Page) =>
      optionsRef.current.onEvents(notices, page),
    [],
  );
  const holdStart = useCallback(() => optionsRef.current.onHoldStart(), []);
  const agentTap = useCallback(() => optionsRef.current.onAgentTap(), []);
  const voidTap = useCallback(() => optionsRef.current.onVoidTap(), []);
  const leaveNow = useCallback(() => optionsRef.current.onLeave(), []);
  const snapshot = useCallback(
    (bubbles: BubbleSnapshot[]) => optionsRef.current.onSnapshot(bubbles),
    [],
  );

  // Défini avant la boucle : un worklet capture ses dépendances à sa création.
  const pauseRef = useRef<() => void>(() => undefined);
  const pause = useCallback(() => pauseRef.current(), []);

  const loop = useFrameCallback((info) => {
    "worklet";
    const dt = info.timeSincePreviousFrame ?? PHYSICS.frameMs;
    const p = pointer.value;
    const f = field.value;
    f.calm = calm.value;
    f.jolt = idle.value === "never" ? NO_JOLT : motion.jolt.value;
    const energy = stepField(f, dt);
    const opening = f.seed.open ? f.seed.portal : 0;
    if (portal.value !== opening) portal.value = opening;

    if (p.mode === "bubble" && !p.moved && !p.held) {
      const elapsed = Date.now() - p.downAt;
      const progress =
        (elapsed - GESTURES.holdRingDelay) /
        (GESTURES.holdBubble - GESTURES.holdRingDelay);
      if (elapsed >= GESTURES.holdBubble) {
        p.held = true;
        hold.value = NO_HOLD;
        holdBubble(f, p.index);
      } else if (progress > 0) {
        if (hold.value.index < 0) scheduleOnRN(holdStart);
        hold.value = { index: p.index, progress };
      }
    }

    if (f.events.length) {
      const notices: FieldNotice[] = f.events.map((e) => {
        if (e.kind === "page")
          return { kind: e.kind, bubble: null, page: e.page };
        if (e.kind === "stowed")
          return { kind: e.kind, bubble: null, count: e.count };
        if (e.kind === "seedLift" || e.kind === "portal")
          return { kind: e.kind, bubble: null };
        const b = f.bubbles[e.index];
        const bubble: FieldItem | null = b
          ? {
              key: b.key,
              catalogKey: b.catalogKey,
              aisle: b.aisle,
              place: b.place,
              staple: b.staple,
              state: b.state,
              color: b.color,
              quantity: b.quantity,
              daysLeft: b.daysLeft,
              shelfDays: b.shelfDays,
              isReserve: b.isReserve,
            }
          : null;
        if (e.kind === "recat")
          return { kind: e.kind, bubble, aisle: e.aisle, page: e.page };
        if (e.kind === "placed")
          return { kind: e.kind, bubble, place: e.place };
        if (e.kind === "rebuy")
          return {
            kind: e.kind,
            bubble,
            spawnedKey: f.bubbles[e.spawned]?.key,
          };
        return { kind: e.kind, bubble };
      });
      f.events.length = 0;
      scheduleOnRN(emit, notices, f.page);
    }

    const blocked = p.mode === "none" ? restBlocker(f, energy) : "pointer";
    const settled = blocked === "";
    if (trace.value) {
      if (blocker.value !== blocked) blocker.value = blocked;
      lastEnergy.value = energy;
    }
    settledFor.value = settled ? settledFor.value + dt : 0;
    const animateLoops =
      !calm.value &&
      (idle.value === "always" ||
        (idle.value === "motion" && motion.awake.value));
    if (
      !animateLoops &&
      settledFor.value > SETTLE_GRACE_MS &&
      !pauseAsked.value
    ) {
      pauseAsked.value = true;
      scheduleOnRN(pause);
    }
    if (settled && snapshotWanted.value) {
      snapshotWanted.value = false;
      const shot: BubbleSnapshot[] = [];
      f.bubbles.forEach((b, index) => {
        // Les deux pages : le bandeau parle de la page affichée même juste après un changement de page.
        if (b.dead || b.pop > 0 || b.thrown || b.toYou) return;
        shot.push({ ...b, index, x: b.x, y: b.y, r: b.r });
      });
      scheduleOnRN(snapshot, shot);
    }
    if (!settled) snapshotWanted.value = true;

    if (resting.value !== settled) resting.value = settled;
    if (!settled || animateLoops) {
      clock.value += dt;
      // Posé : l'horloge avance à chaque image, mais une image sur `restEvery` seulement est redessinée.
      restTick.value = settled ? restTick.value + 1 : 0;
      if (restTick.value % restEvery.value === 0) frame.value += 1;
    }
  }, true);

  const focused = useRef(true);
  /** Toute reprise remet le compteur de repos à zéro, pour que la prochaine pause soit bien redemandée. */
  const setActive = useCallback(
    (active: boolean) => {
      if (active) {
        settledFor.value = 0;
        pauseAsked.value = false;
      }
      loop.setActive(active);
    },
    [loop, settledFor, pauseAsked],
  );
  pauseRef.current = () => loop.setActive(false);
  const wake = useCallback(() => setActive(true), [setActive]);

  // Pause : quand plus rien ne bouge (si les boucles décoratives sont coupées) et quand l'app passe en arrière-plan.
  useEffect(() => {
    calm.value = options.calm;
    idle.value = options.idle;
    restEvery.value = Math.max(1, options.restEvery);
    setActive(true);
  }, [
    options.calm,
    options.idle,
    options.restEvery,
    calm,
    idle,
    restEvery,
    setActive,
  ]);

  // Le téléphone se remet à bouger : la matière se réveille (si l'écran est affiché).
  const wakeOnMotion = useCallback(() => {
    if (focused.current) setActive(true);
  }, [setActive]);
  useAnimatedReaction(
    () => motion.awake.value,
    (moving, wasMoving) => {
      if (moving && !wasMoving) scheduleOnRN(wakeOnMotion);
    },
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active" && focused.current),
    );
    return () => sub.remove();
  }, [setActive]);

  // Écran sans focus (un autre écran par-dessus) : la boucle d'images s'arrête.
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setActive(true);
      return () => {
        focused.current = false;
        setActive(false);
      };
    }, [setActive]),
  );

  const scale = options.scale;
  const originY = options.originY;
  // La barre des gestes d'Android est au système : une touche qui y commence n'est pas à la matière (D-180).
  const systemBar = useWindowDimensions().height - useSafeAreaInsets().bottom;

  const gesture = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      "worklet";
      scheduleOnRN(wake);
      const x = e.x / scale;
      const y = (e.y - originY) / scale;
      const f = field.value;
      const p = pointer.value;
      const fx = x - f.offset;
      const minRadius = GESTURES.minTouchDp / 2 / scale;
      p.startX = x;
      p.startY = y;
      p.moved = false;
      p.held = false;
      p.downAt = Date.now();
      p.samples = [{ x, y, t: p.downAt }];
      p.baseOffset = f.offset;
      if (f.seed.open || e.absoluteY >= systemBar) {
        p.mode = "none";
        return;
      }
      // Le point est fixe à l'écran, au-dessus des deux pages.
      if (hitNavSeed(x, y, minRadius)) {
        p.mode = "seed";
        return;
      }
      if (hitGhost(f, fx, y, minRadius)) {
        p.mode = "ghost";
        return;
      }
      const index = hitBubble(f, fx, y, minRadius);
      if (index >= 0) {
        const b = f.bubbles[index]!;
        p.mode = "bubble";
        p.index = index;
        p.originX = b.x;
        p.originY = b.y;
        return;
      }
      p.mode = "field";
    },
    onUpdate: (e) => {
      "worklet";
      const x = e.x / scale;
      const y = (e.y - originY) / scale;
      const f = field.value;
      const p = pointer.value;
      const dx = x - p.startX;
      const dy = y - p.startY;
      p.samples.push({ x, y, t: Date.now() });
      if (p.samples.length > GESTURES.velocitySamples) p.samples.shift();

      if (p.mode === "bubble") {
        if (p.held) return;
        const b = f.bubbles[p.index];
        if (!b) return;
        if (p.moved || Math.hypot(dx, dy) > GESTURES.dragStart) {
          if (!p.moved) f.events.push({ kind: "lifted", index: p.index });
          p.moved = true;
          hold.value = NO_HOLD;
          b.dragged = true;
          b.x = p.originX + dx;
          b.y = p.originY + dy;
          const over = inAgent(f, b.x, b.y);
          if (over && !f.agent.hover)
            f.events.push({ kind: "near", index: p.index });
          f.agent.hover = over;
        }
        return;
      }
      if (p.mode === "ghost") {
        if (Math.hypot(dx, dy) > GESTURES.tapMaxMove) p.moved = true;
        return;
      }
      if (p.mode === "seed") {
        if (!p.moved && Math.hypot(dx, dy) <= GESTURES.dragStart) return;
        p.moved = true;
        if (dragNavSeed(f.seed, dx, dy)) f.events.push({ kind: "seedLift" });
        return;
      }
      if (p.mode === "field") {
        const drag = voidDrag(dx, dy);
        if (drag === "pager") f.pagerDragging = true;
        if (drag === "pull") f.pullDragging = true;
        if (drag) p.mode = drag;
      }
      if (p.mode === "pager") {
        let o = p.baseOffset + dx;
        if (o > 0) o *= GESTURES.pagerRubber;
        if (o < -FRAME.width)
          o = -FRAME.width + (o + FRAME.width) * GESTURES.pagerRubber;
        f.offset = o;
      }
      if (p.mode === "pull") f.pull = Math.max(0, dy);
    },
    onFinalize: (e) => {
      "worklet";
      const x = e.x / scale;
      const y = (e.y - originY) / scale;
      const f = field.value;
      const p = pointer.value;
      const mode = p.mode;
      p.mode = "none";
      hold.value = NO_HOLD;
      f.agent.hover = false;
      const first = p.samples[0] ?? { x, y, t: Date.now() };
      const dt = Math.max(1, Date.now() - first.t);
      const vx = (x - first.x) / dt;
      const vy = (y - first.y) / dt;

      if (mode === "ghost") {
        if (!p.moved) reviveGhost(f);
        return;
      }
      if (mode === "seed") {
        const tap = !p.moved && Date.now() - p.downAt < GESTURES.tapMaxMs;
        if (releaseNavSeed(f.seed, tap)) f.events.push({ kind: "portal" });
        return;
      }
      if (mode === "bubble") {
        const b = f.bubbles[p.index];
        if (!b) return;
        b.dragged = false;
        if (p.held) return;
        if (!p.moved) {
          if (Date.now() - p.downAt < GESTURES.tapMaxMs) tapBubble(f, p.index);
          return;
        }
        releaseBubble(f, p.index, vx, vy, p.originX, p.originY);
        return;
      }
      if (mode === "pager") {
        f.pagerDragging = false;
        const dx = x - p.startX;
        let page: Page = f.page;
        if (dx < -GESTURES.pagerDistance || vx < -GESTURES.pagerSpeed) page = 1;
        if (dx > GESTURES.pagerDistance || vx > GESTURES.pagerSpeed) page = 0;
        goToPage(f, page);
        return;
      }
      if (mode === "field") {
        const tap =
          Math.hypot(x - p.startX, y - p.startY) < GESTURES.tapMaxMove &&
          Date.now() - p.downAt < GESTURES.tapMaxMs;
        if (tap)
          scheduleOnRN(
            inAgent(f, p.startX - f.offset, p.startY) ? agentTap : voidTap,
          );
        return;
      }
      if (mode === "pull") {
        f.pullDragging = false;
        const dy = y - p.startY;
        if (dy > GESTURES.pullBackDistance || vy > GESTURES.pullBackSpeed) {
          f.leaving = true;
          scheduleOnRN(leaveNow);
        }
      }
    },
  });

  const act = useCallback(
    (index: number, action: A11yAction) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        const f = field.value;
        const b = f.bubbles[index];
        if (!b) return;
        if (action === "tap") tapBubble(f, index);
        if (action === "hold") holdBubble(f, index);
        if (action === "finish") removeBubble(f, index, b.x, b.y, true);
        if (action === "toYou") sendToYou(f, index, 0, 0, b.x, b.y);
        if (action.startsWith("recat:"))
          recatTo(f, index, action.slice("recat:".length) as AisleId);
        if (action.startsWith("place:"))
          placeTo(f, index, action.slice("place:".length) as PlaceId);
      });
    },
    [field, setActive],
  );

  const revive = useCallback(() => {
    setActive(true);
    scheduleOnUI(() => {
      "worklet";
      reviveGhost(field.value);
    });
  }, [field, setActive]);

  const setPage = useCallback(
    (page: Page) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        goToPage(field.value, page);
      });
    },
    [field, setActive],
  );

  const leave = useCallback(() => {
    setActive(true);
    scheduleOnUI(() => {
      "worklet";
      field.value.leaving = true;
    });
  }, [field, setActive]);

  const openSeed = useCallback(() => {
    setActive(true);
    scheduleOnUI(() => {
      "worklet";
      const f = field.value;
      if (openNavPortal(f.seed)) f.events.push({ kind: "portal" });
    });
  }, [field, setActive]);

  const unlock = useCallback(() => {
    scheduleOnUI(() => {
      "worklet";
      closeNavPortal(field.value.seed);
    });
  }, [field]);

  const fromAgentItem = useCallback(
    (item: FieldItem) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        fromAgent(field.value, item);
      });
    },
    [field, setActive],
  );

  const bringHomeItem = useCallback(
    (key: string, item: FieldItem) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        bringHome(field.value, key, item);
      });
    },
    [field, setActive],
  );

  const applyAgentItem = useCallback(
    (key: string, item: FieldItem | null) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        applyFromAgent(field.value, key, item);
      });
    },
    [field, setActive],
  );

  const setAgentThinking = useCallback(
    (thinking: boolean) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        field.value.agent.thinking = thinking;
      });
    },
    [field, setActive],
  );

  const setAgentListening = useCallback(
    (listening: boolean) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        field.value.agent.listening = listening;
      });
    },
    [field, setActive],
  );

  const setAgentOpen = useCallback(
    (open: boolean) => {
      setActive(true);
      scheduleOnUI(() => {
        "worklet";
        field.value.agent.open = open;
      });
    },
    [field, setActive],
  );

  return {
    field,
    frame,
    clock,
    resting,
    blocker,
    energy: lastEnergy,
    draws,
    hold,
    portal,
    gesture,
    act,
    revive,
    setPage,
    leave,
    fromAgent: fromAgentItem,
    bringHome: bringHomeItem,
    applyFromAgent: applyAgentItem,
    setAgentThinking,
    setAgentListening,
    setAgentOpen,
    openSeed,
    unlock,
  };
}
