import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState, useWindowDimensions } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";
import {
  type SharedValue,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { GESTURES, PHYSICS } from "@/design/tokens";
import { useDeviceMotion } from "./motion/MotionProvider";
import {
  absorbMood,
  beginTouch,
  createStage,
  type DishEvent,
  type DishStage,
  endTouch,
  isStageSettled,
  moveTouch,
  openCooking,
  openPortal,
  pushCore,
  type SceneBlob,
  setScene,
  shiverCore,
  stepStage,
  unlockStage,
} from "./physics/dishStage";

export type DishStageOptions = {
  /** Mouvement réduit : rien ne respire, les ressorts arrivent sans osciller. */
  calm: boolean;
  /** Échelle dp par px du cadre 390, et origine du cadre dans la vue (dp). */
  scale: number;
  originY: number;
  /** Hauteur visible, en px du cadre. */
  height: number;
  onEvents: (events: DishEvent[]) => void;
};

export type DishStageController = {
  stage: SharedValue<DishStage>;
  /** Incrémenté à chaque image : c'est lui qui déclenche le redessin Skia. */
  frame: SharedValue<number>;
  clock: SharedValue<number>;
  /** Ouverture du portail (0..1), pour effacer les textes posés sur la toile (`PortalFade`). */
  portal: SharedValue<number>;
  gesture: ReturnType<typeof usePanGesture>;
  shiver: () => void;
  /** Équivalents TalkBack : pousser le noyau, faire entrer une humeur. */
  push: (key: string) => void;
  absorb: (key: string) => void;
  /** Toucher le point de chez toi (TalkBack) : le portail s'ouvre. */
  openSeed: () => void;
  /** La cuisine s'ouvre : le noyau éclate en portail. */
  openCook: () => void;
  /** De retour sur le plat : les gestes reprennent. */
  unlock: () => void;
  /** Un minuteur tourne : changer de plat est refusé (D-122). */
  setLocked: (locked: boolean) => void;
};

const SETTLE_GRACE_MS = 1000;

/**
 * Fait vivre la matière du plat sur le thread UI.
 *
 * Exception d'architecture : comme `useField`, la scène vit dans un SharedValue muté en place par des worklets ;
 * React ne pose qu'une nouvelle scène quand le deck change et ne reçoit que des événements discrets.
 */
export function useDishStage(
  scene: readonly SceneBlob[],
  options: DishStageOptions,
): DishStageController {
  const stage = useSharedValue<DishStage>(createStage(options.height));
  const frame = useSharedValue(0);
  const clock = useSharedValue(0);
  const portal = useSharedValue(0);
  const settledFor = useSharedValue(0);
  const calm = useSharedValue(options.calm);
  const { jolt } = useDeviceMotion();

  const optionsRef = useRef(options);
  optionsRef.current = options;
  const emit = useCallback(
    (events: DishEvent[]) => optionsRef.current.onEvents(events),
    [],
  );
  const pauseRef = useRef<() => void>(() => undefined);
  const pause = useCallback(() => pauseRef.current(), []);

  const loop = useFrameCallback((info) => {
    "worklet";
    const dt = info.timeSincePreviousFrame ?? PHYSICS.frameMs;
    const s = stage.value;
    s.calm = calm.value;
    const energy = stepStage(s, dt, Date.now(), jolt.value);
    const opening = s.seed.open ? s.seed.portal : 0;
    if (portal.value !== opening) portal.value = opening;
    if (s.events.length) {
      const events = s.events.slice();
      s.events.length = 0;
      scheduleOnRN(emit, events);
    }
    // La matière vit en continu (D-040) ; en mouvement réduit, elle s'arrête une fois posée.
    const settled = isStageSettled(s, energy);
    settledFor.value = settled ? settledFor.value + dt : 0;
    if (calm.value && settledFor.value > SETTLE_GRACE_MS) {
      scheduleOnRN(pause);
      return;
    }
    clock.value += calm.value ? 0 : dt;
    frame.value += 1;
  }, true);

  const focused = useRef(true);
  const setActive = useCallback(
    (active: boolean) => {
      if (active) settledFor.value = 0;
      loop.setActive(active);
    },
    [loop, settledFor],
  );
  pauseRef.current = () => loop.setActive(false);
  const wake = useCallback(() => {
    if (focused.current && AppState.currentState === "active") setActive(true);
  }, [setActive]);

  useEffect(() => {
    calm.value = options.calm;
    wake();
  }, [options.calm, calm, wake]);

  useEffect(() => {
    stage.value.height = options.height;
  }, [options.height, stage]);

  useEffect(() => {
    wake();
    scheduleOnUI(() => {
      "worklet";
      setScene(stage.value, scene);
    });
  }, [scene, stage, wake]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active" && focused.current),
    );
    return () => sub.remove();
  }, [setActive]);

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
      if (e.absoluteY >= systemBar) {
        stage.value.pointer.mode = "none";
        return;
      }
      beginTouch(
        stage.value,
        e.x / scale,
        (e.y - originY) / scale,
        Date.now(),
        GESTURES.minTouchDp / 2 / scale,
      );
    },
    onUpdate: (e) => {
      "worklet";
      moveTouch(stage.value, e.x / scale, (e.y - originY) / scale, Date.now());
    },
    onFinalize: (e) => {
      "worklet";
      endTouch(stage.value, e.x / scale, (e.y - originY) / scale, Date.now());
    },
  });

  const shiver = useCallback(() => {
    wake();
    scheduleOnUI(() => {
      "worklet";
      shiverCore(stage.value);
    });
  }, [stage, wake]);

  const push = useCallback(
    (key: string) => {
      wake();
      scheduleOnUI(() => {
        "worklet";
        pushCore(stage.value, key, 1);
      });
    },
    [stage, wake],
  );

  const absorb = useCallback(
    (key: string) => {
      wake();
      scheduleOnUI(() => {
        "worklet";
        absorbMood(stage.value, key);
      });
    },
    [stage, wake],
  );

  const openSeed = useCallback(() => {
    wake();
    scheduleOnUI(() => {
      "worklet";
      openPortal(stage.value);
    });
  }, [stage, wake]);

  const openCook = useCallback(() => {
    wake();
    scheduleOnUI(() => {
      "worklet";
      openCooking(stage.value);
    });
  }, [stage, wake]);

  const unlock = useCallback(() => {
    wake();
    scheduleOnUI(() => {
      "worklet";
      unlockStage(stage.value);
    });
  }, [stage, wake]);

  const setLocked = useCallback(
    (locked: boolean) => {
      scheduleOnUI(() => {
        "worklet";
        stage.value.locked = locked;
      });
    },
    [stage],
  );

  return {
    stage,
    frame,
    clock,
    portal,
    gesture,
    shiver,
    push,
    absorb,
    openSeed,
    openCook,
    unlock,
    setLocked,
  };
}
