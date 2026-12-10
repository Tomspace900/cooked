import { DEMO_ITEMS, type DemoItem } from "@/features/fridge/data/demoItems";
import { DAY_MS } from "./fieldItems";
import type { Row, Why } from "./rows";

/** Produit du catalogue de chaque bulle de la démo. */
const CATALOG_KEY: Record<string, string> = {
  cream: "thickCream",
  mozzarella: "mozzarella",
  parmesan: "parmesan",
  eggs: "eggs",
  butter: "butter",
  yogurt: "yogurt",
  milk: "milk",
  chicken: "chicken",
  ham: "ham",
  steak: "steak",
  zucchini: "zucchini",
  tomatoes: "tomatoes",
  sweetPotato: "sweetPotato",
  apples: "apples",
  lemons: "lemons",
  rice: "rice",
  noodles: "noodles",
  soy: "soy",
  pasta: "pasta",
  oil: "oil",
  mushrooms: "mushrooms",
  leeks: "leeks",
  onions: "onions",
  bananas: "bananas",
  garlic: "garlic",
  pastry: "pastry",
  mozzarella2: "mozzarella",
  thickCream: "thickCream",
  sausages: "sausages",
  bacon: "bacon",
  lentils: "lentils",
  coconutMilk: "coconutMilk",
  pastaPack: "pasta",
  flour: "flour",
  laundry: "laundry",
  tissues: "tissues",
  paperTowels: "paperTowels",
  toiletPaper: "toiletPaper",
  dishSoap: "dishSoap",
  tiramisuCocoa: "cocoa",
};

/** La dernière course de la démo, et ce qui a été dit, quelques jours avant `now`. */
const SHOPPED_DAYS_AGO = 3;
const TOLD_DAYS_AGO = 1;

function whyOf(b: DemoItem, now: number): Why {
  const days = b.why === "shopping" ? SHOPPED_DAYS_AGO : TOLD_DAYS_AGO;
  return {
    source: b.why,
    at: now - days * DAY_MS,
    ...(b.recipe ? { recipe: b.recipe } : {}),
  };
}

/**
 * Chez toi et la liste de démo du `dev` (D-034) : les 40 bulles de la Phase 0, une ligne par produit (D-164). Un
 * produit à la fois chez toi et sur la liste (la mozzarella, la crème, les pâtes) n'a qu'une ligne, aux deux parties.
 * Les échéances partent de `now` ; le pourquoi est structuré, chaque téléphone en fait sa phrase (D-167).
 */
export function buildDemoRows(now: number): Row[] {
  const rows = new Map<string, Row>();
  DEMO_ITEMS.forEach((b) => {
    const catalogKey = CATALOG_KEY[b.key] ?? b.key;
    const row = rows.get(catalogKey) ?? { catalogKey };
    const why = whyOf(b, now);
    if (b.state === "have" && !row.home)
      row.home = {
        quantity: b.quantity,
        expiresAt: now + b.daysLeft * DAY_MS,
        since: why.at,
        why,
        updatedAt: now,
      };
    if (b.state !== "have" && !row.list)
      row.list = { state: b.state, why, updatedAt: now };
    rows.set(catalogKey, row);
  });
  return [...rows.values()];
}
