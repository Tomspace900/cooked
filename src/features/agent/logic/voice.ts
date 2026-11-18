import { VOICE } from "@/design/tokens";

/**
 * Le geste de la voix sur l'agent (D-087, D-095), en machine d'états pure, testée en Jest :
 * - l'écoute part dès l'appui (Thomas, 2026-11-18 : les 380 ms d'attente se sentaient) ; relâché avant 380 ms sans
 *   rien dire, c'est un toucher : l'écoute s'efface et l'écriture s'ouvre ; relâcher avant 1 s envoie ;
 * - tenu 1 s (le temps hors de la bulle ne compte pas) = mains libres : on peut relâcher, il écoute jusqu'au
 *   silence (1,3 s, doigt levé) ou jusqu'à ce qu'on touche la bulle ; relâcher après 0,55 s de silence envoie ;
 * - annuler : doigt posé, sortir de la bulle et relâcher ; en mains libres, toucher en dehors ;
 * - rien d'entendu : rien ne part ;
 * - hors ligne : le refus tombe quand le maintien est reconnu.
 */
export type VoiceState =
  | { kind: "idle" }
  | { kind: "pressing"; downAt: number }
  /** Hors ligne : le refus est tombé, on attend que le doigt se lève. */
  | { kind: "refused" }
  | {
      kind: "listening";
      downAt: number;
      /** Le maintien est reconnu (sa vibration est partie). */
      held: boolean;
      /** Le temps passé dans la bulle depuis l'appui, jusqu'à `since`. */
      insideMs: number;
      since: number;
      inside: boolean;
      heard: boolean;
      voiceAt: number;
    }
  | {
      kind: "handsFree";
      fingerDown: boolean;
      inside: boolean;
      heard: boolean;
      voiceAt: number;
      upAt: number | null;
    };

export type VoiceEvent =
  | { kind: "down"; at: number; inside: boolean }
  | { kind: "move"; at: number; inside: boolean }
  | { kind: "up"; at: number }
  | { kind: "tick"; at: number }
  /** Des mots reconnus arrivent : on parle. */
  | { kind: "voice"; at: number };

/** Ce que l'écran fait de chaque pas. */
export type VoiceEffect =
  | "write"
  /** Le maintien est reconnu : la vibration d'écoute (l'écoute, elle, est partie à l'appui). */
  | "held"
  /** L'écoute s'efface sans bruit (un toucher bref). */
  | "drop"
  | "listen"
  | "refuse"
  | "handsFree"
  | "outside"
  | "inside"
  | "send"
  | "cancel"
  | "silentCancel";

export const VOICE_IDLE: VoiceState = { kind: "idle" };

type Step = { state: VoiceState; effects: VoiceEffect[] };
const stay = (state: VoiceState): Step => ({ state, effects: [] });

/** La fin d'une écoute : envoyer ce qui a été dit, ou rien si rien n'a été entendu. */
const finish = (heard: boolean): Step => ({
  state: VOICE_IDLE,
  effects: [heard ? "send" : "silentCancel"],
});

export function voiceStep(
  state: VoiceState,
  event: VoiceEvent,
  online: boolean,
): Step {
  switch (state.kind) {
    case "idle":
      if (event.kind !== "down" || !event.inside) return stay(state);
      // Hors ligne, on attend de savoir si c'est un toucher (écrire) ou un maintien (refusé).
      if (!online) return stay({ kind: "pressing", downAt: event.at });
      return {
        state: {
          kind: "listening",
          downAt: event.at,
          held: false,
          insideMs: 0,
          since: event.at,
          inside: true,
          heard: false,
          voiceAt: event.at,
        },
        effects: ["listen"],
      };

    case "pressing":
      if (event.kind === "up") return { state: VOICE_IDLE, effects: ["write"] };
      if (event.kind === "tick" && event.at - state.downAt >= VOICE.holdMs)
        return { state: { kind: "refused" }, effects: ["refuse"] };
      return stay(state);

    case "refused":
      return event.kind === "up" ? stay(VOICE_IDLE) : stay(state);

    case "listening": {
      const insideMs =
        state.insideMs + (state.inside ? event.at - state.since : 0);
      if (event.kind === "voice")
        return stay({ ...state, heard: true, voiceAt: event.at });
      if (event.kind === "move" && event.inside !== state.inside)
        return {
          state: { ...state, insideMs, since: event.at, inside: event.inside },
          effects: [event.inside ? "inside" : "outside"],
        };
      if (event.kind === "up") {
        if (!state.heard && event.at - state.downAt < VOICE.holdMs)
          return { state: VOICE_IDLE, effects: ["drop", "write"] };
        return state.inside
          ? finish(state.heard)
          : { state: VOICE_IDLE, effects: ["cancel"] };
      }
      if (
        event.kind === "tick" &&
        !state.held &&
        event.at - state.downAt >= VOICE.holdMs
      )
        return { state: { ...state, held: true }, effects: ["held"] };
      if (
        event.kind === "tick" &&
        state.inside &&
        insideMs >= VOICE.handsFreeMs
      )
        return {
          state: {
            kind: "handsFree",
            fingerDown: true,
            inside: true,
            heard: state.heard,
            voiceAt: state.voiceAt,
            upAt: null,
          },
          effects: ["handsFree"],
        };
      return stay(state);
    }

    case "handsFree": {
      if (event.kind === "voice")
        return stay({ ...state, heard: true, voiceAt: event.at });
      if (
        event.kind === "move" &&
        state.fingerDown &&
        event.inside !== state.inside
      )
        return {
          state: { ...state, inside: event.inside },
          effects: [event.inside ? "inside" : "outside"],
        };
      if (event.kind === "up") {
        if (!state.fingerDown) return stay(state);
        if (!state.inside) return { state: VOICE_IDLE, effects: ["cancel"] };
        if (state.heard && event.at - state.voiceAt >= VOICE.releaseSilenceMs)
          return finish(true);
        return stay({ ...state, fingerDown: false, upAt: event.at });
      }
      // Doigt levé : toucher la bulle envoie, toucher en dehors annule.
      if (event.kind === "down" && !state.fingerDown)
        return event.inside
          ? finish(state.heard)
          : { state: VOICE_IDLE, effects: ["cancel"] };
      if (event.kind === "tick" && !state.fingerDown && state.upAt !== null) {
        const quietSince = Math.max(state.voiceAt, state.upAt);
        if (event.at - quietSince >= VOICE.endSilenceMs)
          return finish(state.heard);
      }
      return stay(state);
    }
  }
}
