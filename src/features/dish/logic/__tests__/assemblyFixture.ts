import type { Product } from "@/data/products";
import { CATALOG } from "@/features/fridge/__tests__/catalogFixture";

type Prep = NonNullable<Product["preps"]>[number];

/** Une préparation d'une étape, au poste et au minuteur donnés. */
function prep(
  key: string,
  name: string,
  timerSec: number,
  station: Prep["steps"][number]["station"],
  moods: Prep["moods"] = [],
): Prep {
  return {
    key,
    name: { fr: name, en: name },
    quantity: 1,
    unit: "unit",
    moods,
    ingredients: [],
    steps: [
      {
        text: { fr: `Cuire ${name}`, en: `Cook ${name}` },
        timerSec,
        timerTag: { fr: name, en: name },
        plannedStartSec: 0,
        workSec: 60,
        station,
        visual: station === "pot" ? "pot" : "pan",
        heat: { fr: "", en: "" },
        ingredients: [],
      },
    ],
  };
}

const extra = (
  key: string,
  name: string,
  color: string,
  fields: Partial<Product>,
): Product => ({
  key,
  aisle: "meat",
  place: "fridge",
  color,
  name: { fr: name, en: name },
  keywords: { fr: [], en: [] },
  updatedAt: 0,
  ...fields,
});

/**
 * Le catalogue des tests d'assemblage (D-137, D-144, D-145) : le poisson pané et le steak sont des bases, le riz et
 * les patates (purée, sautées) des féculents, les courgettes un légume léger, les œufs une garniture.
 */
export const COOKING: Product[] = [
  ...CATALOG.filter(
    (p) => !["rice", "potatoes", "zucchini", "eggs", "steak"].includes(p.key),
  ),
  extra("fishFingers", "Poisson pané", "#E0A84A", {
    role: "base",
    preps: [prep("panFried", "Poisson pané", 480, "pan")],
    pairsWith: ["potatoes", "rice", "pasta", "zucchini"],
  }),
  extra("steak", "Steak", "#C8574A", {
    role: "base",
    preps: [prep("panFried", "Steak", 360, "pan")],
    pairsWith: ["pasta", "rice", "potatoes", "zucchini", "eggs"],
  }),
  extra("rice", "Riz", "#EFE6CF", {
    aisle: "grocery",
    staple: true,
    isReserve: true,
    role: "starch",
    preps: [prep("cooker", "Riz", 1200, "riceCooker")],
  }),
  extra("potatoes", "Pommes de terre", "#D9B57A", {
    aisle: "produce",
    role: "starch",
    preps: [
      prep("mashed", "Purée", 1500, "pot", ["indulgent"]),
      prep("sauteed", "Patates sautées", 1500, "pan"),
    ],
  }),
  extra("zucchini", "Courgettes", "#9FCB72", {
    aisle: "produce",
    role: "vegetable",
    preps: [prep("panFried", "Courgettes", 600, "pan", ["light"])],
  }),
  extra("eggs", "Œufs", "#F4C95D", {
    aisle: "dairy",
    role: "topping",
    preps: [prep("fried", "Œuf au plat", 240, "pan")],
  }),
].map((p) =>
  p.key === "pasta"
    ? {
        ...p,
        role: "starch" as const,
        preps: [prep("boiled", "Pâtes", 600, "pot")],
      }
    : p,
);
