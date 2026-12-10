import { VOICE } from "@/design/tokens";

/**
 * Le geste de la voix sur l'agent (D-087, D-095), en machine d'états pure, testée en Jest :
 * - l'écoute part dès l'appui (Thomas, 2026-11-18 : les 380 ms d'attente se sentaient) ; relâché avant 380 ms sans
 *   rien dire, c'est un toucher : l'écoute s'efface et l'écriture s'ouvre ; relâcher avant 1 s envoie ;
 * - tenu 1 s (le temps hors de la bulle ne compte pas) = mains libres : on peut relâcher, il écoute jusqu'au
 *   silence (1,3 s, doigt levé) ou jusqu'à ce qu'on touche la bulle ; relâcher après 0,55 s de silence envoie ;
 * - annuler : doigt posé, sortir de la bulle et relâcher ; en mains libres, toucher en dehors ;
 * - rien d'entendu : rien ne part ;
 * - un toucher repris par le système (retour à l'accueil, multitâche) ou l'app qui passe en arrière-plan : tout
 *   s'efface sans bruit, ni écriture, ni envoi, ni vibration ; l'écoute partie est jetée (D-180) ;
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
  | { kind: "voice"; at: number }
  /** Le système a repris le toucher, ou l'app passe en arrière-plan (D-180). */
  | { kind: "cancel"; at: number };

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
  | "cancel";

export const VOICE_IDLE: VoiceState = { kind: "idle" };

type Step = { state: VoiceState; effects: VoiceEffect[] };
const stay = (state: VoiceState): Step => ({ state, effects: [] });

/**
 * La fin d'une écoute : l'enregistrement part. Les mots et les niveaux du téléphone arrivent souvent trop tard
 * pour savoir si l'on a parlé ; c'est le fichier audio lui-même qui le dit (`audioHeard`) : rien d'entendu, rien
 * ne part (D-095).
 */
const finish = (): Step => ({ state: VOICE_IDLE, effects: ["send"] });

export function voiceStep(
  state: VoiceState,
  event: VoiceEvent,
  online: boolean,
): Step {
  // Repris par le système : l'écoute partie s'efface sans bruit, un appui hors ligne n'ouvre rien (D-180).
  if (event.kind === "cancel")
    return state.kind === "listening" || state.kind === "handsFree"
      ? { state: VOICE_IDLE, effects: ["drop"] }
      : stay(VOICE_IDLE);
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
          ? finish()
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
          return finish();
        return stay({ ...state, fingerDown: false, upAt: event.at });
      }
      // Doigt levé : toucher la bulle envoie, toucher en dehors annule.
      if (event.kind === "down" && !state.fingerDown)
        return event.inside
          ? finish()
          : { state: VOICE_IDLE, effects: ["cancel"] };
      if (event.kind === "tick" && !state.fingerDown && state.upAt !== null) {
        const quietSince = Math.max(state.voiceAt, state.upAt);
        if (event.at - quietSince >= VOICE.endSilenceMs) return finish();
      }
      return stay(state);
    }
  }
}

/** Un morceau de 100 ms à 16 kHz. */
const FRAME_SAMPLES = 1600;
/** Le niveau (RMS, sur 32 768) au-dessus duquel un morceau contient de la voix : le silence d'une pièce est sous 50, une voix à un mètre du Pixel vers 300 (mesuré le 2026-11-19). */
const SPEECH_RMS = 200;
/** Au moins ce nombre de morceaux parlés : un claquement ne compte pas. */
const SPEECH_FRAMES = 3;
const WAV_HEADER = 44;

/**
 * Le niveau (RMS) de chaque morceau de 100 ms d'un enregistrement WAV (PCM 16 bits, mono, 16 kHz). `decode`
 * transforme le base64 en octets (`atob` sur le téléphone).
 */
export function audioLevels(
  base64: string,
  decode: (data: string) => string,
): number[] {
  const bytes = decode(base64);
  const samples = Math.floor((bytes.length - WAV_HEADER) / 2);
  const frames = Math.floor(samples / FRAME_SAMPLES);
  const sample = (i: number) => {
    const at = WAV_HEADER + i * 2;
    const value = bytes.charCodeAt(at) | (bytes.charCodeAt(at + 1) << 8);
    return value >= 0x8000 ? value - 0x10000 : value;
  };
  // Exception au style : une boucle `for` sur les échantillons, des centaines de milliers pour une phrase.
  return Array.from({ length: frames }, (_, f) => {
    let sum = 0;
    for (let i = 0; i < FRAME_SAMPLES; i += 4) {
      const v = sample(f * FRAME_SAMPLES + i);
      sum += v * v;
    }
    return Math.sqrt(sum / (FRAME_SAMPLES / 4));
  });
}

/** L'enregistrement contient-il de la voix ? Fonction pure, testée en Jest. */
export function audioHeard(
  base64: string,
  decode: (data: string) => string,
): boolean {
  return (
    audioLevels(base64, decode).filter((level) => level > SPEECH_RMS).length >=
    SPEECH_FRAMES
  );
}
