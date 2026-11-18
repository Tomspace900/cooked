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
    color: SharedValue<string>;
  };
  /** Le voile du fond, de 0 à 1 (D-093). */
  veil: SharedValue<number>;
  /** 1 pendant l'écoute : seul ce moment laisse la voix faire onduler l'agent. */
  listen: SharedValue<number>;
};

export function useAgentMatter(): AgentMatter {
  const undo = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const s = useSharedValue(0);
  const veil = useSharedValue(0);
  const listen = useSharedValue(0);
  const color = useSharedValue<string>(MATTER.white);
  return useMemo(
    () => ({ undo, confirm: { x, y, s, color }, veil, listen }),
    [undo, x, y, s, color, veil, listen],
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
            color: c.color.value,
          }
        : null,
  };
}
