import {
  applyWrites,
  dayAt,
  isDeletion,
  itemWritesFor,
  type PlanContext,
  type PlanItem,
  type PlanProduct,
  pendingOf,
  reexpire,
  undoStep,
} from "../plan";
import type { AgentAction } from "../schemas";
import { draftProblems, productFromDraft, renamed } from "../tools";

// Mercredi 18 novembre 2026, midi à Paris.
const NOW = Date.UTC(2026, 10, 18, 11);
const DAY = 24 * 60 * 60 * 1000;

const product = (
  key: string,
  over: Partial<PlanProduct> = {},
): PlanProduct => ({
  key,
  aisle: "dairy",
  color: "#EFDDB8",
  name: { fr: key, en: key },
  ...over,
});
const PRODUCTS = [
  product("thickCream"),
  product("milk", { isReserve: true }),
  product("chorizo", { aisle: "meat", shelfLifeDays: 21 }),
  product("lentils", { aisle: "grocery" }),
];

const item = (clientId: string, over: Partial<PlanItem>): PlanItem => ({
  clientId,
  catalogKey: clientId,
  aisle: "dairy",
  state: "have",
  color: "#EFDDB8",
  quantity: 1,
  isReserve: false,
  why: "",
  source: "shopping",
  updatedAt: 0,
  ...over,
});

const ctx = (items: PlanItem[]): PlanContext => {
  let n = 0;
  return {
    now: NOW,
    locale: "fr",
    items,
    products: PRODUCTS,
    newId: () => `new${n++}`,
  };
};

/** Une phrase entière : chaque action voit les écritures des précédentes. */
function run(actions: AgentAction[], items: PlanItem[]) {
  const context = ctx(items);
  return actions.reduce(
    (state, action) => {
      const planned = itemWritesFor(action, { ...context, items: state.items });
      return {
        items: applyWrites(state.items, planned.writes, NOW),
        effects: [...state.effects, planned.effect],
      };
    },
    { items, effects: [] as unknown[] },
  );
}

describe("what asks for confirmation (D-081)", () => {
  it("holds deletions only, in order, even mixed with other actions", () => {
    const actions: AgentAction[] = [
      { type: "deleteProduct", product: "kiwi" },
      { type: "finished", product: "thickCream" },
      { type: "deleteRecipe", recipe: "steakGreenBeans" },
      { type: "answer", text: "Ok" },
    ];
    expect([actions.map(isDeletion), pendingOf(actions)]).toEqual([
      [true, false, true, false],
      [
        { type: "deleteProduct", product: "kiwi" },
        { type: "deleteRecipe", recipe: "steakGreenBeans" },
      ],
    ]);
  });
});

