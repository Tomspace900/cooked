import { parseHour } from "../params";

describe("parseHour", () => {
  it("reads the mockup formats and decimal hours, and ignores the rest", () => {
    expect(
      ["19h45", "8h", "12.5", "auto", "25", undefined].map(parseHour),
    ).toEqual([19.75, 8, 12.5, undefined, undefined, undefined]);
  });
});
