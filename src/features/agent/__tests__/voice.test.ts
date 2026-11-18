import { VOICE } from "@/design/tokens";
import {
  VOICE_IDLE,
  type VoiceEffect,
  type VoiceEvent,
  type VoiceState,
  voiceStep,
} from "../logic/voice";

/** Joue une suite d'événements ; rend l'état final et tous les effets, dans l'ordre. */
function play(
  events: VoiceEvent[],
  online = true,
): { state: VoiceState; effects: VoiceEffect[] } {
  return events.reduce(
    (acc, event) => {
      const step = voiceStep(acc.state, event, online);
      return { state: step.state, effects: [...acc.effects, ...step.effects] };
    },
    { state: VOICE_IDLE, effects: [] as VoiceEffect[] },
  );
}

const down = (at: number, inside = true): VoiceEvent => ({
  kind: "down",
  at,
  inside,
});
const up = (at: number): VoiceEvent => ({ kind: "up", at });
const tick = (at: number): VoiceEvent => ({ kind: "tick", at });
const move = (at: number, inside: boolean): VoiceEvent => ({
  kind: "move",
  at,
  inside,
});
const voice = (at: number): VoiceEvent => ({ kind: "voice", at });

describe("voice gesture on the agent (D-087, D-095)", () => {
  it("listens at once, and a short touch writes instead (Thomas, 2026-11-18)", () => {
    expect([
      play([down(0)]).effects,
      play([down(0), tick(100), up(200)]).effects,
    ]).toEqual([["listen"], ["listen", "drop", "write"]]);
  });

  it("sends on a release before 1 s", () => {
    expect(
      play([down(0), tick(VOICE.holdMs), voice(500), up(800)]).effects,
    ).toEqual(["listen", "held", "send"]);
  });

  it("goes hands-free after 1 s, then ends on the silence once the finger is up", () => {
    const { state, effects } = play([
      down(0),
      tick(VOICE.holdMs),
      voice(600),
      tick(VOICE.handsFreeMs),
      voice(1200),
      up(1400),
      voice(2000),
      tick(2000 + VOICE.endSilenceMs - 10),
      tick(2000 + VOICE.endSilenceMs),
    ]);
    expect([state.kind, effects]).toEqual([
      "idle",
      ["listen", "held", "handsFree", "send"],
    ]);
  });

  it("sends at once a hands-free release after 0.55 s of silence", () => {
    expect(
      play([
        down(0),
        tick(VOICE.holdMs),
        voice(500),
        tick(VOICE.handsFreeMs),
        up(500 + VOICE.releaseSilenceMs),
      ]).effects,
    ).toEqual(["listen", "held", "handsFree", "send"]);
  });

  it("does not count the time outside the bubble towards hands-free", () => {
    const { state } = play([
      down(0),
      tick(VOICE.holdMs),
      move(400, false),
      tick(VOICE.handsFreeMs + 200),
    ]);
    expect(state.kind).toBe("listening");
  });

  it("cancels on a release outside the bubble", () => {
    expect(
      play([down(0), tick(VOICE.holdMs), voice(450), move(500, false), up(700)])
        .effects,
    ).toEqual(["listen", "held", "outside", "cancel"]);
  });

  it("cancels hands-free on a touch outside, sends on a touch of the bubble", () => {
    const handsFree = [
      down(0),
      tick(VOICE.holdMs),
      voice(450),
      tick(VOICE.handsFreeMs),
      voice(1050),
      up(1100),
    ];
    expect([
      play([...handsFree, down(1300, false)]).effects,
      play([...handsFree, down(1300, true)]).effects,
    ]).toEqual([
      ["listen", "held", "handsFree", "cancel"],
      ["listen", "held", "handsFree", "send"],
    ]);
  });

  it("sends nothing when nothing was heard", () => {
    expect(play([down(0), tick(VOICE.holdMs), up(800)]).effects).toEqual([
      "listen",
      "held",
      "silentCancel",
    ]);
  });

  it("refuses offline once the hold is recognized, a touch still writes", () => {
    expect([
      play([down(0), tick(VOICE.holdMs), up(900)], false).effects,
      play([down(0), up(150)], false).effects,
    ]).toEqual([["refuse"], ["write"]]);
  });
});
