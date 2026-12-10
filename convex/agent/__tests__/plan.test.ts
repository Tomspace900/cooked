import type { Home, Row } from "../../../src/features/fridge/logic/rows";
import {
  applyWrites,
  dayAt,
  isDeletion,
  itemWritesFor,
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
  product("ham", { aisle: "meat", shelfLifeDays: 10, openedShelfLifeDays: 3 }),
];

const home = (over: Partial<Home> = {}): Home => ({
  quantity: 1,
  since: 0,
  why: { source: "shopping", at: 0 },
  updatedAt: 0,
  ...over,
});
const atHome = (catalogKey: string, over: Partial<Home> = {}): Row => ({
  catalogKey,
  home: home(over),
});
const listed = (catalogKey: string, state: "buy" | "taken" = "buy"): Row => ({
  catalogKey,
  list: { state, why: { source: "told", at: 0 }, updatedAt: 0 },
});

/** Une phrase entière : chaque action voit les écritures des précédentes. */
function run(actions: AgentAction[], rows: Row[]) {
  return actions.reduce(
    (state, action) => {
      const planned = itemWritesFor(action, {
        now: NOW,
        rows: state.rows,
        products: PRODUCTS,
      });
      return {
        rows: applyWrites(state.rows, planned.writes, NOW, PRODUCTS),
        effects: [...state.effects, planned.effect],
      };
    },
    { rows, effects: [] as unknown[] },
  );
}
const rowOf = (rows: Row[], key: string) =>
  rows.find((row) => row.catalogKey === key);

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

