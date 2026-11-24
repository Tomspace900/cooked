import type { Recipe } from "@/data/recipes";
import {
  durationText,
  recipeDuration,
  recipeEquipment,
  recipeLine,
  recipePortions,
} from "../recipeFacts";

type Step = Recipe["steps"][number];
const step = (over: Partial<Step>): Step => ({
  text: "",
  timerSec: 0,
  timerTag: "",
  plannedStartSec: 0,
  workSec: 60,
  station: "you",
  visual: "bowl",
  heat: "",
  ingredients: [],
  ...over,
});

// Le tiramisu écrit par l'agent sur dev le 2026-11-18 : 15 min de travail, puis 4 h au frigo.
const tiramisu = {
  title: "Tiramisu",
  meals: 4,
  notADish: true,
  steps: [
    step({ plannedStartSec: 0, workSec: 120 }),
    step({ plannedStartSec: 210, workSec: 180, visual: "mixer" }),
    step({ plannedStartSec: 630, workSec: 120, visual: "plate" }),
    step({
      plannedStartSec: 870,
      workSec: 10,
      timerSec: 14400,
      timerTag: "frigo",
      visual: "plate",
    }),
    step({ plannedStartSec: 15280, workSec: 30, visual: "plate" }),
  ],
};
const quiche = {
  title: "Quiche lorraine",
  meals: 3,
  steps: [
    step({ plannedStartSec: 0, workSec: 300, visual: "board" }),
    step({ plannedStartSec: 300, workSec: 600, visual: "pan" }),
    step({
      plannedStartSec: 900,
      workSec: 120,
      timerSec: 2100,
      visual: "oven",
    }),
  ],
};

describe("recipe facts for the band (D-085, D-096)", () => {
  it("writes durations in minutes, then hours", () => {
    expect([
      durationText("fr", 600),
      durationText("fr", 880),
      durationText("fr", 3000),
      durationText("fr", 5400),
      durationText("en", 14400),
    ]).toEqual(["10 min", "15 min", "50 min", "1 h 30", "4 h"]);
  });

  it("sets a wait of more than an hour apart from the work", () => {
    expect([
      recipeDuration("fr", tiramisu),
      recipeDuration("en", tiramisu),
      recipeDuration("fr", quiche),
    ]).toEqual([
      "15 min, puis 4 h d’attente",
      "15 min, then 4 h of waiting",
      "50 min",
    ]);
  });

  it("names only the equipment that is not obvious", () => {
    expect([
      recipeEquipment("fr", tiramisu),
      recipeEquipment("en", quiche),
    ]).toEqual([["batteur"], ["oven"]]);
  });

  it("counts portions for what is not a dish, meals otherwise", () => {
    expect([
      recipePortions("fr", tiramisu),
      recipePortions("en", quiche),
      recipePortions("en", { meals: 1, notADish: true }),
    ]).toEqual(["4 parts", "3 meals", "1 portion"]);
  });

  it("says it all in one line, in French and in English", () => {
    expect([recipeLine("fr", tiramisu), recipeLine("en", quiche)]).toEqual([
      "Tiramisu : 15 min, puis 4 h d’attente. Batteur. 4 parts.",
      "Quiche lorraine: 50 min. Oven. 3 meals.",
    ]);
  });
});
