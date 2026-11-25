import { type FinishDraft, finishProblems } from "../finish";

const leftover: NonNullable<FinishDraft["leftover"]> = {
  key: "coconutCurryChickenLeftover",
  kind: "dish",
  role: "base",
  nameFr: "Restes de poulet curry-coco",
  nameEn: "Coconut curry chicken leftovers",
  color: "#E39A16",
  shelfLifeDays: 2,
  reheat: {
    textFr: "Micro-ondes 2 min 30, remue à mi-chemin.",
    textEn: "Microwave 2 min 30, stir halfway.",
    timerSec: 150,
    tagFr: "micro-ondes",
    tagEn: "microwave",
    station: "you",
    visual: "plate",
    heatFr: "",
    heatEn: "",
  },
};
const draft: FinishDraft = {
  stock: [
    { product: "chicken", finished: true, level: null },
    { product: "rice", finished: false, level: 0.6 },
  ],
  leftover,
  summary: "Poulet fini, un peu moins de riz.",
};
const atHome = new Set(["chicken", "rice", "coconutMilk"]);

describe("finishProblems (D-125, D-133, D-141)", () => {
  it("accepts a finished item, a lower one and a whole-dish leftover", () => {
    expect(finishProblems(draft, atHome, 1)).toEqual([]);
  });

  it("refuses an item not at home, a level outside 0..1, and missing leftovers", () => {
    expect(
      finishProblems(
        {
          ...draft,
          stock: [
            { product: "truffle", finished: true, level: null },
            { product: "rice", finished: false, level: 1.4 },
          ],
          leftover: null,
        },
        atHome,
        1,
      ),
    ).toEqual([
      "stock: truffle is not at home",
      "stock: rice needs a level from 0 to 1",
      "leftover is missing",
    ]);
  });

  it("refuses a leftover with a bad color, or a reheat timer without its name", () => {
    expect(
      finishProblems(
        {
          ...draft,
          leftover: {
            ...leftover,
            color: "orange",
            reheat: { ...leftover.reheat, tagFr: "" },
          },
        },
        atHome,
        1,
      ),
    ).toEqual([
      "leftover.color is not #rrggbb",
      "leftover.reheat needs a tag exactly when it has a timer",
    ]);
  });
});
