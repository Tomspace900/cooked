import { type PlanStep, schedule } from "../schedule";

const MIN = 60_000;
const T0 = 1_000_000_000_000;

/** Le riz (20 min, au rice cooker), couper (5 min), le poulet (8 min à 12 min), servir (2 min à 20 min). */
const STEPS: PlanStep[] = [
  { plannedStartSec: 0, workSec: 60, timerSec: 1200 },
  { plannedStartSec: 60, workSec: 300, timerSec: 0 },
  { plannedStartSec: 720, workSec: 60, timerSec: 480 },
  { plannedStartSec: 1200, workSec: 120, timerSec: 0 },
];
const PLANNED_READY = T0 + 22 * MIN;

describe("schedule (handoff/docs/07 §1)", () => {
  it("1. nothing started: ready is the planned time", () => {
    const plan = schedule(STEPS, T0, {}, {}, 0, T0);
    expect(plan.ready).toBe(PLANNED_READY);
    expect(plan.delay).toBe(0);
  });

  it("2. the first timer started 2 min late: everything slides by 2 min", () => {
    const plan = schedule(
      STEPS,
      T0,
      { 0: { start: T0 + 2 * MIN, durationSec: 1200, addedSec: 0 } },
      {},
      0,
      T0 + 2 * MIN,
    );
    expect(plan.starts).toEqual([
      T0 + 2 * MIN,
      T0 + 3 * MIN,
      T0 + 14 * MIN,
      T0 + 22 * MIN,
    ]);
    expect(plan.delay).toBe(2 * MIN);
  });

  it("3. +1 min on the critical path moves ready; off it, nothing changes", () => {
    // Le riz finit à 20 min, le poulet (lancé à 10 min) à 18 min.
    const steps: PlanStep[] = [
      { plannedStartSec: 0, workSec: 60, timerSec: 1200 },
      { plannedStartSec: 600, workSec: 60, timerSec: 480 },
    ];
    const rice = { start: T0, durationSec: 1200, addedSec: 0 };
    const chicken = { start: T0 + 10 * MIN, durationSec: 480, addedSec: 0 };
    const at = (riceAdded: number, chickenAdded: number) =>
      schedule(
        steps,
        T0,
        {
          0: { ...rice, addedSec: riceAdded },
          1: { ...chicken, addedSec: chickenAdded },
        },
        {},
        1,
        T0 + 10 * MIN,
      ).ready;
    expect(at(0, 0)).toBe(T0 + 20 * MIN);
    expect(at(60, 0)).toBe(T0 + 21 * MIN);
    expect(at(0, 60)).toBe(T0 + 20 * MIN);
  });

  it("4. the current step opened early starts now, which can catch up a delay", () => {
    const plan = schedule(STEPS, T0, {}, { 1: T0 + 30_000 }, 1, T0 + 30_000);
    expect(plan.starts[1]).toBe(T0 + 30_000);
    expect(plan.starts[2]).toBe(T0 + 11.5 * MIN);
  });

  it("5. a stopped timer: its start still counts, its end is the stop", () => {
    const plan = schedule(
      STEPS,
      T0,
      {
        0: {
          start: T0 + MIN,
          durationSec: 1200,
          addedSec: 0,
          stoppedAt: T0 + 5 * MIN,
        },
      },
      {},
      0,
      T0 + 5 * MIN,
    );
    expect(plan.starts[0]).toBe(T0 + MIN);
    expect(plan.ends[0]).toBe(T0 + 5 * MIN);
    // Couper n'a pas commencé : pas avant maintenant, et la suite hérite du retard.
    expect(plan.starts[1]).toBe(T0 + 5 * MIN);
    expect(plan.starts[2]).toBe(T0 + 16 * MIN);
  });

  it("8. a session resumed long after: what has not started starts now, never in the past", () => {
    const late = T0 + 60 * MIN;
    const plan = schedule(
      STEPS,
      T0,
      {
        0: {
          start: T0,
          durationSec: 1200,
          addedSec: 0,
          stoppedAt: T0 + 3 * MIN,
        },
      },
      {},
      2,
      late,
    );
    expect(plan.starts[2]).toBe(late);
    expect(plan.starts[3]).toBeGreaterThanOrEqual(late);
    expect(plan.ready).toBeGreaterThan(late);
  });

  it("6. a duration corrected after +1 min keeps the added minute", () => {
    const plan = schedule(
      STEPS,
      T0,
      { 0: { start: T0, durationSec: 1500, addedSec: 60 } },
      {},
      0,
      T0,
    );
    expect(plan.ends[0]).toBe(T0 + 26 * MIN);
    expect(plan.ready).toBe(T0 + 26 * MIN);
  });

  it("7. two timers in parallel on two stations: ready is the later one", () => {
    const plan = schedule(
      STEPS,
      T0,
      {
        0: { start: T0, durationSec: 1200, addedSec: 0 },
        2: { start: T0 + 12 * MIN, durationSec: 1200, addedSec: 0 },
      },
      {},
      2,
      T0 + 12 * MIN,
    );
    expect(plan.ready).toBe(T0 + 32 * MIN);
  });
});
