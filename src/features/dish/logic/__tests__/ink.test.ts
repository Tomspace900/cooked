import { DISH } from "@/design/tokens";
import { titleInk } from "../ink";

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