describe("item writes of an action (D-083)", () => {
  it("finishes the item that expires first", () => {
    const { items } = run(
      [{ type: "finished", product: "thickCream" }],
      [
        item("a", { catalogKey: "thickCream", expiresAt: NOW + 5 * DAY }),
        item("b", { catalogKey: "thickCream", expiresAt: NOW + 2 * DAY }),
      ],
    );
    expect(items.map((i) => [i.clientId, i.removedAt])).toEqual([
      ["a", undefined],
      ["b", NOW],
    ]);
  });

  it("sends a finished reserve back to the list, empty (D-028)", () => {
    const { items, effects } = run(
      [{ type: "finished", product: "milk" }],
      [item("m", { catalogKey: "milk", isReserve: true, quantity: 0.4 })],
    );
    expect([
      items[0]?.state,
      items[0]?.quantity,
      items[0]?.why,
      effects[0],
    ]).toEqual([
      "buy",
      0,
      "Fini le 18/11",
      { kind: "finished", product: "milk", emptied: true },
    ]);
  });

  it("finishes the cream and lists milk, in one sentence", () => {
    const { items, effects } = run(
      [
        { type: "finished", product: "thickCream" },
        { type: "toBuy", product: "milk", newProduct: null },
      ],
      [item("c", { catalogKey: "thickCream" })],
    );
    expect([
      items.map((i) => [i.catalogKey, i.state, i.removedAt, i.why]),
      effects,
    ]).toEqual([
      [
        ["thickCream", "have", NOW, ""],
        ["milk", "buy", undefined, "Tu me l’as dit le 18/11"],
      ],
      [
        { kind: "finished", product: "thickCream", emptied: false },
        { kind: "listed", product: "milk", already: false },
      ],
    ]);
  });

  it("never lists a product twice", () => {
    const { items, effects } = run(
      [{ type: "toBuy", product: "lentils", newProduct: null }],
      [item("l", { catalogKey: "lentils", state: "buy", quantity: 0 })],
    );
    expect([items.length, effects[0]]).toEqual([
      1,
      { kind: "listed", product: "lentils", already: true },
    ]);
  });

  it("brings a listed product home, dated from its own shelf life (D-069, D-089)", () => {
    const { items } = run(
      [{ type: "have", product: "chorizo", newProduct: null }],
      [item("ch", { catalogKey: "chorizo", aisle: "meat", state: "buy" })],
    );
    expect([items[0]?.state, items[0]?.expiresAt, items[0]?.source]).toEqual([
      "have",
      NOW + 21 * DAY,
      "told",
    ]);
  });

  it("takes a product off the list", () => {
    const { items } = run(
      [{ type: "removeFromList", product: "milk" }],
      [item("m", { catalogKey: "milk", state: "taken" })],
    );
    expect(items[0]?.removedAt).toBe(NOW);
  });

  it("puts the whole basket home when shopping is done, and only the basket", () => {
    const { items, effects } = run(
      [{ type: "shoppingDone" }],
      [
        item("ch", { catalogKey: "chorizo", aisle: "meat", state: "taken" }),
        item("l", { catalogKey: "lentils", state: "buy" }),
      ],
    );
    expect([
      items.map((i) => [i.clientId, i.state, i.expiresAt, i.why]),
      effects[0],
    ]).toEqual([
      [
        ["ch", "have", NOW + 21 * DAY, "Coché au magasin le 18/11"],
        ["l", "buy", undefined, ""],
      ],
      { kind: "shoppingDone", count: 1 },
    ]);
  });

  it("sets the date of an item at home from a day", () => {
    const { items } = run(
      [
        {
          type: "setExpiry",
          product: "thickCream",
          expiresOn: "2026-11-20",
          shelfLifeDays: null,
        },
      ],
      [item("c", { catalogKey: "thickCream" })],
    );
    expect([
      items[0]?.expiresAt,
      dayAt("2026-11-20"),
      dayAt("bientôt"),
    ]).toEqual([Date.UTC(2026, 10, 20, 12), Date.UTC(2026, 10, 20, 12), null]);
  });
});

describe("a new product from the agent (D-086, D-097)", () => {
  const draft = {
    key: "greenBeans",
    nameFr: "Haricots verts",
    nameEn: "Green beans",
    keywordsFr: ["haricots"],
    keywordsEn: ["beans"],
    aisle: "produce" as const,
    place: "fridge" as const,
    color: "#5E9E3A",
    shelfLifeDays: 5,
    staple: false,
    isReserve: false,
  };

  it("becomes a catalog product", () => {
    expect(productFromDraft(draft)).toEqual({
      key: "greenBeans",
      aisle: "produce",
      place: "fridge",
      color: "#5E9E3A",
      name: { fr: "Haricots verts", en: "Green beans" },
      keywords: { fr: ["haricots"], en: ["beans"] },
      shelfLifeDays: 5,
    });
  });

  it("asks the model again for a broken draft", () => {
    expect(
      draftProblems([
        { type: "have", product: "greenBeans", newProduct: draft },
        {
          type: "toBuy",
          product: "x",
          newProduct: { ...draft, key: "Bad key", color: "green" },
        },
      ]),
    ).toEqual([
      "product must be newProduct.key (Bad key)",
      "newProduct Bad key: key must be camelCase ASCII",
      "newProduct Bad key: color is not a #rrggbb color",
    ]);
  });
});

describe("variants from the agent (D-105)", () => {
  it("refuses a recipe as its own variant, for a new try", () => {
    expect(
      draftProblems([
        { type: "linkVariant", recipe: "tiramisu", variant: "tiramisu" },
        { type: "unlinkVariant", recipe: "tiramisu", variant: "quiche" },
      ]),
    ).toEqual(["linkVariant: a recipe is not its own variant"]);
  });
});

