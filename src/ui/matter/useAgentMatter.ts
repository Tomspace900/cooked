import { useMemo } from "react";
import { type SharedValue, useSharedValue } from "react-native-reanimated";
import { MATTER } from "@/design/tokens";
import type { AgentDropsFrame } from "./agentMatter";

/**
 * Les gouttes de l'agent partagées entre leurs zones tactiles (React Native) et la toile qui les dessine dans le
 * gluant : la goutte de retour (`undo`, sa taille) et la goutte de confirmation (`confirm`, en px du cadre 390 ;
 * `s` = 0 quand il n'y en a pas).
 */
export type AgentMatter = {
  undo: SharedValue<number>;
  confirm: {
    x: SharedValue<number>;
    y: SharedValue<number>;
    s: SharedValue<number>;
    broken: SharedValue<number>;
    color: SharedValue<string>;
  };
};

export function useAgentMatter(): AgentMatter {
  const undo = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const s = useSharedValue(0);
  const broken = useSharedValue(0);
  const color = useSharedValue<string>(MATTER.white);
  return useMemo(
    () => ({ undo, confirm: { x, y, s, broken, color } }),
    [undo, x, y, s, broken, color],
  );
}

/** Ce que la toile lit à chaque image. */
export function readDrops(matter: AgentMatter): AgentDropsFrame {
  "worklet";
  const c = matter.confirm;
  return {
    undo: matter.undo.value,
    confirm:
      c.s.value > 0
        ? {
            x: c.x.value,
            y: c.y.value,
            s: c.s.value,
            broken: c.broken.value,
            color: c.color.value,
          }
        : null,
  };
}
