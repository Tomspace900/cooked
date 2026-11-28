import { demoRecipes } from "@/features/dish/data/demoRecipes";
import {
  acknowledge,
  addMinute,
  applyCorrection,
  type CookSession,
  type CookStep,
  FORGET_AFTER_MS,
  goToStep,
  hasActiveTimer,
  isRinging,
  isStale,
  nextStep,
  previousStep,
  remainingSec,
  resumeTimer,
  sessionSchedule,
  setMeals,
  startSession,
  startTimer,
  stopTimer,
  timerOf,
} from "../cookSession";
import { timerEnd } from "../schedule";

const MIN = 60_000;
const T0 = 1_000_000_000_000;

/** Le poulet miel-soja : riz 20 min, couper, poulet 8 min, laquer 2 min, servir. */
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;

const must = (session: CookSession | null): CookSession => {
  if (!session) throw new Error("refused");
  return session;
};

describe("cookSession (D-122, D-123, D-127, D-128)", () => {
  const started = startSession(dish, 2, T0);

  it("starts on the first step, meals frozen", () => {
    expect(started.current).toBe(0);
    expect(started.meals).toBe(2);
    expect(started.dish.steps).toHaveLength(dish.steps.length);
  });

  it("moves between steps; ← on the last opens the end screen, → leaves it (D-133)", () => {
    const last = goToStep(started, dish.steps.length - 1, T0);
    const ending = must(nextStep(last, T0));
    expect(ending.ending).toBe(true);
    expect(nextStep(ending, T0)).toBeNull();
    const back = must(previousStep(ending, T0));
    expect(back.ending).toBe(false);
    expect(back.current).toBe(dish.steps.length - 1);
    expect(previousStep(started, T0)).toBeNull();
  });

  it("notes when a step without a timer is opened", () => {
    const second = must(nextStep(started, T0 + MIN));
    expect(dish.steps[1]!.timerSec).toBe(0);
    expect(second.entered[1]).toBe(T0 + MIN);
  });

  it("starts the step's timer, refuses a second start and a step without a timer", () => {
    const running = must(startTimer(started, T0));
    expect(timerOf(running, 0)!.durationSec).toBe(dish.steps[0]!.timerSec);
    expect(startTimer(running, T0 + 1000)).toBeNull();
    expect(startTimer(must(nextStep(running, T0)), T0)).toBeNull();
    expect(hasActiveTimer(running)).toBe(true);
  });

  it("+1 min, stop, then the undo drop resumes where it was", () => {
    const running = must(startTimer(started, T0));
    const longer = must(addMinute(running, T0 + MIN));
    expect(timerEnd(timerOf(longer, 0)!)).toBe(
      T0 + (dish.steps[0]!.timerSec + 60) * 1000,
    );
    const stopped = must(stopTimer(longer, T0 + 2 * MIN));
    expect(hasActiveTimer(stopped)).toBe(false);
    expect(addMinute(stopped, T0 + 2 * MIN)).toBeNull();
    const left = remainingSec({ ...timerOf(longer, 0)! }, T0 + 2 * MIN);
    const resumed = must(
      resumeTimer(stopped, timerOf(stopped, 0)!.id, T0 + 2 * MIN + 8000),
    );
    expect(remainingSec(timerOf(resumed, 0)!, T0 + 2 * MIN + 8000)).toBe(left);
  });

  it("corrects the meals of a running session, without touching the times (D-154)", () => {
    const running = must(startTimer(started, T0));
    const three = setMeals(running, 3, T0 + MIN);
    expect(three.meals).toBe(3);
    expect(sessionSchedule(three, T0 + MIN)).toEqual(
      sessionSchedule(running, T0 + MIN),
    );
  });

  it("a stopped timer is cancelled: the plan forgets it, ready does not move back (D-153)", () => {
    const running = must(startTimer(started, T0));
    const stopped = must(stopTimer(running, T0 + 2 * MIN));
    const before = sessionSchedule(running, T0 + 2 * MIN);
    const after = sessionSchedule(stopped, T0 + 2 * MIN);
    // L'étape reste à faire : elle repart de maintenant, sa durée entière devant elle.
    expect(after.starts[0]).toBe(T0 + 2 * MIN);
    expect(after.ready).toBeGreaterThanOrEqual(before.ready);
  });

  it("rings at its end until acknowledged", () => {
    const running = must(startTimer(started, T0));
    const timer = timerOf(running, 0)!;
    const end = timerEnd(timer);
    expect(isRinging(timer, end - 1)).toBe(false);
    expect(isRinging(timer, end)).toBe(true);
    const done = acknowledge(running, timer.id, end + 5000);
    expect(hasActiveTimer(done)).toBe(false);
  });

  it("a correction with the same steps re-times a running timer and keeps the added minute", () => {
    const running = must(addMinute(must(startTimer(started, T0)), T0));
    const steps: CookStep[] = running.dish.steps.map((step, i) =>
      i === 0 ? { ...step, timerSec: 1500 } : step,
    );
    const corrected = applyCorrection(running, steps, T0 + MIN);
    expect(timerEnd(timerOf(corrected, 0)!)).toBe(T0 + (1500 + 60) * 1000);
    expect(sessionSchedule(corrected, T0 + MIN).ends[0]).toBe(T0 + 26 * MIN);
  });

  it("a correction with other steps follows timers by their tag; a vanished step keeps its timer as is", () => {
    const rice = must(startTimer(started, T0));
    const second = goToStep(rice, 2, T0 + MIN);
    const both = must(startTimer(second, T0 + MIN));
    const riceTag = dish.steps[0]!.timerTag;
    // Une étape ajoutée en tête, et le minuteur du poulet disparu.
    const steps: CookStep[] = [
      { ...dish.steps[1]!, text: "Sors tout." },
      { ...dish.steps[0]!, timerSec: 1080 },
      ...dish.steps.slice(1, -1).filter((_, i) => i !== 1),
    ];
    const corrected = applyCorrection(both, steps, T0 + 2 * MIN);
    const riceTimer = corrected.timers.find((t) => t.tag === riceTag)!;
    expect(riceTimer.step).toBe(1);
    expect(riceTimer.durationSec).toBe(1080);
    const orphan = corrected.timers.find((t) => t.tag !== riceTag)!;
    expect(orphan.step).toBeNull();
    expect(timerEnd(orphan)).toBe(T0 + MIN + dish.steps[2]!.timerSec * 1000);
  });

  it("is forgotten after 12 h without a running timer, never with one", () => {
    expect(isStale(started, T0 + FORGET_AFTER_MS - 1)).toBe(false);
    expect(isStale(started, T0 + FORGET_AFTER_MS + 1)).toBe(true);
    const running = must(startTimer(started, T0));
    expect(isStale(running, T0 + FORGET_AFTER_MS + 1)).toBe(false);
  });

  it("refuses a dish change while a timer runs (D-122): hasActiveTimer", () => {
    expect(hasActiveTimer(started)).toBe(false);
    expect(hasActiveTimer(must(startTimer(started, T0)))).toBe(true);
  });
});
