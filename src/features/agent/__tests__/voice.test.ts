import { VOICE } from "@/design/tokens";
import {
  audioHeard,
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

  it("drops a touch taken back by the system without a sound: nothing opens, nothing is sent (D-180)", () => {
    const cancel = (at: number): VoiceEvent => ({ kind: "cancel", at });
    const handsFree = [
      down(0),
      tick(VOICE.holdMs),
      voice(450),
      tick(VOICE.handsFreeMs),
      voice(1050),
      up(1100),
    ];
    expect([
      play([down(0), cancel(120)]),
      play([down(0), tick(VOICE.holdMs), cancel(700)]),
      play([...handsFree, cancel(1200)]),
      play([down(0), cancel(120)], false),
      play([cancel(0)]),
    ]).toEqual([
      { state: VOICE_IDLE, effects: ["listen", "drop"] },
      { state: VOICE_IDLE, effects: ["listen", "held", "drop"] },
      {
        state: VOICE_IDLE,
        effects: ["listen", "held", "handsFree", "drop"],
      },
      { state: VOICE_IDLE, effects: [] },
      { state: VOICE_IDLE, effects: [] },
    ]);
  });

  it("sends the recording after a hold, even before any word shows up", () => {
    expect(play([down(0), tick(VOICE.holdMs), up(800)]).effects).toEqual([
      "listen",
      "held",
      "send",
    ]);
  });

  it("finds a voice in the recording, not in silence or a click (D-095)", () => {
    const wav = (amplitude: (i: number) => number, seconds: number) => {
      const samples = 16000 * seconds;
      const bytes = Array.from({ length: 44 + samples * 2 }, () => 0);
      Array.from({ length: samples }).forEach((_, i) => {
        const v = Math.round(amplitude(i)) & 0xffff;
        bytes[44 + i * 2] = v & 0xff;
        bytes[45 + i * 2] = v >> 8;
      });
      return String.fromCharCode(...bytes);
    };
    const same = (data: string) => data;
    const speech = wav((i) => 4000 * Math.sin(i / 5), 1);
    const quiet = wav((i) => 150 * Math.sin(i / 3), 1);
    const click = wav((i) => (i < 1600 ? 8000 * Math.sin(i / 5) : 50), 1);
    expect([
      audioHeard(speech, same),
      audioHeard(quiet, same),
      audioHeard(click, same),
    ]).toEqual([true, false, false]);
  });

  it("refuses offline once the hold is recognized, a touch still writes", () => {
    expect([
      play([down(0), tick(VOICE.holdMs), up(900)], false).effects,
      play([down(0), up(150)], false).effects,
    ]).toEqual([["refuse"], ["write"]]);
  });
});
