import { demoRecipes } from "@/features/dish/data/demoRecipes";
import { alarmPlan, ringingTimers, vibratingTimers } from "../logic/alarmPlan";
import {
  acknowledge,
  addMinute,
  goToStep,
  startSession,
  startTimer,
  stopTimer,
} from "../logic/cookSession";

const T0 = 1_000_000_000_000;
const dish = demoRecipes("fr").find((r) => r.key === "honeySoyChicken")!;
const rice = startTimer(startSession(dish, 2, T0), T0)!;
const riceId = rice.timers[0]!.id;
const riceEnd = T0 + dish.steps[0]!.timerSec * 1000;

describe("alarmPlan (D-127, D-148)", () => {
  it("schedules an alarm at the end of each running timer, once", () => {
    expect(alarmPlan(rice, [], T0).schedule).toEqual([
      { id: riceId, at: riceEnd },
    ]);
    expect(alarmPlan(rice, [{ id: riceId, at: riceEnd }], T0)).toEqual({
      schedule: [],
      cancel: [],
    });
  });

  it("reschedules after +1 min, cancels after a stop", () => {
    const longer = addMinute(rice, T0)!;
    expect(alarmPlan(longer, [{ id: riceId, at: riceEnd }], T0)).toEqual({
      schedule: [{ id: riceId, at: riceEnd + 60_000 }],
      cancel: [riceId],
    });
    const stopped = stopTimer(rice, T0 + 1000)!;
    expect(
      alarmPlan(stopped, [{ id: riceId, at: riceEnd }], T0).cancel,
    ).toEqual([riceId]);
  });

  it("schedules two timers in parallel, and cancels everything without a session", () => {
    const both = startTimer(goToStep(rice, 2, T0), T0)!;
    expect(alarmPlan(both, [], T0).schedule).toHaveLength(2);
    expect(alarmPlan(null, [{ id: riceId, at: riceEnd }], T0).cancel).toEqual([
      riceId,
    ]);
  });

  it("rings from its end until touched, and the touched alarm leaves the shade", () => {
    expect(ringingTimers(rice, riceEnd - 1)).toHaveLength(0);
    expect(ringingTimers(rice, riceEnd)).toHaveLength(1);
    const done = acknowledge(rice, riceId, riceEnd + 2000);
    expect(ringingTimers(done, riceEnd + 3000)).toHaveLength(0);
    expect(alarmPlan(done, [], riceEnd + 3000).cancel).toEqual([riceId]);
  });

  it("vibrates ten minutes at most, then only says it is ready", () => {
    const TEN = 10 * 60_000;
    expect(vibratingTimers(rice, riceEnd + TEN - 1, TEN)).toHaveLength(1);
    expect(vibratingTimers(rice, riceEnd + 2 * 60 * 60_000, TEN)).toHaveLength(
      0,
    );
    expect(ringingTimers(rice, riceEnd + 2 * 60 * 60_000)).toHaveLength(1);
  });
});
