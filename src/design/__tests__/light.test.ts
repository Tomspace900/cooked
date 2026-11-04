import { lightAt, momentAt, themeAt } from "../light";
import { DAYLIGHT } from "../tokens";

describe("lightAt", () => {
  it("returns the exact keyframe at a keyframe hour", () => {
    const evening = DAYLIGHT[5]!;
    expect(lightAt(evening.hour)).toEqual({
      top: evening.top,
      bottom: evening.bottom,
      ambient: evening.ambient,
      light: 0,
    });
  });

  it("wraps around midnight onto the night keyframes", () => {
    expect(lightAt(24 + 2)).toEqual(lightAt(2));
  });

  it("interpolates between two keyframes with smoothstep (halfway = halfway)", () => {
    expect(lightAt((8 + 6.5) / 2).light).toBeCloseTo(0.5);
  });

  it("matches the palAt() of the mockups at 19h45, 12h30 and 7h15", () => {
    // Valeurs calculées par palAt() de handoff/maquettes/CopiloteFrigo.dc.html.
    expect(
      [19.75, 12.5, 7.25].map((h) => [
        lightAt(h).top,
        lightAt(h).bottom,
        lightAt(h).ambient,
      ]),
    ).toEqual([
      [
        [25, 17, 16],
        [42, 25, 17],
        [255, 132, 60],
      ],
      [
        [245, 239, 230],
        [235, 218, 193],
        [227, 151, 48],
      ],
      [
        [120, 119, 126],
        [129, 121, 123],
        [170, 142, 169],
      ],
    ]);
  });
});

describe("themeAt", () => {
  it("is milk at 12h30 and night at 19h45 (captures 02 and 01)", () => {
    expect([themeAt(12.5), themeAt(19.75)]).toEqual(["milk", "night"]);
  });
});

describe("momentAt", () => {
  it("maps each range of handoff/docs/03 to its moment", () => {
    expect([2, 8, 12.5, 18, 19.75, 23.5].map(momentAt)).toEqual([
      "night",
      "morning",
      "midday",
      "dusk",
      "evening",
      "night",
    ]);
  });
});
