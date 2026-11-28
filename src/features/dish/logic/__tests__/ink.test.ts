import { DISH } from "@/design/tokens";
import { bodyStops, titleInk } from "../ink";

const core = (colors: string[]) => ({
  aura: "#E39A16",
  aura2: "#A86A08",
  ink: "#2A1205",
  gradients: [
    {
      x: 0.4,
      y: 0.4,
      stops: colors.map((color, i) => ({ color, at: i / (colors.length - 1) })),
    },
  ],
});

describe("titleInk (Thomas, 2026-11-26)", () => {
  it("writes white on a coloured core, like a butter chicken", () => {
    expect(titleInk(core(["#FFF4D2", "#F29A2E", "#D9651A", "#A83814"]))).toBe(
      DISH.titleInk.light,
    );
  });

  it("keeps a dark ink on a light core, like creamy pasta", () => {
    expect(titleInk(core(["#FFFFFF", "#FBF1DC", "#F1E2BE", "#E3CC98"]))).toBe(
      DISH.titleInk.dark,
    );
  });
});

/** Les pâtes aux tomates rôties : deux reflets blancs qui s'effacent, posés sur un corps rouge. */
const roastTomato = {
  aura: "#E5354A",
  aura2: "#FFD9C4",
  ink: "#2A0710",
  gradients: [
    {
      x: 0.66,
      y: 0.28,
      stops: [
        { color: "#FFFBF2", at: 0 },
        { color: "#FFF3E6", at: 0.15 },
        { color: "rgba(255, 243, 230, 0)", at: 0.33 },
      ],
    },
    {
      x: 0.3,
      y: 0.62,
      stops: [
        { color: "#FFF1E8", at: 0 },
        { color: "rgba(255, 241, 232, 0)", at: 0.2 },
      ],
    },
    {
      x: 0.46,
      y: 0.46,
      stops: [
        { color: "#FF9483", at: 0 },
        { color: "#E5354A", at: 0.42 },
        { color: "#9C0F2B", at: 0.8 },
        { color: "#5E0718", at: 1 },
      ],
    },
  ],
};

describe("bodyStops (Thomas, 2026-11-28)", () => {
  it("skips the white highlights that fade out, and finds the red body", () => {
    expect(bodyStops(roastTomato).map((s) => s.color)).toEqual([
      "#FF9483",
      "#E5354A",
      "#9C0F2B",
      "#5E0718",
    ]);
    expect(titleInk(roastTomato)).toBe(DISH.titleInk.light);
  });

  it("keeps the top layer when it is opaque", () => {
    const one = core(["#FFF4D2", "#F29A2E", "#D9651A"]);
    expect(bodyStops(one)).toBe(one.gradients[0]!.stops);
  });
});