describe("a homemade dish from the agent (D-161)", () => {
  const sauce = {
    key: "roastedPepperSauce",
    kind: "ingredient" as const,
    role: null,
    nameFr: "Sauce poivrons tomates rôtis",
    nameEn: "Roasted pepper and tomato sauce",
    color: "#C8432B",
    shelfLifeDays: 3,
    reheat: {
      textFr: "Réchauffe-la à la poêle, à feu doux.",
      textEn: "Warm it in a pan over low heat.",
      timerSec: 300,
      tagFr: "sauce",
      tagEn: "sauce",
      station: "pan" as const,
      visual: "pan" as const,
      heatFr: "feu doux",
      heatEn: "low heat",
    },
  };
  const action = {
    type: "leftover" as const,
    leftover: sauce,
    shortFr: "Sauce poivrons",
    shortEn: "Pepper sauce",
    portions: 2,
  };

  it("accepts a sauce made at home", () => {
    expect(draftProblems([action])).toEqual([]);
  });

  it("asks for a new try on a bad color or a reheat timer without its name", () => {
    expect(
      draftProblems([
        {
          ...action,
          leftover: {
            ...sauce,
            color: "red",
            reheat: { ...sauce.reheat, tagFr: "" },
          },
        },
      ]),
    ).toEqual([
      "leftover.color is not #rrggbb",
      "leftover.reheat needs a tag exactly when it has a timer",
    ]);
  });
});

describe("undo (D-082)", () => {
  const before = {
    clientId: "c",
    catalogKey: "thickCream",
    state: "have",
    updatedAt: 1,
  };

  it("removes what the sentence created, puts back what it changed or deleted", () => {
    expect([
      undoStep({ table: "items", key: "new0", before: null }, true, NOW),
      undoStep({ table: "items", key: "new0", before: null }, false, NOW),
      undoStep({ table: "items", key: "c", before }, true, NOW),
      undoStep({ table: "items", key: "c", before }, false, NOW),
      undoStep(
        { table: "products", key: "kiwi", before: { key: "kiwi" } },
        false,
        NOW,
      ),
    ]).toEqual([
      { op: "delete" },
      { op: "none" },
      { op: "replace", doc: { ...before, updatedAt: NOW } },
      { op: "insert", doc: { ...before, updatedAt: NOW } },
      { op: "insert", doc: { key: "kiwi", updatedAt: NOW } },
    ]);
  });
});

describe("renaming a product (D-083)", () => {
  const oat = {
    name: { fr: "Lait d'avoine", en: "Oat milk" },
    short: { fr: "Avoine", en: "Oat milk" },
  };
  const none = { nameFr: null, nameEn: null, shortFr: null, shortEn: null };

  it("gives the bubble the new name when no short name comes with it", () => {
    expect(renamed(oat, { ...none, nameFr: "Boisson d'avoine" })).toEqual({
      name: { fr: "Boisson d'avoine", en: "Oat milk" },
      short: { fr: "Boisson d'avoine", en: "Oat milk" },
    });
  });

  it("keeps a short name given with the new name, and changes nothing otherwise", () => {
    expect([
      renamed(oat, { ...none, nameFr: "Lait d'avoine bio", shortFr: "Avoine" })
        .short,
      renamed(oat, none),
    ]).toEqual([{ fr: "Avoine", en: "Oat milk" }, {}]);
  });
});

describe("a product's shelf life changes (D-097)", () => {
  const stowed = NOW - 2 * DAY;
  const chorizo = { state: "have" as const, expiresAt: stowed + 300 * DAY };

  it("dates the item again from when it was put away", () => {
    expect(reexpire(chorizo, 300, 21)).toBe(stowed + 21 * DAY);
  });

  it("keeps a date said by Thomas, and changes nothing without a new shelf life", () => {
    expect([
      reexpire({ ...chorizo, expiryTold: true }, 300, 21),
      reexpire(chorizo, 21, 21),
      reexpire({ ...chorizo, state: "buy" }, 300, 21),
      reexpire(chorizo, 300, 0),
    ]).toEqual([null, null, null, undefined]);
  });
});
