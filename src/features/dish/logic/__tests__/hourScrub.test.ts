import { DISH } from "@/design/tokens";
import {
  clockText,
  glideHour,
  nudgeHour,
  returnDue,
  scrubHour,
} from "../hourScrub";

describe("hour scrub (D-058)", () => {
  it("turns a drag into hours: 26 px per hour, later to the right, by steps of 5 min", () => {
    expect(
      [
        scrubHour(19, 26 * -6.5),
        scrubHour(19, 13),
        scrubHour(19.75, 3),
        scrubHour(23, 26 * 2),
      ].map(clockText),
    ).toEqual(["12:30", "19:30", "19:50", "01:00"]);
  });

  it("goes back by itself after 30 s without a touch", () => {
    const touched = 1_000_000;
    expect([
      returnDue(touched, touched + DISH.scrub.returnMs - 1),
      returnDue(touched, touched + DISH.scrub.returnMs),
    ]).toEqual([false, true]);
  });

  it("glides back by the shortest way around the clock", () => {
    expect([
      glideHour(12.5, 19, 0),
      glideHour(12.5, 19, 1),
      glideHour(23, 1, 0.5),
      glideHour(1, 23, 0.5),
    ]).toEqual([12.5, 19, 0, 0]);
  });

  it("moves by half an hour for TalkBack, around midnight too", () => {
    expect([nudgeHour(23.75, 1), nudgeHour(0.25, -1)]).toEqual([0.25, 23.75]);
  });

  it("writes the time", () => {
    expect([clockText(19.75), clockText(8), clockText(23.999)]).toEqual([
      "19:45",
      "08:00",
      "00:00",
    ]);
  });
});