describe("item writes of an action (D-083, D-164)", () => {
  it("finishes the product at home: its line leaves", () => {
    const { rows, effects } = run(
      [{ type: "finished", product: "thickCream" }],
      [atHome("thickCream")],
    );
    expect([rows, effects[0]]).toEqual([
      [],
      { kind: "finished", product: "thickCream", emptied: false },
    ]);
  });

  it("sends a finished reserve back to the list, empty (D-028)", () => {
    const { rows, effects } = run(
      [{ type: "finished", product: "milk" }],
      [atHome("milk", { quantity: 0.4 })],
    );
    expect([rows[0]?.home, rows[0]?.list, effects[0]]).toEqual([
      undefined,
      { state: "buy", why: { source: "finished", at: NOW }, updatedAt: NOW },
      { kind: "finished", product: "milk", emptied: true },
    ]);
  });

  it("finishes the cream and lists milk, in one sentence", () => {
    const { rows, effects } = run(
      [
        { type: "finished", product: "thickCream" },
        { type: "toBuy", product: "milk", newProduct: null },
      ],
      [atHome("thickCream")],
    );
    expect([rows, effects]).toEqual([
      [
        {
          catalogKey: "milk",
          list: {
            state: "buy",
            why: { source: "told", at: NOW },
            updatedAt: NOW,
          },
        },
      ],
      [
        { kind: "finished", product: "thickCream", emptied: false },
        { kind: "listed", product: "milk", already: false },
      ],
    ]);
  });

  it("never lists a product twice", () => {
    const { rows, effects } = run(
      [{ type: "toBuy", product: "lentils", newProduct: null }],
      [listed("lentils")],
    );
    expect([rows.length, effects[0]]).toEqual([
      1,
      { kind: "listed", product: "lentils", already: true },
    ]);
  });

  it("lists a product still at home, which stays at home (rebuy)", () => {
    const { rows } = run(
      [{ type: "toBuy", product: "milk", newProduct: null }],
      [atHome("milk", { quantity: 0.2 })],
    );
    expect([rows[0]?.home?.quantity, rows[0]?.list?.state]).toEqual([
      0.2,
      "buy",
    ]);
  });

  it("brings a listed product home, dated from its own shelf life (D-069, D-089)", () => {
    const { rows, effects } = run(
      [{ type: "have", product: "chorizo", newProduct: null }],
      [listed("chorizo")],
    );
    expect([
      rows[0]?.list,
      rows[0]?.home?.expiresAt,
      rows[0]?.home?.why,
      effects[0],
    ]).toEqual([
      undefined,
      NOW + 21 * DAY,
      { source: "told", at: NOW },
      { kind: "home", product: "chorizo", fromList: true },
    ]);
  });

  it("merges a second pack at home, keeping the nearest date (D-165)", () => {
    const { rows } = run(
      [{ type: "have", product: "chorizo", newProduct: null }],
      [atHome("chorizo", { quantity: 0.3, expiresAt: NOW + 2 * DAY })],
    );
    expect(rows).toHaveLength(1);
    expect([rows[0]?.home?.quantity, rows[0]?.home?.expiresAt]).toEqual([
      1,
      NOW + 2 * DAY,
    ]);
  });

  it("takes a product off the list, without touching home", () => {
    const { rows } = run(
      [{ type: "removeFromList", product: "milk" }],
      [{ ...atHome("milk"), list: listed("milk", "taken").list }],
    );
    expect([rows[0]?.list, rows[0]?.home?.quantity]).toEqual([undefined, 1]);
  });

  it("puts the whole basket home when shopping is done, and only the basket", () => {
    const { rows, effects } = run(
      [{ type: "shoppingDone" }],
      [listed("chorizo", "taken"), listed("lentils")],
    );
    expect([
      rowOf(rows, "chorizo"),
      rowOf(rows, "lentils")?.list?.state,
      effects[0],
    ]).toEqual([
      {
        catalogKey: "chorizo",
        home: {
          quantity: 1,
          since: NOW,
          why: { source: "shopping", at: NOW },
          expiresAt: NOW + 21 * DAY,
          updatedAt: NOW,
        },
      },
      "buy",
      { kind: "shoppingDone", count: 1 },
    ]);
  });

  it("sets the date of an item at home from a day", () => {
    const { rows } = run(
      [
        {
          type: "setExpiry",
          product: "thickCream",
          expiresOn: "2026-11-20",
          shelfLifeDays: null,
        },
      ],
      [atHome("thickCream")],
    );
    expect([
      rows[0]?.home?.expiresAt,
      rows[0]?.home?.expiryTold,
      dayAt("bientôt"),
    ]).toEqual([Date.UTC(2026, 10, 20, 12), true, null]);
  });

  it("opens the ham since yesterday: the app dates it (D-179)", () => {
    const { rows, effects } = run(
      [{ type: "opened", product: "ham", openedOn: "2026-11-17" }],
      [atHome("ham", { expiresAt: NOW + 8 * DAY })],
    );
    expect([rows[0]?.home?.openedAt, effects[0]]).toEqual([
      Date.UTC(2026, 10, 17, 12),
      {
        kind: "opened",
        product: "ham",
        expiresAt: Date.UTC(2026, 10, 17, 12) + 3 * DAY,
      },
    ]);
  });

  it("does not open what is not at home", () => {
    expect(
      run([{ type: "opened", product: "ham", openedOn: null }], []).effects[0],
    ).toEqual({ kind: "notFound", product: "ham" });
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
  const before = { userId: "u", catalogKey: "thickCream", home: home() };

  it("removes what the sentence created, puts back what it changed or deleted", () => {
    expect([
      undoStep({ table: "items", key: "milk", before: null }, true, NOW),
      undoStep({ table: "items", key: "milk", before: null }, false, NOW),
      undoStep({ table: "items", key: "thickCream", before }, true, NOW),
      undoStep({ table: "items", key: "thickCream", before }, false, NOW),
      undoStep({ table: "itemHistory", key: "ham@1", before: null }, true, NOW),
      undoStep({ table: "cooks", key: "curry@1", before: null }, true, NOW),
      undoStep(
        { table: "products", key: "kiwi", before: { key: "kiwi" } },
        false,
        NOW,
      ),
    ]).toEqual([
      { op: "delete" },
      { op: "none" },
      { op: "replace", doc: before },
      { op: "insert", doc: before },
      { op: "delete" },
      { op: "delete" },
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
  const chorizo = { expiresAt: stowed + 300 * DAY };

  it("dates the item again from when it was put away", () => {
    expect(reexpire(chorizo, 300, 21)).toBe(stowed + 21 * DAY);
  });

  it("keeps a date said by Thomas, and changes nothing without a new shelf life", () => {
    expect([
      reexpire({ ...chorizo, expiryTold: true }, 300, 21),
      reexpire(chorizo, 21, 21),
      reexpire(chorizo, 300, 0),
    ]).toEqual([null, null, undefined]);
  });
});
