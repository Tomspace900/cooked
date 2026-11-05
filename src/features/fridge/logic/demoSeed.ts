import type { NewItem } from "@/data/items";
import { BENCH_ITEMS } from "@/features/bench/data/benchItems";
import {
  type Locale,
  type MessageKey,
  type MessageParams,
  translate,
} from "@/i18n/translate";
import { DAY_MS } from "./fieldItems";

/** Produit du catalogue de chaque bulle du banc ; `null` : absent du catalogue, gardé en texte (l'huile). */
const CATALOG_KEY: Record<string, string | null> = {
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
  penne: "penne",
  oil: null,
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
  pennePack: "penne",
  flour: "flour",
  laundry: "laundry",
  tissues: "tissues",
  paperTowels: "paperTowels",
  toiletPaper: "toiletPaper",
  dishSoap: "dishSoap",
  tiramisuCocoa: "cocoa",
};

const SOURCE_OF: Record<string, NewItem["source"]> = {
  "why.shopping": "shopping",
  "why.boughtToday": "shopping",
  "why.told": "told",
  "why.estimated": "estimated",
  "why.habit": "habit",
  "why.reserve": "habit",
  "why.recipe": "recipe",
};

/**
 * Le frigo et la liste de démo du `dev` (D-034) : les 40 bulles de l'écran-banc, aux sources déjà mises à jour.
 * Les phrases sont écrites une fois dans la langue du téléphone qui joue la démo (D-033) ; les échéances partent
 * de `now`.
 */
export function buildDemoItems(
  locale: Locale,
  now: number,
  newId: () => string,
): NewItem[] {
  return BENCH_ITEMS.map((b) => {
    const params: MessageParams = { ...b.whyParams };
    if (typeof params.recipe === "string")
      params.recipe = translate(
        locale,
        `recipe.${params.recipe}` as MessageKey,
      );
    const catalogKey = CATALOG_KEY[b.key] ?? undefined;
    return {
      clientId: newId(),
      catalogKey,
      text: catalogKey
        ? undefined
        : translate(locale, `product.${b.key}` as MessageKey),
      aisle: b.aisle,
      state: b.state,
      color: b.color,
      quantity: b.quantity,
      isReserve: b.isReserve,
      expiresAt: b.state === "have" ? now + b.daysLeft * DAY_MS : undefined,
      why: translate(locale, b.why, params),
      source: SOURCE_OF[b.why] ?? "estimated",
    };
  });
}
